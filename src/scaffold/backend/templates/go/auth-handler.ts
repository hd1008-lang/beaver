// internal/auth/handler.go — POST /register and /login, equal to node/routes/auth.ts in
// statuses, codes and messages. Emitted only when auth is on.
export const authHandlerGoTemplate = (modulePath: string): string => `package auth

import (
	"bytes"
	"encoding/json"
	"errors"
	"strings"
	"sync"
	"time"
	"unicode"

	"github.com/gofiber/fiber/v3"

	"${modulePath}/internal/httperr"
	"${modulePath}/internal/user"
)

// Handler serves the register and login routes.
type Handler struct {
	users  user.Repository
	secret []byte
}

// NewHandler returns a Handler that stores users in repo and signs tokens with secret.
func NewHandler(repo user.Repository, secret []byte) *Handler {
	return &Handler{users: repo, secret: secret}
}

// Register mounts the routes on r (paths are relative to wherever r is mounted).
func (h *Handler) Register(r fiber.Router) {
	r.Post("/register", h.register)
	r.Post("/login", h.login)
}

func badCredentials() error {
	return httperr.BadRequest("email and password must be non-empty strings")
}

// jsTrim follows JavaScript's String.prototype.trim: it trims U+FEFF but not U+0085.
func jsTrim(s string) string {
	return strings.TrimFunc(s, func(r rune) bool {
		return (unicode.IsSpace(r) && r != 0x85) || r == 0xFEFF
	})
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

// readCredentials picks the exact keys email and password from a JSON object (decoding
// into a struct would match keys case-insensitively and treat null as absent). The email
// is returned trimmed and lower-cased; the password is used as given.
func readCredentials(raw []byte) (email, password string, err error) {
	trimmed := bytes.Trim(raw, " \\t\\r\\n")
	if len(trimmed) == 0 || trimmed[0] != '{' {
		return "", "", badCredentials()
	}
	var obj map[string]json.RawMessage
	if json.Unmarshal(trimmed, &obj) != nil {
		return "", "", badCredentials()
	}
	email, okEmail := stringValue(obj["email"])
	password, okPassword := stringValue(obj["password"])
	email = strings.ToLower(jsTrim(email))
	if !okEmail || email == "" || !okPassword || password == "" {
		return "", "", badCredentials()
	}
	return email, password, nil
}

func (h *Handler) issue(c fiber.Ctx, status int, userID string) error {
	token, err := SignToken(userID, h.secret, time.Now())
	if err != nil {
		return err
	}
	return c.Status(status).JSON(fiber.Map{"token": token})
}

func (h *Handler) register(c fiber.Ctx) error {
	email, password, err := readCredentials(c.Body())
	if err != nil {
		return err
	}
	// The hash is slow: compute it before the store's lock is taken.
	hash, err := HashPassword(password)
	if err != nil {
		return err
	}
	created, err := h.users.Create(c.Context(), user.CreateInput{Email: email, PasswordHash: hash})
	if errors.Is(err, user.ErrEmailTaken) {
		return httperr.New(fiber.StatusConflict, "CONFLICT", "Email already registered")
	}
	if err != nil {
		return err
	}
	return h.issue(c, fiber.StatusCreated, created.ID)
}

// dummyHash is verified against when the email is unknown, so an unknown email and a
// wrong password cost the same time (no account enumeration by timing).
var dummyHash = sync.OnceValue(func() string {
	hash, _ := HashPassword("unknown-user")
	return hash
})

func (h *Handler) login(c fiber.Ctx) error {
	email, password, err := readCredentials(c.Body())
	if err != nil {
		return err
	}
	found, err := h.users.FindByEmail(c.Context(), email)
	if errors.Is(err, user.ErrNotFound) {
		VerifyPassword(password, dummyHash())
		return invalidCredentials()
	}
	if err != nil {
		return err
	}
	if !VerifyPassword(password, found.PasswordHash) {
		return invalidCredentials()
	}
	return h.issue(c, fiber.StatusOK, found.ID)
}

func invalidCredentials() error {
	return httperr.New(fiber.StatusUnauthorized, "UNAUTHORIZED", "Invalid credentials")
}
`;
