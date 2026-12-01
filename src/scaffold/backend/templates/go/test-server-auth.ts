// internal/server/auth_test.go (JWT only). Go escapes are kept as written (String.raw).
export const serverAuthTestGoTemplate = (modulePath: string): string => String.raw`package server

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"${modulePath}/internal/auth"
)

// forgeToken signs header and claims (raw JSON) with secret, whatever they contain.
func forgeToken(secret []byte, header, claims string) string {
	enc := base64.RawURLEncoding.EncodeToString
	signingInput := enc([]byte(header)) + "." + enc([]byte(claims))
	mac := hmac.New(sha256.New, secret)
	mac.Write([]byte(signingInput))
	return signingInput + "." + enc(mac.Sum(nil))
}

func (e *env) register(t *testing.T, email, password string) reply {
	t.Helper()
	payload, err := json.Marshal(map[string]string{"email": email, "password": password})
	if err != nil {
		t.Fatal(err)
	}
	return e.anon(t, "POST", "/api/auth/register", string(payload))
}

func (e *env) storedUsers(t *testing.T) []struct{ Email, PasswordHash string } {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join(e.dir, "users.json"))
	if err != nil {
		t.Fatal(err)
	}
	var file struct {
		Users []struct{ Email, PasswordHash string }
	}
	if err := json.Unmarshal(raw, &file); err != nil {
		t.Fatalf("users.json is not valid JSON: %v\n%s", err, raw)
	}
	return file.Users
}

func TestNotesNeedAValidToken(t *testing.T) {
	e := newEnv(t)
	created := e.createNote(t, "secret note", "")

	validClaims := "{\"sub\":\"user-1\",\"exp\":" + strconv.FormatInt(time.Now().Add(time.Hour).Unix(), 10) + "}"
	signed, err := auth.SignToken("user-1", e.secret, time.Now())
	if err != nil {
		t.Fatal(err)
	}
	expired, err := auth.SignToken("user-1", e.secret, time.Now().Add(-2*time.Hour))
	if err != nil {
		t.Fatal(err)
	}
	otherSecret, err := auth.SignToken("user-1", []byte(strings.Repeat("z", 40)), time.Now())
	if err != nil {
		t.Fatal(err)
	}
	none := forgeToken(nil, "{\"alg\":\"none\"}", validClaims)
	unsigned := none[:strings.LastIndex(none, ".")+1]
	parts := strings.Split(signed, ".")
	flipped := parts[0] + "." + parts[1] + "." + strings.Repeat("A", len(parts[2]))

	bad := map[string]string{
		"no header":          "",
		"empty bearer":       "Bearer ",
		"garbage":            "Bearer garbage",
		"another scheme":     "Basic " + signed,
		"token without it":   signed,
		"expired":            "Bearer " + expired,
		"another secret":     "Bearer " + otherSecret,
		"tampered signature": "Bearer " + flipped,
		"alg none, unsigned": "Bearer " + unsigned,
		"alg none, signed":   "Bearer " + forgeToken(e.secret, "{\"alg\":\"none\"}", validClaims),
		"missing exp":        "Bearer " + forgeToken(e.secret, "{\"alg\":\"HS256\"}", "{\"sub\":\"user-1\"}"),
		"expired exp claim":  "Bearer " + forgeToken(e.secret, "{\"alg\":\"HS256\"}", "{\"sub\":\"user-1\",\"exp\":1}"),
		"empty subject":      "Bearer " + forgeToken(e.secret, "{\"alg\":\"HS256\"}", "{\"sub\":\"\",\"exp\":9999999999}"),
	}
	routes := []struct{ method, target, body string }{
		{"GET", "/api/notes", ""},
		{"POST", "/api/notes", "{\"title\":\"x\"}"},
		{"GET", "/api/notes/" + created.ID, ""},
		{"PUT", "/api/notes/" + created.ID, "{\"title\":\"x\"}"},
		{"DELETE", "/api/notes/" + created.ID, ""},
	}
	for name, header := range bad {
		for _, route := range routes {
			t.Run(name+" "+route.method, func(t *testing.T) {
				var r reply
				if header == "" {
					r = e.anon(t, route.method, route.target, route.body)
				} else {
					r = e.anon(t, route.method, route.target, route.body, "Authorization", header)
				}
				r.wantError(t, 401, "UNAUTHORIZED")
			})
		}
	}

	// The same routes work with a good token, and the rejected requests changed nothing.
	if got := e.listNotes(t); len(got) != 1 || got[0] != created {
		t.Fatalf("notes = %+v, want %+v", got, created)
	}
}

func TestHealthAndAuthRoutesArePublic(t *testing.T) {
	e := newEnv(t)
	e.anon(t, "GET", "/health", "").want(t, 200)
	e.anon(t, "POST", "/api/auth/register", "{}").wantError(t, 400, "BAD_REQUEST")
	e.anon(t, "POST", "/api/auth/login", "{}").wantError(t, 400, "BAD_REQUEST")
}

// The body is parsed before the token is checked, as express.json runs before auth.
func TestBodyErrorsComeBeforeTheTokenCheck(t *testing.T) {
	e := newEnv(t)
	e.anon(t, "POST", "/api/notes", "{\"title\":").wantError(t, 400, "BAD_REQUEST")
	e.anon(t, "POST", "/api/notes", "{\"title\":\"a\"}", "Content-Type", "application/json; charset=latin1").
		wantError(t, 415, "UNSUPPORTED_MEDIA_TYPE")
	e.anon(t, "POST", "/api/notes", "{\"title\":\"a\"}").wantError(t, 401, "UNAUTHORIZED")
}

func TestRegister(t *testing.T) {
	e := newEnv(t)
	var out map[string]string
	e.register(t, "  Alice@Example.COM ", "correct horse").want(t, 201).decode(t, &out)
	if len(out) != 1 || out["token"] == "" {
		t.Fatalf("the response is just a token: %v", out)
	}

	// The token it returns opens the notes routes.
	e.anon(t, "GET", "/api/notes", "", "Authorization", "Bearer "+out["token"]).want(t, 200)

	// Duplicates are caught after trimming and lower-casing.
	for _, email := range []string{"alice@example.com", "ALICE@EXAMPLE.COM", " alice@Example.com\t"} {
		e.register(t, email, "another password").wantError(t, 409, "CONFLICT")
	}

	users := e.storedUsers(t)
	if len(users) != 1 || users[0].Email != "alice@example.com" {
		t.Fatalf("users = %+v, want one alice@example.com", users)
	}
	if !strings.HasPrefix(users[0].PasswordHash, "pbkdf2-sha256$") || strings.Contains(users[0].PasswordHash, "correct horse") {
		t.Fatalf("the password must be stored hashed: %q", users[0].PasswordHash)
	}
	if raw, _ := os.ReadFile(filepath.Join(e.dir, "db.json")); strings.Contains(string(raw), "alice") {
		t.Fatalf("users must not be stored in the notes file: %s", raw)
	}
}

// Five requests for one address race; the duplicate check must happen inside the locked
// update, so exactly one wins.
func TestConcurrentRegistrationsCreateOneUser(t *testing.T) {
	e := newEnv(t)
	variants := []string{"race@example.com", "Race@Example.com", " race@example.com", "RACE@EXAMPLE.COM ", "race@example.com\n"}

	statuses := make([]int, len(variants))
	var wg sync.WaitGroup
	for i, email := range variants {
		wg.Add(1)
		go func() {
			defer wg.Done()
			statuses[i] = e.register(t, email, "a long enough password").status
		}()
	}
	wg.Wait()

	created, conflicts := 0, 0
	for _, status := range statuses {
		switch status {
		case 201:
			created++
		case 409:
			conflicts++
		}
	}
	if created != 1 || conflicts != len(variants)-1 {
		t.Fatalf("statuses = %v, want one 201 and %d x 409", statuses, len(variants)-1)
	}
	if users := e.storedUsers(t); len(users) != 1 {
		t.Fatalf("%d users stored, want 1: %+v", len(users), users)
	}
}

func TestLogin(t *testing.T) {
	e := newEnv(t)
	e.register(t, "bob@example.com", "hunter2 hunter2").want(t, 201)

	login := func(email, password string) reply {
		payload, err := json.Marshal(map[string]string{"email": email, "password": password})
		if err != nil {
			t.Fatal(err)
		}
		return e.anon(t, "POST", "/api/auth/login", string(payload))
	}

	for _, email := range []string{"bob@example.com", "  BOB@Example.com "} {
		var out map[string]string
		login(email, "hunter2 hunter2").want(t, 200).decode(t, &out)
		if out["token"] == "" {
			t.Fatalf("login as %q returned no token", email)
		}
		e.anon(t, "GET", "/api/notes", "", "Authorization", "Bearer "+out["token"]).want(t, 200)
	}

	wrong := login("bob@example.com", "Hunter2 hunter2").wantError(t, 401, "UNAUTHORIZED")
	unknown := login("nobody@example.com", "hunter2 hunter2").wantError(t, 401, "UNAUTHORIZED")
	if wrong != unknown {
		t.Errorf("a wrong password (%q) and an unknown email (%q) must look the same", wrong, unknown)
	}
}

func TestCredentialValidation(t *testing.T) {
	e := newEnv(t)
	bad := map[string]string{
		"empty object":       "{}",
		"no password":        "{\"email\":\"a@b.c\"}",
		"no email":           "{\"password\":\"x\"}",
		"empty email":        "{\"email\":\"\",\"password\":\"x\"}",
		"blank email":        "{\"email\":\"   \",\"password\":\"x\"}",
		"empty password":     "{\"email\":\"a@b.c\",\"password\":\"\"}",
		"null email":         "{\"email\":null,\"password\":\"x\"}",
		"null password":      "{\"email\":\"a@b.c\",\"password\":null}",
		"number email":       "{\"email\":1,\"password\":\"x\"}",
		"number password":    "{\"email\":\"a@b.c\",\"password\":1}",
		"array email":        "{\"email\":[\"a@b.c\"],\"password\":\"x\"}",
		"capitalised keys":   "{\"Email\":\"a@b.c\",\"Password\":\"x\"}",
		"upper-case email":   "{\"EMAIL\":\"a@b.c\",\"password\":\"x\"}",
		"array":              "[]",
		"string":             "\"a@b.c\"",
		"null":               "null",
		"truncated":          "{\"email\":",
		"unicode blank mail": "{\"email\":\"\\u00a0\\ufeff\",\"password\":\"x\"}",
	}
	for _, route := range []string{"/api/auth/register", "/api/auth/login"} {
		for name, payload := range bad {
			t.Run(route+" "+name, func(t *testing.T) {
				e.anon(t, "POST", route, payload).wantError(t, 400, "BAD_REQUEST")
			})
		}
	}
	if _, err := os.Stat(filepath.Join(e.dir, "users.json")); err == nil {
		t.Fatal("a rejected registration created the users file")
	}
}
`;
