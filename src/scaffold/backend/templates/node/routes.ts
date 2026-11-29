export const healthRouteTsTemplate = (): string =>
  `import { Router } from 'express';

export const createHealthRouter = (): Router => {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({ status: 'ok', uptime: process.uptime() });
  });

  return router;
};
`;

// `hasAuth` gates a requireAuth(jwtSecret) guard in front of every notes route —
// cart-driven so a NOT_USING-auth project never imports or mentions the auth module.
export const notesRouteTsTemplate = (hasAuth: boolean): string => `import { Router } from 'express';
import { NoteRepository } from '../repositories/note-repository';
import { HttpError } from '../errors';
import { parseNoteInput, parseNoteUpdate } from '../validation';
${hasAuth ? "import { requireAuth } from '../middleware/require-auth';\n" : ''}
export const createNotesRouter = (notes: NoteRepository${hasAuth ? ', jwtSecret: string' : ''}): Router => {
  const router = Router();
${hasAuth ? '  router.use(requireAuth(jwtSecret));\n' : ''}
  router.get('/', async (_req, res, next) => {
    try {
      res.json(await notes.list());
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const note = await notes.get(req.params.id);
      if (!note) throw new HttpError(404, 'NOT_FOUND', \`Note \${req.params.id} not found\`);
      res.json(note);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const note = await notes.create(parseNoteInput(req.body));
      res.status(201).json(note);
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const note = await notes.update(req.params.id, parseNoteUpdate(req.body));
      if (!note) throw new HttpError(404, 'NOT_FOUND', \`Note \${req.params.id} not found\`);
      res.json(note);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const removed = await notes.remove(req.params.id);
      if (!removed) throw new HttpError(404, 'NOT_FOUND', \`Note \${req.params.id} not found\`);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
};
`;
