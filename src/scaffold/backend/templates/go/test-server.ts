// internal/server/server_test.go. Go escapes are kept as written (String.raw). Everything
// about tokens, users and registration is added only when auth is on.
const jwtStdImports = String.raw`	"crypto/rand"
	"encoding/hex"
`;

const envStructPlain = String.raw`type env struct {
	app *fiber.App
	dir string
}
`;

const envStructJwt = String.raw`type env struct {
	app    *fiber.App
	dir    string
	secret []byte
	token  string
}
`;

const newEnvJwtBlock = String.raw`	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		t.Fatal(err)
	}
	e.secret = []byte(hex.EncodeToString(raw))
	deps.Users = jsonrepo.NewUserRepository(filepath.Join(e.dir, "users.json"))
	deps.JWTSecret = e.secret
	token, err := auth.SignToken("user-1", e.secret, time.Now())
	if err != nil {
		t.Fatal(err)
	}
	e.token = token
`;

const doPlain = String.raw`// do sends the request through app.Test.
func (e *env) do(t *testing.T, method, target, body string, headers ...string) reply {
	t.Helper()
	return exchange(t, e.app, e.request(method, target, body, headers))
}

// anon sends the request exactly as given, without credentials.
func (e *env) anon(t *testing.T, method, target, body string, headers ...string) reply {
	t.Helper()
	return e.do(t, method, target, body, headers...)
}

// rawHeaders is the credentials line of a hand-written request.
func (e *env) rawHeaders() string { return "" }
`;

const doJwt = String.raw`// do sends the request through app.Test with a valid bearer token, unless the request
// brings its own Authorization header.
func (e *env) do(t *testing.T, method, target, body string, headers ...string) reply {
	t.Helper()
	req := e.request(method, target, body, headers)
	if req.Header.Get("Authorization") == "" {
		req.Header.Set("Authorization", "Bearer "+e.token)
	}
	return exchange(t, e.app, req)
}

// anon sends the request exactly as given, without credentials.
func (e *env) anon(t *testing.T, method, target, body string, headers ...string) reply {
	t.Helper()
	return exchange(t, e.app, e.request(method, target, body, headers))
}

// rawHeaders is the credentials line of a hand-written request.
func (e *env) rawHeaders() string { return "Authorization: Bearer " + e.token + "\r\n" }
`;

const staticJwtCheck = String.raw`
	// Real routes are never swallowed by the fallback, whatever they answer.
	if r := e.anon(t, "GET", "/api/notes", ""); strings.Contains(string(r.body), "spa-index") {
		t.Errorf("GET /api/notes returned the SPA page: %s", r.body)
	}
`;

