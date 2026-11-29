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
        updated = { ...note, ...input, updatedAt: new Date().toISOString() };
        return updated;
      }),
    }));
    return updated;
  }

  async remove(id: string): Promise<void> {
    await this.store.update((data) => ({
      notes: data.notes.filter((note) => note.id !== id),
    }));
  }
}
`;
