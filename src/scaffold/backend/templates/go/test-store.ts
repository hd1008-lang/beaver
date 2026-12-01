// internal/store/jsonstore_test.go. Go escapes are kept as written (String.raw).
export const jsonstoreTestGoTemplate = (): string => String.raw`package store

import (
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"testing"
)

type doc struct {
	Count int
	Names []string
}

func newStore(path string) *Store[doc] {
	return New(path, func() doc { return doc{Names: []string{}} })
}

// leftovers lists temporary files that a finished write must not leave behind.
func leftovers(t *testing.T, dir string) []string {
	t.Helper()
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	var tmp []string
	for _, entry := range entries {
		if strings.HasSuffix(entry.Name(), ".tmp") {
			tmp = append(tmp, entry.Name())
		}
	}
	return tmp
}

func TestMissingFileYieldsTheInitialValue(t *testing.T) {
	path := filepath.Join(t.TempDir(), "db.json")
	got, err := newStore(path).Read()
	if err != nil {
		t.Fatal(err)
	}
	if got.Count != 0 || got.Names == nil || len(got.Names) != 0 {
		t.Fatalf("got %+v, want the initial value", got)
	}
	if _, err := os.Stat(path); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("reading must not create the file: %v", err)
	}
}

func TestUpdateWritesAndReads(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "nested", "deeper", "db.json")
	s := newStore(path)

	err := s.Update(func(d *doc) error {
		d.Count = 7
		d.Names = append(d.Names, "<a & b>")
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}

	got, err := s.Read()
	if err != nil || got.Count != 7 || len(got.Names) != 1 || got.Names[0] != "<a & b>" {
		t.Fatalf("got %+v, %v", got, err)
	}
	// A new store on the same file sees the data: it really is on disk.
	if again, err := newStore(path).Read(); err != nil || again.Count != 7 {
		t.Fatalf("a second store read %+v, %v", again, err)
	}

	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(raw), "<a & b>") {
		t.Errorf("HTML characters must not be escaped in the file: %s", raw)
	}
	if !strings.Contains(string(raw), "\n  \"Count\": 7") {
		t.Errorf("the file is indented JSON: %s", raw)
	}
	if left := leftovers(t, filepath.Dir(path)); len(left) != 0 {
		t.Errorf("temporary files left behind: %v", left)
	}
}

func TestDataFileIsWorldReadable(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("permission bits do not apply on Windows")
	}
	path := filepath.Join(t.TempDir(), "db.json")
	if err := newStore(path).Update(func(d *doc) error { return nil }); err != nil {
		t.Fatal(err)
	}
	info, err := os.Stat(path)
	if err != nil {
		t.Fatal(err)
	}
	if info.Mode().Perm() != 0o644 {
		t.Fatalf("mode = %v, want 0644 (the host user must read the Docker volume)", info.Mode().Perm())
	}
}

func TestUpdateOverwritesAnExistingFile(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "db.json")
	s := newStore(path)

	for i := 1; i <= 3; i++ {
		if err := s.Update(func(d *doc) error {
			d.Count = i
			d.Names = []string{strings.Repeat("x", 100-i*30)}
			return nil
		}); err != nil {
			t.Fatalf("write %d over the existing file: %v", i, err)
		}
	}

	got, err := newStore(path).Read()
	if err != nil || got.Count != 3 || len(got.Names) != 1 || len(got.Names[0]) != 10 {
		t.Fatalf("the last write must win completely: %+v, %v", got, err)
	}
	if left := leftovers(t, dir); len(left) != 0 {
		t.Errorf("temporary files left behind: %v", left)
	}
}

func TestFailedMutateWritesNothing(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "db.json")
	s := newStore(path)

	boom := errors.New("boom")
	err := s.Update(func(d *doc) error {
		d.Count = 99
		return boom
	})
	if !errors.Is(err, boom) {
		t.Fatalf("the mutate error must be returned: %v", err)
	}
	if _, err := os.Stat(path); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("a failed update must not create the file: %v", err)
	}

	if err := s.Update(func(d *doc) error { d.Count = 1; return nil }); err != nil {
		t.Fatal(err)
	}
	_ = s.Update(func(d *doc) error {
		d.Count = 99
		return boom
	})
	if got, _ := s.Read(); got.Count != 1 {
		t.Fatalf("a failed update changed the stored value: %+v", got)
	}
}

func TestCorruptFileIsAnErrorAndStaysUntouched(t *testing.T) {
	path := filepath.Join(t.TempDir(), "db.json")
	const garbage = "{ this is not json"
	if err := os.WriteFile(path, []byte(garbage), 0o644); err != nil {
		t.Fatal(err)
	}
	s := newStore(path)

	if _, err := s.Read(); err == nil {
		t.Fatal("Read of a corrupt file must fail")
	}
	if err := s.Update(func(d *doc) error { d.Count = 1; return nil }); err == nil {
		t.Fatal("Update of a corrupt file must fail instead of overwriting it")
	}
	if raw, _ := os.ReadFile(path); string(raw) != garbage {
		t.Fatalf("the corrupt file was modified: %q", raw)
	}
}

func TestFileWrittenBeforeAFieldExistedKeepsTheInitialValue(t *testing.T) {
	path := filepath.Join(t.TempDir(), "db.json")
	if err := os.WriteFile(path, []byte("{\"Count\": 4}"), 0o644); err != nil {
		t.Fatal(err)
	}
	got, err := newStore(path).Read()
	if err != nil || got.Count != 4 || got.Names == nil {
		t.Fatalf("got %+v, %v: the missing field must keep its initial value", got, err)
	}
}

func TestReadReturnsACopy(t *testing.T) {
	path := filepath.Join(t.TempDir(), "db.json")
	s := newStore(path)
	if err := s.Update(func(d *doc) error { d.Names = []string{"a"}; return nil }); err != nil {
		t.Fatal(err)
	}
	first, _ := s.Read()
	first.Names[0] = "changed"
	if second, _ := s.Read(); second.Names[0] != "a" {
		t.Fatalf("mutating a read value changed the store: %+v", second)
	}
}

func TestConcurrentUpdatesAreSerialized(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "db.json")
	s := newStore(path)

	const writers = 40
	var wg sync.WaitGroup
	errs := make(chan error, writers*2)
	for i := 0; i < writers; i++ {
		wg.Add(2)
		go func() {
			defer wg.Done()
			errs <- s.Update(func(d *doc) error {
				d.Count++
				d.Names = append(d.Names, "n")
				return nil
			})
		}()
		go func() {
			defer wg.Done()
			_, err := s.Read()
			errs <- err
		}()
	}
	wg.Wait()
	close(errs)
	for err := range errs {
		if err != nil {
			t.Fatal(err)
		}
	}

	got, err := newStore(path).Read()
	if err != nil {
		t.Fatal(err)
	}
	if got.Count != writers || len(got.Names) != writers {
		t.Fatalf("lost updates: count %d, names %d, want %d", got.Count, len(got.Names), writers)
	}
	if left := leftovers(t, dir); len(left) != 0 {
		t.Errorf("temporary files left behind: %v", left)
	}
}
`;
