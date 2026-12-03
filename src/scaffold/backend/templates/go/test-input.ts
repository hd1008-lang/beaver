// internal/note/input_test.go. Go escapes are kept as written (String.raw).
export const noteInputTestGoTemplate = (modulePath: string): string => String.raw`package note

import (
	"errors"
	"net/http"
	"testing"

	"${modulePath}/internal/httperr"
)

// wantBadRequest fails unless err is the 400 BAD_REQUEST application error.
func wantBadRequest(t *testing.T, err error, input string) {
	t.Helper()
	var appErr *httperr.AppError
	if !errors.As(err, &appErr) {
		t.Fatalf("%s: want a 400 application error, got %v", input, err)
	}
	if appErr.Status != http.StatusBadRequest || appErr.Code != "BAD_REQUEST" {
		t.Fatalf("%s: got %d %s, want 400 BAD_REQUEST", input, appErr.Status, appErr.Code)
	}
}

func TestParseCreateAccepts(t *testing.T) {
	cases := []struct {
		name  string
		input string
		title string
		body  string
	}{
		{"title only", "{\"title\":\"a\"}", "a", ""},
		{"title and body", "{\"title\":\"a\",\"body\":\"b\"}", "a", "b"},
		{"empty body is a string", "{\"title\":\"a\",\"body\":\"\"}", "a", ""},
		{"surrounding whitespace", " \r\n{\"title\":\"a\"}\t\n", "a", ""},
		{"unknown keys are dropped", "{\"title\":\"a\",\"id\":\"x\",\"createdAt\":\"y\",\"extra\":[1]}", "a", ""},
		{"exact key wins over a case variant", "{\"Title\":\"wrong\",\"title\":\"right\",\"BODY\":\"no\"}", "right", ""},
		{"unicode is kept", "{\"title\":\"caf\u00e9 \\u2603\"}", "caf\u00e9 \u2603", ""},
		{"U+0085 is not JavaScript whitespace", "{\"title\":\"\\u0085\"}", "\u0085", ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := ParseCreate([]byte(tc.input))
			if err != nil {
				t.Fatalf("%s: %v", tc.input, err)
			}
			if got.Title != tc.title || got.Body != tc.body {
				t.Fatalf("%s: got %+v, want title %q body %q", tc.input, got, tc.title, tc.body)
			}
		})
	}
}

func TestParseCreateRejects(t *testing.T) {
	cases := []struct {
		name  string
		input string
	}{
		{"empty input", ""},
		{"whitespace only", "  \n"},
		{"array", "[]"},
		{"array of objects", "[{\"title\":\"a\"}]"},
		{"string", "\"title\""},
		{"number", "42"},
		{"null", "null"},
		{"boolean", "true"},
		{"truncated object", "{\"title\":\"a\""},
		{"missing value", "{\"title\":}"},
		{"no title", "{}"},
		{"only a body", "{\"body\":\"b\"}"},
		{"empty title", "{\"title\":\"\"}"},
		{"blank title", "{\"title\":\"   \"}"},
		{"title of unicode whitespace", "{\"title\":\"\\u00a0\\u2003\\ufeff\"}"},
		{"null title", "{\"title\":null}"},
		{"number title", "{\"title\":1}"},
		{"boolean title", "{\"title\":true}"},
		{"array title", "{\"title\":[\"a\"]}"},
		{"object title", "{\"title\":{\"a\":1}}"},
		{"null body", "{\"title\":\"a\",\"body\":null}"},
		{"number body", "{\"title\":\"a\",\"body\":1}"},
		{"boolean body", "{\"title\":\"a\",\"body\":false}"},
		{"array body", "{\"title\":\"a\",\"body\":[]}"},
		{"object body", "{\"title\":\"a\",\"body\":{}}"},
		{"case-variant key only", "{\"Title\":\"a\"}"},
		{"upper-case key only", "{\"TITLE\":\"a\"}"},
		{"key with a space", "{\"title \":\"a\"}"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := ParseCreate([]byte(tc.input))
			wantBadRequest(t, err, tc.input)
		})
	}
}

func TestParseUpdateAccepts(t *testing.T) {
	str := func(s string) *string { return &s }
	cases := []struct {
		name  string
		input string
		title *string
		body  *string
	}{
		{"title only", "{\"title\":\"a\"}", str("a"), nil},
		{"body only", "{\"body\":\"b\"}", nil, str("b")},
		{"empty body only", "{\"body\":\"\"}", nil, str("")},
		{"both", "{\"title\":\"a\",\"body\":\"b\"}", str("a"), str("b")},
		{"unknown keys are dropped", "{\"id\":\"x\",\"createdAt\":\"y\",\"body\":\"b\"}", nil, str("b")},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := ParseUpdate([]byte(tc.input))
			if err != nil {
				t.Fatalf("%s: %v", tc.input, err)
			}
			if !samePtr(got.Title, tc.title) || !samePtr(got.Body, tc.body) {
				t.Fatalf("%s: got %+v", tc.input, got)
			}
		})
	}
}

func samePtr(a, b *string) bool {
	if a == nil || b == nil {
		return a == b
	}
	return *a == *b
}

func TestParseUpdateRejects(t *testing.T) {
	inputs := []string{
		"",
		"[]",
		"null",
		"{",
		"{}",
		"{\"id\":\"x\"}",
		"{\"createdAt\":\"y\",\"extra\":true}",
		"{\"Title\":\"a\"}",
		"{\"BODY\":\"a\"}",
		"{\"title\":null}",
		"{\"title\":\"\"}",
		"{\"title\":\"   \"}",
		"{\"title\":2}",
		"{\"body\":null}",
		"{\"body\":3}",
		"{\"body\":{}}",
		"{\"title\":\"ok\",\"body\":null}",
		"{\"title\":null,\"body\":\"ok\"}",
	}
	for _, input := range inputs {
		_, err := ParseUpdate([]byte(input))
		wantBadRequest(t, err, input)
	}
}
`;
