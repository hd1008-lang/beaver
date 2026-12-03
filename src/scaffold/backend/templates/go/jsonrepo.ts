// internal/jsonrepo/note.go — JSON-file implementation of note.Repository. jsonrepo owns the
// file schemas and imports note (never the other way round). Counterpart of Node's
// json-note-repository.ts.
export const jsonrepoNoteGoTemplate = (modulePath: string): string => `// Package jsonrepo implements the repositories on top of the JSON file store.
package jsonrepo

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"slices"
	"strings"
	"time"

	"${modulePath}/internal/note"
	"${modulePath}/internal/store"
)

type notesFile struct {
	Notes []note.Note \`json:"notes"\`
}

// NoteRepository stores notes in one JSON file.
type NoteRepository struct {
	store *store.Store[notesFile]
}

// NewNoteRepository returns a repository backed by the JSON file at path.
func NewNoteRepository(path string) *NoteRepository {
	return &NoteRepository{
		store: store.New(path, func() notesFile { return notesFile{Notes: []note.Note{}} }),
	}
}

func newID() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func timestamp() string {
	return time.Now().UTC().Format(note.TimeLayout)
}

// List returns every note; an empty store yields an empty slice, never nil.
func (r *NoteRepository) List(_ context.Context) ([]note.Note, error) {
	data, err := r.store.Read()
	if err != nil {
		return nil, err
	}
	if data.Notes == nil {
		return []note.Note{}, nil
	}
	return data.Notes, nil
}

// Get returns the note with the given id, or note.ErrNotFound.
func (r *NoteRepository) Get(_ context.Context, id string) (note.Note, error) {
	data, err := r.store.Read()
	if err != nil {
		return note.Note{}, err
	}
	for _, n := range data.Notes {
		if n.ID == id {
			return n, nil
		}
	}
	return note.Note{}, note.ErrNotFound
}

// Create stores a new note. Values are cloned: they may alias a reused request buffer.
func (r *NoteRepository) Create(_ context.Context, in note.CreateInput) (note.Note, error) {
	now := timestamp()
	created := note.Note{
		ID:        newID(),
		Title:     strings.Clone(in.Title),
		Body:      strings.Clone(in.Body),
		CreatedAt: now,
		UpdatedAt: now,
	}
	err := r.store.Update(func(data *notesFile) error {
		data.Notes = append(data.Notes, created)
		return nil
	})
	if err != nil {
		return note.Note{}, err
	}
	return created, nil
}

// Update changes title and/or body; id and createdAt are never taken from input.
func (r *NoteRepository) Update(_ context.Context, id string, in note.UpdateInput) (note.Note, error) {
	var updated note.Note
	err := r.store.Update(func(data *notesFile) error {
		i := slices.IndexFunc(data.Notes, func(n note.Note) bool { return n.ID == id })
		if i < 0 {
			return note.ErrNotFound
		}
		n := &data.Notes[i]
		if in.Title != nil {
			n.Title = strings.Clone(*in.Title)
		}
		if in.Body != nil {
			n.Body = strings.Clone(*in.Body)
		}
		n.UpdatedAt = timestamp()
		updated = *n
		return nil
	})
	if err != nil {
		return note.Note{}, err
	}
	return updated, nil
}

// Delete removes the note, or returns note.ErrNotFound.
func (r *NoteRepository) Delete(_ context.Context, id string) error {
	return r.store.Update(func(data *notesFile) error {
		i := slices.IndexFunc(data.Notes, func(n note.Note) bool { return n.ID == id })
		if i < 0 {
			return note.ErrNotFound
		}
		data.Notes = slices.Delete(data.Notes, i, i+1)
		return nil
	})
}
`;
