// One small shared validator for the notes routes (no validation dependency).
// Only `title` and `body` are ever picked from the request body, so unknown keys
// (id, createdAt, junk) can never reach the repository.
export const validationTsTemplate = (): string =>
  `import { HttpError } from './errors';
import { NoteInput } from './types';

const readFields = (raw: unknown): Partial<NoteInput> => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new HttpError(400, 'BAD_REQUEST', 'Request body must be a JSON object');
  }
  const data = raw as Record<string, unknown>;
  const fields: Partial<NoteInput> = {};

  if (data.title !== undefined) {
    if (typeof data.title !== 'string' || data.title.trim() === '') {
      throw new HttpError(400, 'BAD_REQUEST', 'title must be a non-blank string');
    }
    fields.title = data.title;
  }
  if (data.body !== undefined) {
    if (typeof data.body !== 'string') {
      throw new HttpError(400, 'BAD_REQUEST', 'body must be a string');
    }
    fields.body = data.body;
  }
  return fields;
};

export const parseNoteInput = (raw: unknown): NoteInput => {
  const { title, body } = readFields(raw);
  if (title === undefined) {
    throw new HttpError(400, 'BAD_REQUEST', 'title is required');
  }
  return { title, body };
};

// Partial update: at least one known field must be present.
export const parseNoteUpdate = (raw: unknown): Partial<NoteInput> => {
  const fields = readFields(raw);
  if (Object.keys(fields).length === 0) {
    throw new HttpError(400, 'BAD_REQUEST', 'Provide at least one of: title, body');
  }
  return fields;
};
`;
