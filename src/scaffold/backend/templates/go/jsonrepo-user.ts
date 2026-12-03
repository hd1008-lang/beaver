// internal/jsonrepo/user.go — JSON-file implementation of user.Repository, over its own
// store (a sibling users.json of the notes file). Emitted only when auth is on.
export const jsonrepoUserGoTemplate = (modulePath: string): string => `package jsonrepo

import (
	"context"
	"slices"
	"strings"

	"${modulePath}/internal/store"
	"${modulePath}/internal/user"
)

type usersFile struct {
	Users []user.User \`json:"users"\`
}

// UserRepository stores users in one JSON file, separate from the notes file.
type UserRepository struct {
	store *store.Store[usersFile]
}

// NewUserRepository returns a repository backed by the JSON file at path.
func NewUserRepository(path string) *UserRepository {
	return &UserRepository{
		store: store.New(path, func() usersFile { return usersFile{Users: []user.User{}} }),
	}
}

// FindByEmail returns the user with the given (normalized) email, or user.ErrNotFound.
func (r *UserRepository) FindByEmail(_ context.Context, email string) (user.User, error) {
	data, err := r.store.Read()
	if err != nil {
		return user.User{}, err
	}
	for _, u := range data.Users {
		if u.Email == email {
			return u, nil
		}
	}
	return user.User{}, user.ErrNotFound
}

// Create stores a new user. The duplicate check runs inside the locked update, so it
// cannot race with another registration; a taken email returns user.ErrEmailTaken and
// writes nothing.
func (r *UserRepository) Create(_ context.Context, in user.CreateInput) (user.User, error) {
	created := user.User{
		ID:           newID(),
		Email:        strings.Clone(in.Email),
		PasswordHash: strings.Clone(in.PasswordHash),
		CreatedAt:    timestamp(),
	}
	err := r.store.Update(func(data *usersFile) error {
		if slices.ContainsFunc(data.Users, func(u user.User) bool { return u.Email == created.Email }) {
			return user.ErrEmailTaken
		}
		data.Users = append(data.Users, created)
		return nil
	})
	if err != nil {
		return user.User{}, err
	}
	return created, nil
}
`;