export const serverTestGoTemplate = (modulePath: string, hasAuth: boolean): string =>
  String.raw`package server

import (
	"bufio"
	"bytes"
	"compress/gzip"
	"context"
${hasAuth ? jwtStdImports : ''}	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gofiber/fiber/v3"

${hasAuth ? `\t"${modulePath}/internal/auth"\n` : ''}	"${modulePath}/internal/jsonrepo"
	"${modulePath}/internal/note"
)

const testOrigin = "http://localhost:5173"

// testConfig gives app.Test a generous timeout. The default is one second, which a slow
// machine (or the race detector) can exceed.
var testConfig = fiber.TestConfig{Timeout: 60 * time.Second, FailOnTimeout: true}

${hasAuth ? envStructJwt : envStructPlain}
func newEnv(t *testing.T, tweaks ...func(*Deps)) *env {
	t.Helper()
	e := &env{dir: t.TempDir()}
	deps := Deps{
		Notes:      jsonrepo.NewNoteRepository(filepath.Join(e.dir, "db.json")),
		CORSOrigin: testOrigin,
	}
${hasAuth ? newEnvJwtBlock : ''}	for _, tweak := range tweaks {
		tweak(&deps)
	}
	e.app = NewApp(deps)
	return e
}

// reply is a response, read completely.
type reply struct {
	status int
	header http.Header
	body   []byte
}

func exchange(t *testing.T, app *fiber.App, req *http.Request) reply {
	t.Helper()
	resp, err := app.Test(req, testConfig)
	if err != nil {
		t.Errorf("%s %s: %v", req.Method, req.URL, err)
		return reply{}
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		t.Errorf("%s %s: reading the response: %v", req.Method, req.URL, err)
	}
	return reply{status: resp.StatusCode, header: resp.Header, body: body}
}

// want fails the test unless the status matches.
func (r reply) want(t *testing.T, status int) reply {
	t.Helper()
	if r.status != status {
		t.Fatalf("status = %d, want %d; body: %s", r.status, status, r.body)
	}
	return r
}

func (r reply) decode(t *testing.T, v any) {
	t.Helper()
	if err := json.Unmarshal(r.body, v); err != nil {
		t.Fatalf("the response is not the expected JSON: %v\n%s", err, r.body)
	}
}

// wantError checks the status and the error envelope, and returns the message.
func (r reply) wantError(t *testing.T, status int, code string) string {
	t.Helper()
	r.want(t, status)
	if ct := r.header.Get("Content-Type"); !strings.HasPrefix(ct, "application/json") {
		t.Fatalf("an error must be JSON, Content-Type = %q", ct)
	}
	var out struct {
		Error struct {
			Code    string
			Message string
		}
	}
	r.decode(t, &out)
	if out.Error.Code != code || out.Error.Message == "" {
		t.Fatalf("error = %+v, want code %s and a message; body: %s", out.Error, code, r.body)
	}
	return out.Error.Message
}

func (e *env) request(method, target, body string, headers []string) *http.Request {
	req := httptest.NewRequest(method, target, strings.NewReader(body))
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	for i := 0; i+1 < len(headers); i += 2 {
		req.Header.Set(headers[i], headers[i+1])
	}
	return req
}

${hasAuth ? doJwt : doPlain}
func (e *env) createNote(t *testing.T, title, body string) note.Note {
	t.Helper()
	payload, err := json.Marshal(map[string]string{"title": title, "body": body})
	if err != nil {
		t.Fatal(err)
	}
	var created note.Note
	e.do(t, "POST", "/api/notes", string(payload)).want(t, 201).decode(t, &created)
	return created
}

func (e *env) listNotes(t *testing.T) []note.Note {
	t.Helper()
	var list []note.Note
	e.do(t, "GET", "/api/notes", "").want(t, 200).decode(t, &list)
	return list
}

// listen serves app on a real listener (127.0.0.1, any free port) and returns its address.
// app.Test cannot show what the server itself rejects before a handler runs.
func listen(t *testing.T, app *fiber.App) string {
	t.Helper()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	go func() {
		done <- app.Listener(ln, fiber.ListenConfig{
			DisableStartupMessage: true,
			GracefulContext:       ctx,
			ShutdownTimeout:       10 * time.Second,
		})
	}()
	t.Cleanup(func() {
		cancel()
		if err := <-done; err != nil {
			t.Errorf("listener: %v", err)
		}
	})
	return ln.Addr().String()
}

// rawExchange writes request to addr byte for byte and reads one response.
func rawExchange(t *testing.T, addr, request string) reply {
	t.Helper()
	conn, err := net.DialTimeout("tcp", addr, 5*time.Second)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(30 * time.Second))
	if _, err := io.WriteString(conn, request); err != nil {
		t.Fatal(err)
	}
	resp, err := http.ReadResponse(bufio.NewReader(conn), nil)
	if err != nil {
		t.Fatalf("no response: %v", err)
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		t.Fatal(err)
	}
	return reply{status: resp.StatusCode, header: resp.Header, body: body}
}

func (e *env) rawRequest(t *testing.T, addr, method, target, body string) reply {
	t.Helper()
	request := method + " " + target + " HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n" + e.rawHeaders()
	if body != "" {
		request += "Content-Type: application/json\r\nContent-Length: " + strconv.Itoa(len(body)) + "\r\n"
	}
	return rawExchange(t, addr, request+"\r\n"+body)
}

func gzipped(t *testing.T, s string) string {
	t.Helper()
	var buf bytes.Buffer
	zw := gzip.NewWriter(&buf)
	if _, err := zw.Write([]byte(s)); err != nil {
		t.Fatal(err)
	}
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}
	return buf.String()
}

// noteOfSize is a valid create request body of exactly size bytes.
func noteOfSize(size int) string {
	const head, tail = "{\"title\":\"t\",\"body\":\"", "\"}"
	return head + strings.Repeat("a", size-len(head)-len(tail)) + tail
}

func TestHealth(t *testing.T) {
	e := newEnv(t)
	var out struct {
		Status string
		Uptime float64
	}
	e.anon(t, "GET", "/health", "").want(t, 200).decode(t, &out)
	if out.Status != "ok" || out.Uptime < 0 {
		t.Fatalf("health = %+v", out)
	}
}

func TestCreateListAndGet(t *testing.T) {
	e := newEnv(t)
	if empty := e.do(t, "GET", "/api/notes", "").want(t, 200); strings.TrimSpace(string(empty.body)) != "[]" {
		t.Fatalf("an empty list is [], got %s", empty.body)
	}

	created := e.createNote(t, "first", "hello")
	if ok, _ := regexp.MatchString("^[0-9a-f]{32}$", created.ID); !ok {
		t.Errorf("id = %q, want 32 hex characters", created.ID)
	}
	if created.Title != "first" || created.Body != "hello" {
		t.Errorf("created = %+v", created)
	}
	for _, stamp := range []string{created.CreatedAt, created.UpdatedAt} {
		if _, err := time.Parse(note.TimeLayout, stamp); err != nil || len(stamp) != 24 || !strings.HasSuffix(stamp, "Z") {
			t.Errorf("timestamp %q is not UTC with milliseconds: %v", stamp, err)
		}
	}
	if created.CreatedAt != created.UpdatedAt {
		t.Errorf("a new note has createdAt == updatedAt: %+v", created)
	}

	if list := e.listNotes(t); len(list) != 1 || list[0] != created {
		t.Errorf("list = %+v, want just %+v", list, created)
	}
	var got note.Note
	e.do(t, "GET", "/api/notes/"+created.ID, "").want(t, 200).decode(t, &got)
	if got != created {
		t.Errorf("get = %+v, want %+v", got, created)
	}
}

func TestCreateIgnoresUnknownKeysAndCaseVariants(t *testing.T) {
	e := newEnv(t)
	payload := "{\"title\":\"right\",\"Title\":\"wrong\",\"id\":\"evil\",\"createdAt\":\"1999\",\"updatedAt\":\"1999\",\"extra\":1}"
	var created note.Note
	e.do(t, "POST", "/api/notes", payload).want(t, 201).decode(t, &created)
	if created.Title != "right" || created.ID == "evil" || created.CreatedAt == "1999" || created.UpdatedAt == "1999" {
		t.Fatalf("input must only supply title and body: %+v", created)
	}
}

func TestUnknownIDIs404(t *testing.T) {
	e := newEnv(t)
	for _, c := range []struct{ method, body string }{{"GET", ""}, {"PUT", "{\"title\":\"x\"}"}, {"DELETE", ""}} {
		msg := e.do(t, c.method, "/api/notes/nope", c.body).wantError(t, 404, "NOT_FOUND")
		if msg != "Note nope not found" {
			t.Errorf("%s: message = %q", c.method, msg)
		}
	}
}

func TestCreateValidation(t *testing.T) {
	e := newEnv(t)
	bad := map[string]string{
		"no title":            "{}",
		"empty title":         "{\"title\":\"\"}",
		"blank title":         "{\"title\":\"   \"}",
		"unicode blank title": "{\"title\":\"\\u00a0\\ufeff\"}",
		"number title":        "{\"title\":1}",
		"boolean title":       "{\"title\":true}",
		"array title":         "{\"title\":[\"a\"]}",
		"null title":          "{\"title\":null}",
		"number body":         "{\"title\":\"a\",\"body\":1}",
		"null body":           "{\"title\":\"a\",\"body\":null}",
		"boolean body":        "{\"title\":\"a\",\"body\":false}",
		"capitalised key":     "{\"Title\":\"a\"}",
		"upper-case key":      "{\"TITLE\":\"a\"}",
		"array body request":  "[]",
		"array of objects":    "[{\"title\":\"a\"}]",
		"empty JSON body":     "",
	}
	for name, payload := range bad {
		t.Run(name, func(t *testing.T) {
			e.do(t, "POST", "/api/notes", payload, "Content-Type", "application/json").wantError(t, 400, "BAD_REQUEST")
		})
	}
	if list := e.listNotes(t); len(list) != 0 {
		t.Fatalf("a rejected request stored something: %+v", list)
	}
}

func TestOnlyJSONBodiesAreRead(t *testing.T) {
	e := newEnv(t)
	payload := "{\"title\":\"a\"}"
	e.do(t, "POST", "/api/notes", payload, "Content-Type", "text/plain").wantError(t, 400, "BAD_REQUEST")
	e.do(t, "POST", "/api/notes", payload, "Content-Type", "").wantError(t, 400, "BAD_REQUEST")
	e.do(t, "POST", "/api/notes", payload, "Content-Type", "application/x-www-form-urlencoded").wantError(t, 400, "BAD_REQUEST")
}

func TestUpdateChangesOnlyTitleAndBody(t *testing.T) {
	e := newEnv(t)
	created := e.createNote(t, "old", "keep")

	var byTitle note.Note
	e.do(t, "PUT", "/api/notes/"+created.ID, "{\"title\":\"new\"}").want(t, 200).decode(t, &byTitle)
	if byTitle.Title != "new" || byTitle.Body != "keep" {
		t.Fatalf("a title-only update must keep the body: %+v", byTitle)
	}

	var byBody note.Note
	e.do(t, "PUT", "/api/notes/"+created.ID, "{\"body\":\"\"}").want(t, 200).decode(t, &byBody)
	if byBody.Title != "new" || byBody.Body != "" {
		t.Fatalf("a body-only update must keep the title: %+v", byBody)
	}

	hostile := "{\"id\":\"evil\",\"createdAt\":\"1999\",\"updatedAt\":\"1999\",\"Title\":\"wrong\",\"title\":\"final\"}"
	var last note.Note
	e.do(t, "PUT", "/api/notes/"+created.ID, hostile).want(t, 200).decode(t, &last)
	if last.ID != created.ID || last.CreatedAt != created.CreatedAt || last.Title != "final" {
		t.Fatalf("id and createdAt are immutable and keys are exact: %+v", last)
	}
	if last.UpdatedAt < created.UpdatedAt || last.UpdatedAt == "1999" {
		t.Fatalf("updatedAt = %q", last.UpdatedAt)
	}
	if got := e.listNotes(t); len(got) != 1 || got[0] != last {
		t.Fatalf("list = %+v, want %+v", got, last)
	}
}

func TestUpdateValidation(t *testing.T) {
	e := newEnv(t)
	created := e.createNote(t, "old", "keep")
	bad := map[string]string{
		"empty object":     "{}",
		"unknown keys":     "{\"id\":\"x\",\"createdAt\":\"y\"}",
		"capitalised key":  "{\"Title\":\"x\"}",
		"upper-case key":   "{\"BODY\":\"x\"}",
		"null title":       "{\"title\":null}",
		"blank title":      "{\"title\":\" \"}",
		"number title":     "{\"title\":2}",
		"null body":        "{\"body\":null}",
		"object body":      "{\"body\":{}}",
		"one bad of two":   "{\"title\":\"ok\",\"body\":null}",
		"array":            "[]",
		"scalar":           "\"title\"",
		"truncated object": "{\"title\":",
	}
	for name, payload := range bad {
		t.Run(name, func(t *testing.T) {
			e.do(t, "PUT", "/api/notes/"+created.ID, payload).wantError(t, 400, "BAD_REQUEST")
		})
	}
	if got := e.listNotes(t); len(got) != 1 || got[0] != created {
		t.Fatalf("a rejected update changed the note: %+v", got)
	}
}

func TestDeleteOnceThen404(t *testing.T) {
	e := newEnv(t)
	created := e.createNote(t, "a", "")
	other := e.createNote(t, "b", "")

	if r := e.do(t, "DELETE", "/api/notes/"+created.ID, "").want(t, 204); len(r.body) != 0 {
		t.Errorf("a 204 has no body, got %q", r.body)
	}
	e.do(t, "GET", "/api/notes/"+created.ID, "").wantError(t, 404, "NOT_FOUND")
	e.do(t, "DELETE", "/api/notes/"+created.ID, "").wantError(t, 404, "NOT_FOUND")
	if got := e.listNotes(t); len(got) != 1 || got[0] != other {
		t.Fatalf("only the other note should remain: %+v", got)
	}
}

func TestNotesArePersistedAtomically(t *testing.T) {
	e := newEnv(t)
	created := e.createNote(t, "persisted", "on disk")
	for _, title := range []string{"second write", "third write over the second"} {
		e.do(t, "PUT", "/api/notes/"+created.ID, "{\"title\":\""+title+"\"}").want(t, 200)
	}

	raw, err := os.ReadFile(filepath.Join(e.dir, "db.json"))
	if err != nil {
		t.Fatal(err)
	}
	var file struct{ Notes []note.Note }
	if err := json.Unmarshal(raw, &file); err != nil {
		t.Fatalf("db.json is not valid JSON: %v\n%s", err, raw)
	}
	if len(file.Notes) != 1 || file.Notes[0].Title != "third write over the second" {
		t.Fatalf("db.json = %s", raw)
	}
	left, _ := filepath.Glob(filepath.Join(e.dir, "*.tmp"))
	if len(left) != 0 {
		t.Fatalf("temporary files left behind: %v", left)
	}
}

// Fiber reuses its request buffers: a value that was stored without being copied
// changes under the next request.
func TestStoredValuesSurviveBufferReuse(t *testing.T) {
	e := newEnv(t)
	want := map[string]note.Note{}
	for i := 0; i < 60; i++ {
		title := fmt.Sprintf("title-%03d-%s", i, strings.Repeat("x", i%7))
		body := strings.Repeat(string(rune('a'+i%26)), 10+i%13)
		created := e.createNote(t, title, body)
		want[created.ID] = created

		// Requests with other path and body lengths in between reuse the same buffers.
		e.do(t, "GET", "/api/notes/"+created.ID, "").want(t, 200)
		e.do(t, "GET", "/api/notes/"+strings.Repeat("z", 1+i%40), "").want(t, 404)
		e.do(t, "POST", "/api/notes", "{\"title\":\"filler\"}").want(t, 201)
	}

	byID := map[string]note.Note{}
	for _, n := range e.listNotes(t) {
		byID[n.ID] = n
	}
	for id, created := range want {
		if byID[id] != created {
			t.Fatalf("note %s changed after it was stored: got %+v, want %+v", id, byID[id], created)
		}
		var fetched note.Note
		e.do(t, "GET", "/api/notes/"+id, "").want(t, 200).decode(t, &fetched)
		if fetched != created {
			t.Fatalf("note %s fetched as %+v, want %+v", id, fetched, created)
		}
	}
}

func TestConcurrentCreatesAllLand(t *testing.T) {
	e := newEnv(t)
	const workers, each = 8, 6
	var wg sync.WaitGroup
	for w := 0; w < workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := 0; i < each; i++ {
				payload := fmt.Sprintf("{\"title\":\"w%d-n%d\",\"body\":\"%s\"}", w, i, strings.Repeat("b", w+i))
				if r := e.do(t, "POST", "/api/notes", payload); r.status != 201 {
					t.Errorf("create w%d-n%d: status %d: %s", w, i, r.status, r.body)
				}
			}
		}()
	}
	wg.Wait()

	list := e.listNotes(t)
	if len(list) != workers*each {
		t.Fatalf("%d notes stored, want %d", len(list), workers*each)
	}
	ids := map[string]bool{}
	for _, n := range list {
		var w, i int
		if _, err := fmt.Sscanf(n.Title, "w%d-n%d", &w, &i); err != nil {
			t.Fatalf("unexpected title %q", n.Title)
		}
		if n.Body != strings.Repeat("b", w+i) {
			t.Errorf("note %s: body %q does not belong to its title", n.Title, n.Body)
		}
		ids[n.ID] = true
	}
	if len(ids) != len(list) {
		t.Errorf("ids are not unique: %d distinct of %d", len(ids), len(list))
	}
}

func TestPathIDsAreDecodedExactlyOnce(t *testing.T) {
	e := newEnv(t)
	seed := []note.Note{
		{ID: "a b", Title: "space"},
		{ID: "a/b", Title: "slash"},
		{ID: "a%2Fb", Title: "percent"},
	}
	data, err := json.Marshal(map[string]any{"notes": seed})
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(e.dir, "db.json"), data, 0o644); err != nil {
		t.Fatal(err)
	}

	cases := []struct{ target, title string }{
		{"/api/notes/a%20b", "space"},
		{"/api/notes/a%2Fb", "slash"},
		{"/api/notes/a%252Fb", "percent"},
	}
	for _, tc := range cases {
		var got note.Note
		e.do(t, "GET", tc.target, "").want(t, 200).decode(t, &got)
		if got.Title != tc.title {
			t.Errorf("GET %s found %q, want %q", tc.target, got.Title, tc.title)
		}
	}
	e.do(t, "GET", "/api/notes/%FF", "").wantError(t, 400, "BAD_REQUEST")
}

// http.NewRequest refuses a malformed escape, so these go over a real connection.
func TestMalformedPercentEncodingIs400(t *testing.T) {
	e := newEnv(t)
	addr := listen(t, e.app)
	for _, method := range []string{"GET", "PUT", "DELETE"} {
		body := ""
		if method == "PUT" {
			body = "{\"title\":\"x\"}"
		}
		for _, target := range []string{"/api/notes/%E0%A4%A", "/api/notes/%", "/api/notes/%zz", "/api/notes/ok%2"} {
			e.rawRequest(t, addr, method, target, body).wantError(t, 400, "BAD_REQUEST")
		}
	}
}

func TestUnknownRoutesAre404InTheEnvelope(t *testing.T) {
	e := newEnv(t)
	msg := e.anon(t, "GET", "/nope", "").wantError(t, 404, "NOT_FOUND")
	if msg != "Route GET /nope not found" {
		t.Errorf("message = %q", msg)
	}
	e.do(t, "GET", "/api/nope", "").wantError(t, 404, "NOT_FOUND")
}

// Fiber answers 405 for a known path with another method; this API answers 404.
func TestWrongMethodOnAKnownPathIs404(t *testing.T) {
	e := newEnv(t)
	created := e.createNote(t, "a", "")
	cases := []struct{ method, target string }{
		{"POST", "/health"},
		{"DELETE", "/health"},
		{"PATCH", "/api/notes"},
		{"PUT", "/api/notes"},
		{"DELETE", "/api/notes"},
		{"POST", "/api/notes/" + created.ID},
		{"PATCH", "/api/notes/" + created.ID},
	}
	for _, tc := range cases {
		if tc.target == "/health" {
			e.anon(t, tc.method, tc.target, "").wantError(t, 404, "NOT_FOUND")
			continue
		}
		e.do(t, tc.method, tc.target, "").wantError(t, 404, "NOT_FOUND")
	}
}

func TestJSONBodyRules(t *testing.T) {
	good := "{\"title\":\"a\"}"
	cases := []struct {
		name    string
		body    string
		headers []string
		status  int
		code    string
	}{
		{"utf-8 charset", good, []string{"Content-Type", "application/json; charset=utf-8"}, 201, ""},
		{"upper-case charset", good, []string{"Content-Type", "application/json; charset=UTF-8"}, 201, ""},
		{"latin-1 charset", good, []string{"Content-Type", "application/json; charset=iso-8859-1"}, 415, "UNSUPPORTED_MEDIA_TYPE"},
		{"identity encoding", good, []string{"Content-Encoding", "identity"}, 201, ""},
		{"zstd encoding", good, []string{"Content-Encoding", "zstd"}, 415, "UNSUPPORTED_MEDIA_TYPE"},
		{"compress encoding", good, []string{"Content-Encoding", "compress"}, 415, "UNSUPPORTED_MEDIA_TYPE"},
		{"corrupt gzip", "not gzip data", []string{"Content-Encoding", "gzip"}, 400, "BAD_REQUEST"},
		{"truncated object", "{\"title\":\"a\"", nil, 400, "BAD_REQUEST"},
		{"bare string", "\"a\"", nil, 400, "BAD_REQUEST"},
		{"bare number", "42", nil, 400, "BAD_REQUEST"},
		{"bare null", "null", nil, 400, "BAD_REQUEST"},
		{"array", "[]", nil, 400, "BAD_REQUEST"},
		{"trailing garbage", good + " x", nil, 400, "BAD_REQUEST"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			e := newEnv(t)
			r := e.do(t, "POST", "/api/notes", tc.body, tc.headers...)
			if tc.status == 201 {
				r.want(t, 201)
				return
			}
			r.wantError(t, tc.status, tc.code)
		})
	}
}

func TestGzipBodiesAreDecoded(t *testing.T) {
	e := newEnv(t)
	var created note.Note
	e.do(t, "POST", "/api/notes", gzipped(t, "{\"title\":\"zipped\",\"body\":\"ok\"}"), "Content-Encoding", "gzip").
		want(t, 201).decode(t, &created)
	if created.Title != "zipped" || created.Body != "ok" {
		t.Fatalf("created = %+v", created)
	}
}

func TestBodyLimit(t *testing.T) {
	if BodyLimit != 102400 {
		t.Fatalf("BodyLimit = %d, want 102400 (100 KiB)", BodyLimit)
	}
	e := newEnv(t)

	// Exactly at the limit is accepted, plain and compressed.
	var atLimit note.Note
	e.do(t, "POST", "/api/notes", noteOfSize(BodyLimit)).want(t, 201).decode(t, &atLimit)
	if len(atLimit.Body) != BodyLimit-len("{\"title\":\"t\",\"body\":\"\"}") {
		t.Errorf("the stored body was changed: %d bytes", len(atLimit.Body))
	}
	e.do(t, "POST", "/api/notes", gzipped(t, noteOfSize(BodyLimit)), "Content-Encoding", "gzip").want(t, 201)

	// A small compressed body that inflates beyond the limit must not get through.
	big := gzipped(t, noteOfSize(BodyLimit+1))
	if len(big) > 2000 {
		t.Fatalf("the test body should compress well, got %d bytes", len(big))
	}
	e.do(t, "POST", "/api/notes", big, "Content-Encoding", "gzip").wantError(t, 413, "PAYLOAD_TOO_LARGE")
	e.do(t, "POST", "/api/notes", gzipped(t, noteOfSize(10*BodyLimit)), "Content-Encoding", "gzip").wantError(t, 413, "PAYLOAD_TOO_LARGE")

	if list := e.listNotes(t); len(list) != 2 {
		t.Fatalf("%d notes stored, want only the two at the limit", len(list))
	}
}

// The server refuses an oversize body before any handler runs, which app.Test reports as
// an error instead of a response, so this goes over a real listener. Only the headers are
// sent: the server answers and closes without a client write still in flight.
func TestBodyOverTheLimitIs413(t *testing.T) {
	e := newEnv(t)
	addr := listen(t, e.app)
	request := "POST /api/notes HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n" +
		"Content-Type: application/json\r\n" + e.rawHeaders() +
		"Content-Length: " + strconv.Itoa(BodyLimit+1) + "\r\n\r\n"
	rawExchange(t, addr, request).wantError(t, 413, "PAYLOAD_TOO_LARGE")

	// One byte less is a normal request, over the same kind of connection.
	exact := noteOfSize(BodyLimit)
	e.rawRequest(t, addr, "POST", "/api/notes", exact).want(t, 201)
}

func TestCORS(t *testing.T) {
	e := newEnv(t)
	const allowOrigin = "Access-Control-Allow-Origin"

	if got := e.anon(t, "GET", "/health", "", "Origin", testOrigin).want(t, 200).header.Get(allowOrigin); got != testOrigin {
		t.Errorf("allowed origin: %s = %q, want %q", allowOrigin, got, testOrigin)
	}
	if got := e.anon(t, "GET", "/health", "", "Origin", "http://evil.example").want(t, 200).header.Get(allowOrigin); got != "" {
		t.Errorf("denied origin: %s = %q, want none", allowOrigin, got)
	}
	if got := e.anon(t, "GET", "/health", "").header.Get(allowOrigin); got != "" {
		t.Errorf("no Origin header: %s = %q, want none", allowOrigin, got)
	}

	preflight := func(origin string) reply {
		return e.anon(t, "OPTIONS", "/api/notes", "",
			"Origin", origin,
			"Access-Control-Request-Method", "POST",
			"Access-Control-Request-Headers", "${hasAuth ? 'content-type, authorization' : 'content-type'}")
	}
	ok := preflight(testOrigin).want(t, 204)
	if got := ok.header.Get(allowOrigin); got != testOrigin {
		t.Errorf("preflight: %s = %q, want %q", allowOrigin, got, testOrigin)
	}
	allowed := ok.header.Get("Access-Control-Allow-Headers")
	for _, header := range []string{${hasAuth ? '"Content-Type", "Authorization"' : '"Content-Type"'}} {
		if !strings.Contains(allowed, header) {
			t.Errorf("preflight does not allow %s: %q", header, allowed)
		}
	}
	if got := preflight("http://evil.example").header.Get(allowOrigin); got != "" {
		t.Errorf("denied preflight: %s = %q, want none", allowOrigin, got)
	}
}

func TestCORSOriginComesFromTheConfiguration(t *testing.T) {
	e := newEnv(t, func(d *Deps) { d.CORSOrigin = "https://app.example.com" })
	if got := e.anon(t, "GET", "/health", "", "Origin", "https://app.example.com").header.Get("Access-Control-Allow-Origin"); got != "https://app.example.com" {
		t.Errorf("configured origin: got %q", got)
	}
	if got := e.anon(t, "GET", "/health", "", "Origin", testOrigin).header.Get("Access-Control-Allow-Origin"); got != "" {
		t.Errorf("the default origin must not be allowed any more: got %q", got)
	}
}

func writeFile(t *testing.T, path, content string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestStaticFilesAndSPAFallback(t *testing.T) {
	base := t.TempDir()
	root := filepath.Join(base, "dist")
	writeFile(t, filepath.Join(root, "index.html"), "<!doctype html><title>spa-index</title>")
	writeFile(t, filepath.Join(root, "assets", "app.js"), "console.log('static-asset');")
	writeFile(t, filepath.Join(root, ".hidden"), "dotfile-content")
	writeFile(t, filepath.Join(base, "outside.txt"), "outside-secret")
	e := newEnv(t, func(d *Deps) { d.StaticDir = root })

	if r := e.anon(t, "GET", "/", "").want(t, 200); !strings.Contains(string(r.body), "spa-index") {
		t.Errorf("GET / = %s", r.body)
	}
	js := e.anon(t, "GET", "/assets/app.js", "").want(t, 200)
	if !strings.Contains(string(js.body), "static-asset") || !strings.Contains(js.header.Get("Content-Type"), "javascript") {
		t.Errorf("GET /assets/app.js = %s (%s)", js.body, js.header.Get("Content-Type"))
	}
	for _, route := range []string{"/some/client/route", "/deep/link/42"} {
		if r := e.anon(t, "GET", route, "").want(t, 200); !strings.Contains(string(r.body), "spa-index") {
			t.Errorf("GET %s must fall back to index.html: %s", route, r.body)
		}
	}

	// /api and /health stay real 404s instead of the SPA page.
	e.anon(t, "GET", "/api/nope", "").wantError(t, 404, "NOT_FOUND")
	e.anon(t, "GET", "/health/extra", "").wantError(t, 404, "NOT_FOUND")
	// The fallback is for GET only.
	e.anon(t, "POST", "/some/route", "").wantError(t, 404, "NOT_FOUND")
${hasAuth ? staticJwtCheck : ''}
	// Dotfiles are not served, and nothing outside the root is reachable.
	for _, target := range []string{
		"/.hidden", "/../outside.txt", "/%2e%2e/outside.txt", "/..%2foutside.txt",
		"/assets/../../outside.txt", "/assets/%2e%2e/%2e%2e/outside.txt", "/%2e%2e%2foutside.txt",
	} {
		r := e.anon(t, "GET", target, "")
		if strings.Contains(string(r.body), "outside-secret") || strings.Contains(string(r.body), "dotfile-content") {
			t.Errorf("GET %s leaked a file: %s", target, r.body)
		}
	}
}

func TestNoStaticFilesWithoutStaticDir(t *testing.T) {
	e := newEnv(t)
	e.anon(t, "GET", "/", "").wantError(t, 404, "NOT_FOUND")
	e.anon(t, "GET", "/index.html", "").wantError(t, 404, "NOT_FOUND")
}
`;
