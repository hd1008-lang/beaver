export const errorsTsTemplate = (): string =>
  `// Thrown from routes/repositories and caught by middleware/error-handler.ts,
// which maps it to the { error: { code, message } } envelope.
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'HttpError';
  }
}
`;
