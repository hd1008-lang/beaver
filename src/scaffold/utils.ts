import fs from 'fs/promises';
import path from 'path';

export type FileMap = Array<{ relativePath: string; content: string }>;

// Deliberately no dedupe/validation — duplicate-path detection belongs to the
// tests, matching the existing invariant style at test/filemap-snapshots.test.ts:44-48.
export const prefix = (dir: string, files: FileMap): FileMap =>
  files.map((f) => ({ ...f, relativePath: `${dir}/${f.relativePath}` }));

export const dirExists = async (dirPath: string): Promise<boolean> => {
  try {
    const stat = await fs.stat(dirPath);
    return stat.isDirectory();
  } catch {
    return false;
  }
};

export const writeProjectFile = async (
  projectRoot: string,
  relativePath: string,
  content: string
): Promise<void> => {
  const fullPath = path.join(projectRoot, relativePath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, content, 'utf-8');
};
