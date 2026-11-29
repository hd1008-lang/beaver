// Deliberate improvement over the reference `translate` repo, which reads/writes
// with unguarded readFileSync/writeFileSync (no lock, not atomic). This store adds:
//  (a) an in-process mutex (a 3-line promise chain) serializing read-modify-write
//      so concurrent requests can't interleave and clobber each other's writes.
//  (b) an atomic write: write to a pid-suffixed temp file, then rename() over the
//      real path — rename is atomic on the same filesystem, so a reader never sees
//      a half-written file.
export const jsonStoreTsTemplate = (): string =>
  `import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

export class JsonStore<T extends object> {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly filePath: string,
    private readonly initial: T
  ) {}

  read(): Promise<T> {
    return this.enqueue(() => this.readRaw());
  }

  update(mutate: (data: T) => T): Promise<T> {
    return this.enqueue(async () => {
      const data = await this.readRaw();
      const next = mutate(data);
      await this.writeAtomic(next);
      return next;
    });
  }

  // Every task is chained off the previous one. The chain is always reassigned
  // with a caught tail so a single rejected task can never wedge every task
  // queued after it.
  private enqueue<R>(task: () => Promise<R>): Promise<R> {
    const result = this.queue.then(task);
    this.queue = result.catch(() => undefined);
    return result;
  }

  private async readRaw(): Promise<T> {
    try {
      const raw = await readFile(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<T>;
      // Merge over 'initial' so a file written before a schema field existed
      // (e.g. 'users' added after 'notes') still reads with that field present.
      return { ...this.initial, ...parsed };
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        return this.initial;
      }
      throw err;
    }
  }

  private async writeAtomic(data: T): Promise<void> {
    await mkdir(path.dirname(this.filePath), { recursive: true });
    const tmpPath = \`\${this.filePath}.\${process.pid}.tmp\`;
    await writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
    await rename(tmpPath, this.filePath);
  }
}
`;
