// Repository contract — deliberately async/Promise-returning with get/update
// returning `| null` to signal not-found out of band. This is what makes MySQL
// a type-checked drop-in later: a sync interface would force every call site
// to change when the backing store changes.
export const noteRepositoryTsTemplate = (): string =>
  `import { Note, NoteInput } from '../types';

export interface NoteRepository {
  list(): Promise<Note[]>;
  get(id: string): Promise<Note | null>;
  create(input: NoteInput): Promise<Note>;
  update(id: string, input: Partial<NoteInput>): Promise<Note | null>;
  // true if a note was removed, false if the id did not exist.
  remove(id: string): Promise<boolean>;
}
`;
