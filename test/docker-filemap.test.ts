import { describe, expect, it } from 'vitest';
import { getDockerFileMap, DockerLanguage, DockerMode } from '@src/scaffold/shared/docker';

// Snapshot coverage for getDockerFileMap across the language x mode matrix.
// R3 (plans/backend-fullstack/02-prefix-and-docker.md): the Docker branch is
// invisible to `npm test` — `docker build`/`docker run` are the only things
// that actually exercise it. These invariant assertions are the only
// automated defence for the three load-bearing details that "obvious
// improvements" tend to regress: chmod +x on the 0644 entrypoint, no USER
// directive (chown needs root at ENTRYPOINT time), and alpine (not
// distroless/scratch) for the Go runtime.

const LANGUAGES: DockerLanguage[] = ['GO_FIBER', 'NODE_EXPRESS'];
const MODES: DockerMode[] = ['backend', 'fullstack'];

const combos = LANGUAGES.flatMap((language) =>
  MODES.map((mode) => ({ name: `${language}-${mode}`, language, mode }))
);

// Extracts every `COPY <src>... <dest>` source path that reads from the build
// context — i.e. skips `COPY --from=<stage> ...` (multi-stage copies never
// touch .dockerignore). Regression guard for the class of bug where a
// .dockerignore entry silently excludes a path a Dockerfile COPYs from the
// context, which only ever surfaces at `docker build` ("not found in build
// context") — invisible to every other assertion in this file.
const parseCopyContextSources = (dockerfileContent: string): string[] => {
  const sources: string[] = [];
  for (const line of dockerfileContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('COPY ') || trimmed.includes('--from=')) continue;
    const tokens = trimmed.slice('COPY '.length).trim().split(/\s+/);
    if (tokens.length < 2) continue;
    sources.push(...tokens.slice(0, -1)); // last token is the destination
  }
  return sources;
};

// Minimal .dockerignore matcher covering the patterns this template emits
// (bare names and `**/`-prefixed names, both meant to match at any depth).
// `.` (whole build context) is never itself "not found", so it's exempt.
const isPathIgnored = (srcPath: string, ignoreEntries: string[]): boolean => {
  if (srcPath === '.') return false;
  const normalized = srcPath.replace(/^\.\//, '').replace(/\*+$/, '').replace(/\/$/, '');
  return ignoreEntries.some((entry) => {
    const cleanEntry = entry.replace(/^\*\*\//, '').replace(/\/$/, '');
    return !!cleanEntry && (normalized === cleanEntry || normalized.split('/').includes(cleanEntry));
  });
};

describe('docker filemap', () => {
  for (const { name, language, mode } of combos) {
    it(`${name}: snapshot`, () => {
      const files = getDockerFileMap({ projectName: 'my-app', language, mode });
      const sorted = [...files].sort((a, b) => a.relativePath.localeCompare(b.relativePath));
      expect(sorted).toMatchSnapshot();
    });
  }

  describe('invariants', () => {
    for (const { name, language, mode } of combos) {
      const files = getDockerFileMap({ projectName: 'my-app', language, mode });
      const dockerfile = files.find((f) => f.relativePath === 'Dockerfile');
      const dockerignore = files.find((f) => f.relativePath === '.dockerignore');

      it(`${name}: no COPY source is excluded by .dockerignore`, () => {
        const ignoreEntries = (dockerignore?.content ?? '')
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
        const copySources = parseCopyContextSources(dockerfile?.content ?? '');
        const excluded = copySources.filter((src) => isPathIgnored(src, ignoreEntries));
        expect(excluded).toEqual([]);
      });

      it(`${name}: Dockerfile contains chmod +x`, () => {
        expect(dockerfile?.content).toContain('chmod +x');
      });

      it(`${name}: Dockerfile contains ENTRYPOINT`, () => {
        expect(dockerfile?.content).toContain('ENTRYPOINT');
      });

      it(`${name}: no render contains a USER directive`, () => {
        expect(dockerfile?.content).not.toMatch(/^USER /m);
      });

      it(`${name}: .dockerignore keeps .env files and users.json out of the image but not data/`, () => {
        const entries = (dockerignore?.content ?? '').split('\n').map((l) => l.trim());
        expect(entries).toEqual(
          expect.arrayContaining(['**/.env', '**/.env.*', '!**/.env.example', 'data/users.json'])
        );
        expect(entries).not.toContain('data');
        expect(entries).not.toContain('data/');
      });

      it(`${name}: every npm install step falls back when there is no lockfile`, () => {
        // A fresh scaffold has no package-lock.json: a bare `npm ci` exits EUSAGE.
        expect(dockerfile?.content).not.toMatch(/^RUN npm ci/m);
        const installs = (dockerfile?.content ?? '').match(/^RUN if \[ -f package-lock\.json \].*$/gm) ?? [];
        // Node: build + runtime stage; Go fullstack: the web stage; Go backend: none.
        expect(installs).toHaveLength(language === 'NODE_EXPRESS' ? 2 : mode === 'fullstack' ? 1 : 0);
        // The fallback keeps the same flags as the `npm ci` branch (backreference).
        for (const line of installs) {
          expect(line).toMatch(/then npm ci( [^;]+)?; else npm install\1; fi$/);
        }
      });

      if (language === 'GO_FIBER') {
        // The go.mod directive (1.26.0) must never exceed this image's Go version.
        it(`${name}: Go build stage is golang:1.27-bookworm`, () => {
          expect(dockerfile?.content).toContain('FROM golang:1.27-bookworm AS build');
        });

        it(`${name}: Go runtime stage is alpine:3.24`, () => {
          expect(dockerfile?.content).toContain('FROM alpine:3.24 AS runtime');
          expect(dockerfile?.content).not.toMatch(/^FROM\s+(scratch|.*distroless)/im);
        });
      }

      if (mode === 'backend') {
        it(`${name}: backend mode has no STATIC_DIR`, () => {
          expect(dockerfile?.content).not.toContain('STATIC_DIR');
        });

        it(`${name}: backend mode has no AS web stage`, () => {
          expect(dockerfile?.content).not.toContain('AS web');
        });
      }
    }

    it('no duplicate relativePath within a render', () => {
      for (const { language, mode } of combos) {
        const files = getDockerFileMap({ projectName: 'my-app', language, mode });
        const paths = files.map((f) => f.relativePath);
        expect(new Set(paths).size).toBe(paths.length);
      }
    });
  });
});
