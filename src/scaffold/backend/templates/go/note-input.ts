// internal/note/input.go — parity with node/validation.ts. The body is decoded to a map
// of raw values and only the exact keys title and body are picked: decoding straight
// into a struct would match keys case-insensitively and treat null as absent.
export const noteInputGoTemplate = (modulePath: string): string => `package note

import (
	"bytes"
	"encoding/json"
	"strings"
	"unicode"

	"${modulePath}/internal/httperr"
)

func notAnObject() error {
	return httperr.BadRequest("Request body must be a JSON object")
}

// stringValue decodes a JSON string. null and every other type are rejected.
func stringValue(raw json.RawMessage) (string, bool) {
	if bytes.Equal(bytes.TrimSpace(raw), []byte("null")) {
		return "", false
	}
	var s string
	if err := json.Unmarshal(raw, &s); err != nil {
		return "", false
	}
	return s, true
}

// isBlank follows JavaScript's String.prototype.trim: it trims U+FEFF but not U+0085.
func isBlank(s string) bool {
	return strings.TrimFunc(s, func(r rune) bool {
		return (unicode.IsSpace(r) && r != 0x85) || r == 0xFEFF
	}) == ""
}

func readFields(raw []byte) (UpdateInput, error) {
	trimmed := bytes.Trim(raw, " \\t\\r\\n")
	if len(trimmed) == 0 || trimmed[0] != '{' {
		return UpdateInput{}, notAnObject()
	}
	var obj map[string]json.RawMessage
	if err := json.Unmarshal(trimmed, &obj); err != nil {
		return UpdateInput{}, notAnObject()
	}

	var fields UpdateInput
	if rawTitle, present := obj["title"]; present {
		title, valid := stringValue(rawTitle)
		if !valid || isBlank(title) {
			return UpdateInput{}, httperr.BadRequest("title must be a non-blank string")
		}
		fields.Title = &title
	}
	if rawBody, present := obj["body"]; present {
		body, valid := stringValue(rawBody)
		if !valid {
			return UpdateInput{}, httperr.BadRequest("body must be a string")
		}
		fields.Body = &body
	}
	return fields, nil
}

// ParseCreate validates a POST body: a JSON object with a non-blank string title and
// an optional string body. Unknown keys are dropped.
func ParseCreate(raw []byte) (CreateInput, error) {
	fields, err := readFields(raw)
	if err != nil {
		return CreateInput{}, err
	}
	if fields.Title == nil {
		return CreateInput{}, httperr.BadRequest("title is required")
	}
	in := CreateInput{Title: *fields.Title}
	if fields.Body != nil {
		in.Body = *fields.Body
	}
	return in, nil
}

// ParseUpdate validates a PUT body: at least one of title and body must be present.
func ParseUpdate(raw []byte) (UpdateInput, error) {
	fields, err := readFields(raw)
	if err != nil {
		return UpdateInput{}, err
	}
	if fields.Title == nil && fields.Body == nil {
		return UpdateInput{}, httperr.BadRequest("Provide at least one of: title, body")
	}
	return fields, nil
}
`;
