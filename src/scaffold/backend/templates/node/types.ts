// Pure string templates — no fs/side effects. See src/scaffold/utils.ts FileMap.

export const typesTsTemplate = (): string =>
  `export interface Note {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteInput {
  title: string;
  body?: string;
}
`;
