// internal/httperr/httperr.go — the error type handlers return and the JSON envelope
// every 4xx/5xx response shares: {"error": {"code": ..., "message": ...}}.
// Mirrors Node's HttpError (src/errors.ts) and error handler envelope.
export const httperrGoTemplate = (): string => `// Package httperr defines the error type handlers return and the JSON envelope that
// every 4xx/5xx response shares: {"error": {"code": "...", "message": "..."}}.
package httperr

import "net/http"

// Detail is the body of the error envelope.
type Detail struct {
	Code    string \`json:"code"\`
	Message string \`json:"message"\`
}

// Envelope is the JSON shape of every error response.
type Envelope struct {
	Error Detail \`json:"error"\`
}

// AppError is an error with an HTTP status, a stable machine-readable code and a
// message that is safe to show to clients.
type AppError struct {
	Status  int
	Code    string
	Message string
}

func (e *AppError) Error() string { return e.Message }

// New builds an AppError.
func New(status int, code, message string) *AppError {
	return &AppError{Status: status, Code: code, Message: message}
}

// BadRequest is a 400 BAD_REQUEST.
func BadRequest(message string) *AppError {
	return New(http.StatusBadRequest, "BAD_REQUEST", message)
}

// NotFound is a 404 NOT_FOUND.
func NotFound(message string) *AppError {
	return New(http.StatusNotFound, "NOT_FOUND", message)
}
`;
