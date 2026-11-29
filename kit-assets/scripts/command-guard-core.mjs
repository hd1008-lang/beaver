// command-guard-core.mjs — pure command-line checker used by the Claude PreToolUse
// adapter (.claude/scripts/command-guard.mjs) for the Bash and PowerShell tools.
// No imports, no tokens, no IO, and it never throws on odd input.
//
// ACCIDENT PREVENTION, NOT A SECURITY BOUNDARY. It catches the common slips (an agent
// running `git push`, `cat .env`, `env`) in their usual spellings. A determined or
// prompt-injected agent can get around it.
//
// Known misses (by design, not bugs): `node -e` / python / scripts / npm scripts, git
// aliases and `-c alias.x=push`, variables (`$g push`), base64 / -EncodedCommand,
// `bash <<EOF`, `find -exec`, `echo .env | xargs cat`, `grep -r KEY .`, brace expansion,
// `cd ~ && cat .ssh/id_rsa`, `cp .env x && cat x`, `git show HEAD:.env`, Start-Process,
// .NET file APIs, `set` / `export -p` / `declare -p`, MCP or other execution tools.
//
// Method: tokenise (never regex over raw text), split into simple commands, then look only
// at command words and their operands. Quoted text is an operand, so `echo "git push"` is fine.

// Same list as the native permissions.deny git rules. Entry = subcommand [+ one flag].
export const GUARDED_GIT = ['push', 'commit', 'merge', 'rebase', 'tag', 'branch -D', 'branch -d', 'reset --hard', 'clean'];

// Basename globs; native rules are Read(**/<glob>). Matched case-insensitively.
export const SECRET_GLOBS = [
  '.env', '.env.local', '.env.*.local', '.env.production', '.env.staging',
  '*.pem', '*.key', 'credentials.json', 'secrets.json', 'secrets.yml', 'secrets.yaml',
];

// Directories directly under the home directory; native rules are Read(~/<dir>/**).
export const SECRET_HOME_DIRS = ['.ssh', '.aws'];

const MAX_DEPTH = 8;
const ALLOW = { decision: 'allow' };
const deny = (rule, reason) => ({ decision: 'deny', rule, reason });
const HANDOVER = 'Hand this step to the human; do not retry or work around it.';

const KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{']);
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh']);
const READERS = new Set(
  'cat tac nl less more head tail grep egrep fgrep rg sed awk strings bat od xxd hexdump base64 jq cut sort uniq diff'.split(' ')
);
const PS_READERS = new Set(['get-content', 'gc', 'type', 'select-string', 'sls']);
const PATTERN_CMDS = new Set(['grep', 'egrep', 'fgrep', 'rg', 'sed', 'awk', 'jq', 'select-string', 'sls']);
const PS_LISTERS = new Set(['get-childitem', 'gci', 'ls', 'dir', 'get-item', 'gi']);
const GIT_OPT_VAL = ['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--config-env', '--attr-source'];
const LONG_ALIAS = { d: '--delete', D: '--delete' };

// Wrapper commands: value-taking options and number of positionals before the real command.
const WRAPPERS = new Map([
  ['timeout', { val: ['-k', '--kill-after', '-s', '--signal'], pos: 1 }],
  ['time', { val: [], pos: 0 }],
  ['nice', { val: ['-n', '--adjustment'], pos: 0 }],
  ['nohup', { val: [], pos: 0 }],
  ['stdbuf', { val: ['-i', '-o', '-e', '--input', '--output', '--error'], pos: 0 }],
  ['command', { val: [], pos: 0 }],
  ['builtin', { val: [], pos: 0 }],
  ['exec', { val: ['-a'], pos: 0 }],
  ['xargs', { val: ['-n', '-L', '-P', '-I', '-d', '-a', '-E', '-s', '-l', '--max-args', '--max-procs', '--delimiter', '--arg-file'], pos: 0 }],
  ['sudo', { val: ['-u', '-g', '-h', '-p', '-C', '-D', '-R', '-T', '-U', '-r', '-t', '--user', '--group', '--host', '--prompt'], pos: 0 }],
  ['env', { val: ['-u', '-C', '-S', '--unset', '--chdir', '--split-string'], pos: 0 }],
  ['winpty', { val: [], pos: 0 }],
]);

const isAssign = (t) => {
  const e = t.indexOf('=');
  if (e <= 0) return false;
  for (let k = 0; k < e; k++) {
    const ch = t[k];
    const word = ch === '_' || (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || (k > 0 && ch >= '0' && ch <= '9');
    if (!word && !(k === e - 1 && ch === '+' && k > 0)) return false;
  }
  return true;
};

// ---------------------------------------------------------------- tokeniser

// There is ONE scanner. A $(..) is parsed by calling scan() again from just after `$(` in
// stop mode, so quotes, comments and heredocs inside it are understood exactly as outside.

function findBacktick(src, start) {
  const n = src.length;
  for (let i = start; i < n; i++) {
    if (src[i] === '\\') i++;
    else if (src[i] === '`') return i;
  }
  return n;
}

// Pull $(..) (and backticks in bash) out of text that is otherwise data.
function collectSubs(text, ps, subs, level) {
  const n = text.length;
  for (let i = 0; i < n; i++) {
    const c = text[i];
    if (c === '$' && text[i + 1] === '(') {
      const r = scan(text, ps, i + 2, true, level + 1);
      subs.push(r);
      i = r.end - 1;
    } else if (!ps && c === '`') {
      const close = findBacktick(text, i + 1);
      subs.push(scan(text.slice(i + 1, close), ps, 0, false, level + 1));
      i = close;
    } else if ((!ps && c === '\\') || (ps && c === '`')) {
      i++;
    }
  }
}

// Returns { cmds: Word[][], subs: Parsed[], deep, end, level } where Word = { v, u, q, r? }:
// v = value without quotes, u = unquoted characters only, q = any quoting, r = redirect operator.
// stop = true: parse a $(..) body starting at `from`; end is just after its closing paren.
// level beyond MAX_DEPTH is not parsed: the result is flagged deep and the checker denies it.
function scan(src, ps, from, stop, level) {
  const n = src.length;
  if (level > MAX_DEPTH) return { cmds: [], subs: [], deep: true, end: n, level };
  const cmds = [];
  const subs = [];
  let cur = [];
  let w = null;
  let redir = null;
  let heredocs = [];
  let pd = 0;
  let i = from;

  const word = () => {
    if (!w) w = { v: '', u: '', q: false };
    return w;
  };
  const endWord = () => {
    if (!w) return;
    if (redir) {
      w.r = redir;
      if (redir === '<<' || redir === '<<-') heredocs.push({ delim: w.v, quoted: w.q, strip: redir === '<<-' });
      redir = null;
    }
    cur.push(w);
    w = null;
  };
  const endCmd = () => {
    endWord();
    if (cur.length) cmds.push(cur);
    cur = [];
    redir = null;
  };
  const readHeredocs = (from) => {
    let p = from;
    for (const h of heredocs) {
      let body = '';
      while (p < n) {
        let e = src.indexOf('\n', p);
        if (e < 0) e = n;
        let line = src.slice(p, e);
        p = e < n ? e + 1 : n;
        if (h.strip) line = line.replace(/^\t+/, '');
        if (line.replace(/\r$/, '') === h.delim) break;
        body += line + '\n';
      }
      if (!h.quoted) collectSubs(body, false, subs, level);
    }
    heredocs = [];
    return p;
  };

  while (i < n) {
    const c = src[i];
    const d = src[i + 1];

    if (c === '\n') {
      endCmd();
      i++;
      if (heredocs.length) i = readHeredocs(i);
      continue;
    }
    if (c === ' ' || c === '\t' || c === '\r') {
      endWord();
      i++;
      continue;
    }
    if (c === '#' && !w) {
      while (i < n && src[i] !== '\n') i++;
      continue;
    }

    // PowerShell block comment <# .. #>: whitespace.
    if (ps && c === '<' && d === '#') {
      endWord();
      const e = src.indexOf('#>', i + 2);
      i = e < 0 ? n : e + 2;
      continue;
    }

    // Process substitution <(..) / >(..) (bash).
    if (!ps && (c === '<' || c === '>') && d === '(') {
      const r = scan(src, ps, i + 2, true, level + 1);
      subs.push(r);
      const x = word();
      x.q = true;
      x.v += src.slice(i, r.end);
      i = r.end;
      continue;
    }

    // Redirects: > >> >& &> (both shells), < << <<< <& (bash only).
    if (c === '>' || (!ps && (c === '<' || (c === '&' && d === '>')))) {
      if (w && !w.q && /^\d+$/.test(w.v)) w = null;
      else endWord();
      let op;
      if (c === '&') {
        op = '>';
        i += 2;
        if (src[i] === '>') i++;
      } else {
        op = c;
        i++;
        while (src[i] === c && op.length < 3) {
          op += c;
          i++;
        }
        if (op === '<<' && src[i] === '-') {
          op += '-';
          i++;
        } else if (op.length <= 2 && (src[i] === '&' || src[i] === '|')) {
          i++;
        }
      }
      redir = op;
      continue;
    }

    // Separators.
    if (c === ')') {
      endCmd();
      i++;
      if (stop && pd === 0) return { cmds, subs, deep: false, end: i, level };
      if (pd > 0) pd--;
      continue;
    }
    if (c === ';' || c === '(' || (ps && (c === '{' || c === '}'))) {
      endCmd();
      if (c === '(') pd++;
      i++;
      continue;
    }
    if (c === '|' || c === '&') {
      endCmd();
      i++;
      if (src[i] === c || (c === '|' && src[i] === '&')) i++;
      continue;
    }

    // Substitutions and expansions.
    if (c === '$' && d === '(') {
      const r = scan(src, ps, i + 2, true, level + 1);
      subs.push(r);
      const x = word();
      x.q = true;
      x.v += src.slice(i, r.end);
      i = r.end;
      continue;
    }
    if (c === '$' && d === '{') {
      const e = src.indexOf('}', i + 2);
      const stop = e < 0 ? n : e + 1;
      const x = word();
      x.v += src.slice(i, stop);
      x.u += src.slice(i, stop);
      i = stop;
      continue;
    }
    if (!ps && c === '$' && d === "'") {
      const x = word();
      x.q = true;
      let j = i + 2;
      while (j < n && src[j] !== "'") {
        if (src[j] === '\\') j++;
        if (j < n) x.v += src[j];
        j++;
      }
      i = j + 1;
      continue;
    }
    if (!ps && c === '`') {
      const close = findBacktick(src, i + 1);
      subs.push(scan(src.slice(i + 1, close), ps, 0, false, level + 1));
      const x = word();
      x.q = true;
      x.v += src.slice(i, close + 1);
      i = close + 1;
      continue;
    }

    // Escapes and line continuation.
    if ((!ps && c === '\\') || (ps && c === '`')) {
      if (d === '\n') i += 2;
      else if (d === '\r' && src[i + 2] === '\n') i += 3;
      else if (i + 1 >= n) i++;
      else {
        const x = word();
        x.q = true;
        x.v += d;
        i += 2;
      }
      continue;
    }

    // PowerShell here-strings: data; only $(..) in the double form is scanned.
    if (ps && c === '@' && !w && (d === "'" || d === '"')) {
      let j = i + 2;
      while (src[j] === ' ' || src[j] === '\t' || src[j] === '\r') j++;
      if (src[j] === '\n') {
        const e = src.indexOf('\n' + d + '@', j);
        const body = src.slice(j + 1, e < 0 ? n : e);
        if (d === '"') collectSubs(body, true, subs, level);
        const x = word();
        x.q = true;
        x.v += body;
        i = e < 0 ? n : e + 3;
        continue;
      }
    }

    if (c === "'") {
      const x = word();
      x.q = true;
      i++;
      for (;;) {
        const e = src.indexOf("'", i);
        if (e < 0) {
          x.v += src.slice(i);
          i = n;
          break;
        }
        x.v += src.slice(i, e);
        if (ps && src[e + 1] === "'") {
          x.v += "'";
          i = e + 2;
        } else {
          i = e + 1;
          break;
        }
      }
      continue;
    }
    if (c === '"') {
      const x = word();
      x.q = true;
      i++;
      while (i < n) {
        const ch = src[i];
        const nx = src[i + 1];
        if (ch === '"') {
          if (ps && nx === '"') {
            x.v += '"';
            i += 2;
            continue;
          }
          i++;
          break;
        }
        if (ch === '$' && nx === '(') {
          const r = scan(src, ps, i + 2, true, level + 1);
          subs.push(r);
          x.v += src.slice(i, r.end);
          i = r.end;
        } else if (!ps && ch === '`') {
          const close = findBacktick(src, i + 1);
          subs.push(scan(src.slice(i + 1, close), ps, 0, false, level + 1));
          x.v += src.slice(i, close + 1);
          i = close + 1;
        } else if (ps && ch === '`') {
          if (nx !== undefined) x.v += nx;
          i += 2;
        } else if (!ps && ch === '\\') {
          if (nx === '\n') i += 2;
          else if (nx === undefined) i++;
          else if ('"\\$`'.includes(nx)) {
            x.v += nx;
            i += 2;
          } else {
            x.v += ch;
            i++;
          }
        } else {
          x.v += ch;
          i++;
        }
      }
      continue;
    }

    const x = word();
    x.v += c;
    x.u += c;
    i++;
  }
  endCmd();
  return { cmds, subs, deep: false, end: n, level };
}

// ------------------------------------------------------------ path / secrets

// Iterative glob (* and ?), case-insensitive. No backtracking blow-up.
function globMatch(pattern, name) {
  const p = pattern.toLowerCase();
  const s = name.toLowerCase();
  let pi = 0;
  let si = 0;
  let star = -1;
  let mark = 0;
  while (si < s.length) {
    if (pi < p.length && p[pi] === '*') {
      star = pi++;
      mark = si;
    } else if (pi < p.length && (p[pi] === '?' || p[pi] === s[si])) {
      pi++;
      si++;
    } else if (star >= 0) {
      pi = star + 1;
      si = ++mark;
    } else {
      return false;
    }
  }
  while (p[pi] === '*') pi++;
  return pi === p.length;
}

// A secret dir counts only when anchored at the home directory.
function underHome(segs) {
  const f = segs[0].toLowerCase();
  const a = (segs[1] || '').toLowerCase();
  let k = -1;
  if (['~', '$home', '${home}', '$env:userprofile', '$env:home'].includes(f)) k = 1;
  else if (f === '') {
    if (a === 'home' || a === 'users') k = 3;
    else if (a === 'root') k = 2;
    else if (a.length === 1 && (segs[2] || '').toLowerCase() === 'users') k = 4;
  } else if (f.length === 2 && f[1] === ':' && a === 'users') k = 3;
  if (k < 0 || segs[k] === undefined) return false;
  const dir = segs[k].toLowerCase();
  return SECRET_HOME_DIRS.some((d) => d !== '' && d.toLowerCase() === dir);
}

function isSecretPath(p) {
  const segs = p.replace(/\\/g, '/').split('/');
  const base = segs[segs.length - 1];
  if (base) {
    if (SECRET_GLOBS.some((g) => g !== '' && globMatch(g, base))) return true;
    // `.env*`-style globs: denied when the glob can match a secret name.
    const lower = base.toLowerCase();
    if (lower.startsWith('.env') && (lower.includes('*') || lower.includes('?'))) {
      if (SECRET_GLOBS.some((g) => g !== '' && globMatch(lower, g.replace(/\*/g, 'x')))) return true;
    }
  }
  return underHome(segs);
}

const PATTERN_OPTS = { bash: ['-e', '--regexp'], ps: ['-pattern'] };
const FILE_OPTS = { bash: ['-f'], ps: ['-path', '-literalpath'] };
// Options whose separate value is a pattern, context count or file filter, never a file to read.
const SKIP_VAL = ['-A', '-B', '-C', '-m', '-g', '--glob', '--iglob', '--include', '--exclude', '--exclude-dir', '--include-dir'];

// PowerShell lists are comma separated: `Get-Content a,.env`.
const pieces = (v, ps) => (ps ? v.split(',') : [v]);

// 'secret' | 'env' (PowerShell env: drive) | null
function operandKind(v, ps) {
  for (const p of pieces(v, ps)) {
    if (p === '' || p === '-') continue;
    if (ps && isEnvDrive(p)) return 'env';
    if (isSecretPath(p)) return 'secret';
  }
  return null;
}

function readsSecret(name, args, ps) {
  let needPattern = PATTERN_CMDS.has(name);
  let ended = false;
  const kind = ps ? 'ps' : 'bash';
  for (let i = 0; i < args.length; i++) {
    const a = args[i].v;
    const key = ps ? a.toLowerCase() : a;
    if (!ended && key === '--') {
      ended = true;
    } else if (!ended && key.length > 1 && key[0] === '-') {
      // PowerShell also takes `-Path:value`.
      let opt = key;
      let val = null;
      const colon = ps ? key.indexOf(':') : -1;
      if (colon > 1) {
        opt = key.slice(0, colon);
        val = a.slice(colon + 1);
      }
      if (PATTERN_OPTS[kind].includes(opt)) {
        needPattern = false;
        if (val === null) i++;
      } else if (FILE_OPTS[kind].includes(opt)) {
        if (opt === '-f') needPattern = false;
        const v = val === null ? args[i + 1]?.v : val;
        if (val === null) i++;
        const r = v === undefined ? null : operandKind(v, ps);
        if (r) return r;
      } else if (key.startsWith('--file=')) {
        needPattern = false;
        const r = operandKind(a.slice(7), ps);
        if (r) return r;
      } else if (SKIP_VAL.includes(a)) {
        i++;
      }
    } else if (needPattern) {
      needPattern = false;
    } else {
      const r = operandKind(a, ps);
      if (r) return r;
    }
  }
  return null;
}

// ----------------------------------------------------------------- git / env

// `-fd`-style short-option cluster (letters only) containing ch. Linear scan, no regex.
function clusterHas(v, ch) {
  if (v.length < 2 || v[0] !== '-') return false;
  let found = false;
  for (let i = 1; i < v.length; i++) {
    const c = v[i];
    if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z'))) return false;
    if (c === ch) found = true;
  }
  return found;
}

function hasFlag(rest, flag) {
  const short = flag.length === 2 && flag[0] === '-' && flag[1] !== '-';
  for (const a of rest) {
    if (a === flag) return true;
    if (short && (clusterHas(a, flag[1]) || LONG_ALIAS[flag[1]] === a)) return true;
  }
  return false;
}

function checkGit(args) {
  let i = 0;
  while (i < args.length && args[i].v.startsWith('-')) i += GIT_OPT_VAL.includes(args[i].v) ? 2 : 1;
  if (!args[i]) return ALLOW;
  const sub = args[i].v;
  const rest = args.slice(i + 1).map((a) => a.v);
  for (const entry of GUARDED_GIT) {
    const [s, flag] = entry.split(' ');
    if (s && s === sub && (flag === undefined || hasFlag(rest, flag))) {
      return deny('git', `git ${entry} is human-only. ${HANDOVER}`);
    }
  }
  return ALLOW;
}

const denySecret = () =>
  deny('secret-read', `Reading secret files (.env variants, keys, credentials, ~/.ssh, ~/.aws) is blocked. ${HANDOVER}`);
const denyEnv = () => deny('env-dump', `Dumping the whole environment is blocked. ${HANDOVER}`);

function isEnvDrive(v) {
  const s = v.toLowerCase();
  if (!s.startsWith('env:')) return false;
  const rest = s.slice(4).replace(/^[\\/]+/, '');
  return rest === '' || rest.includes('*') || rest.includes('?');
}

function isEnvStatic(w) {
  const u = w.u.toLowerCase();
  return (u.startsWith('[environment]') || u.startsWith('[system.environment]')) && u.includes('::getenvironmentvariables');
}

// ------------------------------------------------------------------- checker

function baseName(v) {
  const parts = v.split(/[\\/]/);
  const b = parts[parts.length - 1].toLowerCase();
  return b.endsWith('.exe') ? b.slice(0, -4) : b;
}

const ASSIGN_OPS = ['=', '+=', '-=', '*=', '/=', '%='];

// Index of the first word that is the command word (after keywords, assignments, `.`).
// May replace words[k] when a PowerShell `$x=cmd` is glued together (words is a private copy).
function stripPrefix(words, ps, from) {
  let k = from;
  for (; k < words.length; k++) {
    const w = words[k];
    const t = w.v;
    if (!w.q && (KEYWORDS.has(t) || (ps && t === '.'))) continue;
    if (!ps && isAssign(t)) continue;
    if (ps && t[0] === '$') {
      if (words[k + 1] && ASSIGN_OPS.includes(words[k + 1].v)) {
        k++;
        continue;
      }
      const e = t.indexOf('=');
      if (e > 1 && /^\$[\w:.]+=/.test(t)) {
        if (e === t.length - 1) continue;
        words[k] = { ...w, v: t.slice(e + 1), q: true };
        return k;
      }
    }
    break;
  }
  return k;
}

function checkWords(all, ps, depth) {
  const words = [];
  for (const w of all) {
    if (!w.r) words.push(w);
    else if (w.r === '<' && isSecretPath(w.v)) return denySecret();
  }
  if (ps && words.some(isEnvStatic)) return denyEnv();

  // Loop (not recursion) through wrappers: `time time time ...` stays linear.
  let k = 0;
  let name;
  for (;;) {
    k = stripPrefix(words, ps, k);
    if (k >= words.length) return ALLOW;
    name = baseName(words[k].v);
    const wr = WRAPPERS.get(name);
    if (!wr) break;
    if (name === 'command' && words[k + 1] && /^-[a-z]*v/i.test(words[k + 1].v)) return ALLOW;
    let i = k + 1;
    for (; i < words.length; i++) {
      const a = words[i].v;
      if (name === 'env' && (a === '--help' || a === '--version')) return ALLOW;
      if (a === '--') {
        i++;
        break;
      }
      if (a.length > 1 && a[0] === '-') {
        if (wr.val.includes(a)) i++;
      } else if (!(name === 'env' && isAssign(a))) break;
    }
    k = i + wr.pos;
    if (k >= words.length) return name === 'env' ? denyEnv() : ALLOW;
  }
  const args = words.slice(k + 1);
  const joined = () => args.map((a) => a.v).join(' ');

  if (name === 'git') return checkGit(args);

  if (SHELLS.has(name)) {
    const i = args.findIndex((a) => clusterHas(a.v, 'c'));
    return i >= 0 && args[i + 1] ? checkText(args[i + 1].v, false, depth + 1) : ALLOW;
  }
  if (name === 'pwsh' || name === 'powershell') {
    const i = args.findIndex((a) => ['-command', '-c', '/command'].includes(a.v.toLowerCase()));
    return i >= 0 ? checkText(args.slice(i + 1).map((a) => a.v).join(' '), true, depth + 1) : ALLOW;
  }
  if (name === 'cmd') {
    const i = args.findIndex((a) => ['/c', '/k'].includes(a.v.toLowerCase()));
    return i >= 0 ? checkText(args.slice(i + 1).map((a) => a.v).join(' '), true, depth + 1) : ALLOW;
  }
  if (name === 'eval') return checkText(joined(), false, depth + 1);
  if (name === 'iex' || name === 'invoke-expression') {
    return checkText(args.filter((a) => a.v.toLowerCase() !== '-command').map((a) => a.v).join(' '), true, depth + 1);
  }

  if (name === 'printenv') {
    return args.some((a) => !a.v.startsWith('-')) ? ALLOW : denyEnv();
  }
  if (ps && PS_LISTERS.has(name)) {
    for (const a of args) {
      let v = a.v;
      if (v[0] === '-') {
        // `-Path:env:` carries its value after the colon; other switches carry none.
        const colon = v.indexOf(':');
        if (colon < 2) continue;
        v = v.slice(colon + 1);
      }
      if (pieces(v, true).some(isEnvDrive)) return denyEnv();
    }
    return ALLOW;
  }
  if (READERS.has(name) || (ps && PS_READERS.has(name))) {
    const r = readsSecret(name, args, ps);
    return r === 'env' ? denyEnv() : r === 'secret' ? denySecret() : ALLOW;
  }
  return ALLOW;
}

function checkParsed(p, ps) {
  if (p.deep) return deny('depth', `Command nesting is too deep to inspect. ${HANDOVER}`);
  for (const s of p.subs) {
    const r = checkParsed(s, ps);
    if (r.decision === 'deny') return r;
  }
  for (const c of p.cmds) {
    const r = checkWords(c, ps, p.level);
    if (r.decision === 'deny') return r;
  }
  return ALLOW;
}

function checkText(src, ps, level) {
  return checkParsed(scan(src, ps, 0, false, level), ps);
}

/**
 * @param {string} command
 * @param {'bash' | 'powershell'} dialect
 * @returns {{ decision: 'allow' | 'deny', rule?: string, reason?: string }}
 */
export function checkCommand(command, dialect) {
  try {
    if (typeof command !== 'string') return deny('input', `Command is not text. ${HANDOVER}`);
    return checkText(command, dialect === 'powershell', 0);
  } catch {
    return deny('internal', `Command could not be analysed. ${HANDOVER}`);
  }
}
