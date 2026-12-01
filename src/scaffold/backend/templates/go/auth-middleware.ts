// internal/auth/middleware.go — counterpart of node/middleware/require-auth.ts. Emitted
// only when auth is on.
export const authMiddlewareGoTemplate = (modulePath: string): string => `package auth

import (
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"

	"${modulePath}/internal/httperr"
)

const (
	bearerPrefix = "Bearer "
	userIDKey    = "auth.userID"
)

// Middleware rejects a request without a valid bearer token with 401 UNAUTHORIZED and
// otherwise stores the token's subject for UserID.
func Middleware(secret []byte) fiber.Handler {
	return func(c fiber.Ctx) error {
		header := c.Get(fiber.HeaderAuthorization)
		if !strings.HasPrefix(header, bearerPrefix) {
			return httperr.New(fiber.StatusUnauthorized, "UNAUTHORIZED", "Missing bearer token")
		}
		sub, err := VerifyToken(header[len(bearerPrefix):], secret, time.Now())
		if err != nil {
			return httperr.New(fiber.StatusUnauthorized, "UNAUTHORIZED", "Invalid or expired token")
		}
		// Fiber reuses request buffers: keep a copy.
		c.Locals(userIDKey, strings.Clone(sub))
		return c.Next()
	}
}

// UserID returns the authenticated user's id inside a handler behind Middleware.
func UserID(c fiber.Ctx) string {
	id, _ := c.Locals(userIDKey).(string)
	return id
}
`;
