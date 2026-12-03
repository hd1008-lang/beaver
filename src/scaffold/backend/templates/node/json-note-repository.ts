export const jsonNoteRepositoryTsTemplate = (): string =>
  `import { randomUUID } from 'node:crypto';
import { Note, NoteInput } from '../../types';
import { NoteRepository } from '../note-repository';
import { JsonStore } from './json-store';

interface NotesSchema {
  notes: Note[];
}

export class JsonNoteRepository implements NoteRepository {
  constructor(private readonly store: JsonStore<NotesSchema>) {}

  async list(): Promise<Note[]> {
    const data = await this.store.read();
    return data.notes;
  }

  async get(id: string): Promise<Note | null> {
    const data = await this.store.read();
    return data.notes.find((note) => note.id === id) ?? null;
  }

  async create(input: NoteInput): Promise<Note> {
    const now = new Date().toISOString();
    const note: Note = {
      id: randomUUID(),
      title: input.title,
      body: input.body ?? '',
      createdAt: now,
      updatedAt: now,
    };
    await this.store.update((data) => ({ notes: [...data.notes, note] }));
    return note;
  }

  async update(id: string, input: Partial<NoteInput>): Promise<Note | null> {
    let updated: Note | null = null;
    await this.store.update((data) => ({
      notes: data.notes.map((note) => {
        if (note.id !== id) return note;
        // Only title/body can change — id and createdAt are never taken from input.
        updated = {
          ...note,
          title: input.title ?? note.title,
          body: input.body ?? note.body,
          updatedAt: new Date().toISOString(),
        };
        return updated;
      }),
    }));
    return updated;
  }

  async remove(id: string): Promise<boolean> {
    let removed = false;
    await this.store.update((data) => {
      const notes = data.notes.filter((note) => note.id !== id);
      removed = notes.length !== data.notes.length;
      return { notes };
    });
    return removed;
  }
}
`;
