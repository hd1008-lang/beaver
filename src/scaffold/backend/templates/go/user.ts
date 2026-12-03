// internal/user/user.go — the user model and the repository contract (counterpart of Node's
// user-repository.ts). Emitted only when auth is on. Like package note, it never imports a
// storage package: internal/jsonrepo implements Repository.
export const userGoTemplate = (): string => `// Package user holds the user model and the repository contract. A backing store (see
// internal/jsonrepo) implements Repository.
package user

import (
	"context"
	"errors"
)

// ErrNotFound is returned by FindByEmail when no user has that email.
var ErrNotFound = errors.New("user not found")

// ErrEmailTaken is returned by Create when the email is already registered.
var ErrEmailTaken = errors.New("email already registered")

// User is the stored shape. Email is stored trimmed and lower-cased.
type User struct {
	ID           string \`json:"id"\`
	Email        string \`json:"email"\`
	PasswordHash string \`json:"passwordHash"\`
	CreatedAt    string \`json:"createdAt"\`
}

// CreateInput is a registration: a normalized email and an already computed hash.
type CreateInput struct {
	Email        string
	PasswordHash string
}

// Repository is the storage contract for users. Create decides uniqueness atomically
// (inside the store's locked update), so two concurrent registrations of one email give
// exactly one success.
type Repository interface {
	FindByEmail(ctx context.Context, email string) (User, error)
	Create(ctx context.Context, in CreateInput) (User, error)
}
`;
