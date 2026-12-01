// internal/note/note.go and internal/note/repository.go.
// Package-cycle rule: package note holds the model, the repository interface, input
// validation and the HTTP handlers, and never imports jsonrepo or store. jsonrepo
// imports note, so a different backing store only implements note.Repository.
export const noteGoTemplate = (): string => `// Package note holds the notes domain: the model, the repository contract, input
// validation and the HTTP handlers. It never imports a storage package; a backing
// store (see internal/jsonrepo) implements Repository instead.
package note

// TimeLayout formats timestamps like JavaScript's Date.toISOString: UTC with
// milliseconds.
const TimeLayout = "2006-01-02T15:04:05.000Z"

// Note is the stored and returned shape. id and createdAt never change.
type Note struct {
	ID        string \`json:"id"\`
	Title     string \`json:"title"\`
	Body      string \`json:"body"\`
	CreatedAt string \`json:"createdAt"\`
	UpdatedAt string \`json:"updatedAt"\`
}

// CreateInput is a validated POST body.
type CreateInput struct {
	Title string
	Body  string
}

// UpdateInput is a validated PUT body; a nil field is left unchanged.
type UpdateInput struct {
	Title *string
	Body  *string
}
`;

export const noteRepositoryGoTemplate = (): string => `package note

import (
	"context"
	"errors"
)

// ErrNotFound is returned by Get, Update and Delete for an unknown id.
var ErrNotFound = errors.New("note not found")

// Repository is the storage contract for notes. Every method takes a context so a
// database-backed implementation (for example MySQL) can drop in without changing
// any handler.
type Repository interface {
	List(ctx context.Context) ([]Note, error)
	Get(ctx context.Context, id string) (Note, error)
	Create(ctx context.Context, in CreateInput) (Note, error)
	Update(ctx context.Context, id string, in UpdateInput) (Note, error)
	Delete(ctx context.Context, id string) error
}
`;
