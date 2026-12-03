// internal/store/jsonstore.go — generic, shape-agnostic JSON file store.
// Counterpart of Node's json-store.ts: a lock serializes read-modify-write and every
// write is atomic (temp file in the same directory, then rename over the real path).
export const jsonstoreGoTemplate = (): string => `// Package store is a small JSON file store. It knows nothing about notes or users:
// callers pick the shape T. Reads and writes are serialized by a lock, and every
// write goes to a temporary file in the same directory that is renamed over the real
// path, so a reader never sees a half-written file.
//
// It is safe for one process only. Run exactly one replica against a data file.
package store

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"sync"
)

// Store keeps one value of type T in a JSON file.
type Store[T any] struct {
	mu      sync.RWMutex
	path    string
	initial func() T
}

// New returns a store for path. initial builds the value used while the file does not
// exist, and the base that file content is decoded over, so a file written before a
// field existed still reads with that field present.
func New[T any](path string, initial func() T) *Store[T] {
	return &Store[T]{path: path, initial: initial}
}

// Read returns a fresh copy of the stored value.
func (s *Store[T]) Read() (T, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.load()
}

// Update reads the value, lets mutate change it and writes it back, all under the
// write lock. If mutate returns an error nothing is written and the error is returned.
func (s *Store[T]) Update(mutate func(data *T) error) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	data, err := s.load()
	if err != nil {
		return err
	}
	if err := mutate(&data); err != nil {
		return err
	}
	return s.write(data)
}

func (s *Store[T]) load() (T, error) {
	data := s.initial()
	raw, err := os.ReadFile(s.path)
	if errors.Is(err, fs.ErrNotExist) {
		return data, nil
	}
	if err != nil {
		var zero T
		return zero, err
	}
	if err := json.Unmarshal(raw, &data); err != nil {
		var zero T
		return zero, fmt.Errorf("parse %s: %w", s.path, err)
	}
	return data, nil
}

func (s *Store[T]) write(data T) error {
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", "  ")
	if err := enc.Encode(data); err != nil {
		return err
	}
	return writeFileAtomic(s.path, buf.Bytes())
}

func writeFileAtomic(path string, content []byte) error {
	dir := filepath.Dir(path)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(dir, filepath.Base(path)+".*.tmp")
	if err != nil {
		return err
	}
	name := tmp.Name()
	if err := writeAndClose(tmp, content); err != nil {
		_ = os.Remove(name)
		return err
	}
	if err := os.Rename(name, path); err != nil {
		_ = os.Remove(name)
		return err
	}
	return nil
}

// writeAndClose closes f in every case: Windows cannot rename an open file.
func writeAndClose(f *os.File, content []byte) error {
	// CreateTemp makes the file 0600, which the host user could not read through the
	// Docker data volume; the data file is 0644 like the Node backend's.
	if err := f.Chmod(0o644); err != nil {
		_ = f.Close()
		return err
	}
	if _, err := f.Write(content); err != nil {
		_ = f.Close()
		return err
	}
	if err := f.Sync(); err != nil {
		_ = f.Close()
		return err
	}
	return f.Close()
}
`;
