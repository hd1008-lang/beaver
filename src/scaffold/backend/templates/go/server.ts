// internal/server/server.go — NewApp builds the Fiber app: middleware order, routes,
// optional static files + SPA fallback, final not-found. Counterpart of node/app.ts.
// hasAuth adds the guard on the notes group, the auth routes and Authorization in the
// CORS allow list; with auth off nothing about it is emitted.
const corsAllowHeaders = (hasAuth: boolean): string =>
  hasAuth ? 'fiber.HeaderContentType, fiber.HeaderAuthorization' : 'fiber.HeaderContentType';

export const serverGoTemplate = (modulePath: string, hasAuth: boolean): string => `// Package server wires the HTTP application together.
package server

import (
	"net/url"
	"path/filepath"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/cors"
	"github.com/gofiber/fiber/v3/middleware/logger"
	recovermw "github.com/gofiber/fiber/v3/middleware/recover"
	"github.com/gofiber/fiber/v3/middleware/static"

${hasAuth ? `	"${modulePath}/internal/auth"\n` : ''}	"${modulePath}/internal/note"
${hasAuth ? `	"${modulePath}/internal/user"\n` : ''})

// Deps is everything NewApp needs; cmd/server builds it.
type Deps struct {
	Notes      note.Repository${hasAuth
  ? `
	Users      user.Repository
	JWTSecret  []byte`
  : ''}
	CORSOrigin string
	// StaticDir is set only when this server is embedded in a Fullstack build and serves
	// the web app's static build. It must be an absolute path. Empty for a standalone API.
	StaticDir string
}

type healthResponse struct {
	Status string  \`json:"status"\`
	Uptime float64 \`json:"uptime"\`
}

// NewApp builds the Fiber application. It does not bind a port, so tests can drive it
// with app.Test.
func NewApp(deps Deps) *fiber.App {
	app := fiber.New(fiber.Config{
		ErrorHandler: errorHandler,
		BodyLimit:    BodyLimit,
	})

	app.Use(recovermw.New())
	app.Use(logger.New(logger.Config{Format: "\${method} \${url} \${status} \${latency}\\n"}))
	app.Use(cors.New(cors.Config{
		AllowOrigins: []string{deps.CORSOrigin},
		AllowMethods: []string{
			fiber.MethodGet, fiber.MethodHead, fiber.MethodPut,
			fiber.MethodPatch, fiber.MethodPost, fiber.MethodDelete,
		},
		AllowHeaders: []string{${corsAllowHeaders(hasAuth)}},
	}))
	app.Use(jsonBody())

	started := time.Now()
	app.Get("/health", func(c fiber.Ctx) error {
		return c.JSON(healthResponse{Status: "ok", Uptime: time.Since(started).Seconds()})
	})

${hasAuth
  ? `	auth.NewHandler(deps.Users, deps.JWTSecret).Register(app.Group("/api/auth"))
	notes := app.Group("/api/notes", auth.Middleware(deps.JWTSecret))
	note.NewHandler(deps.Notes).Register(notes)`
  : `	note.NewHandler(deps.Notes).Register(app.Group("/api/notes"))`}

	if deps.StaticDir != "" {
		app.Use(static.New(deps.StaticDir, static.Config{Next: hasDotSegment}))
		app.Use(spaFallback(filepath.Join(deps.StaticDir, "index.html")))
	}

	app.Use(notFound)
	return app
}

// hasDotSegment reports whether any path segment starts with a dot. Like express.static's
// default, dotfiles are never served (the request falls through to the SPA fallback).
func hasDotSegment(c fiber.Ctx) bool {
	path := c.Path()
	if unescaped, err := url.PathUnescape(path); err == nil {
		path = unescaped
	}
	for _, segment := range strings.Split(path, "/") {
		if strings.HasPrefix(segment, ".") {
			return true
		}
	}
	return false
}

// spaFallback serves index.html for GET requests that nothing else answered, except
// anything under /api or /health (those stay real 404s).
func spaFallback(indexPath string) fiber.Handler {
	return func(c fiber.Ctx) error {
		url := c.OriginalURL()
		if c.Method() != fiber.MethodGet || strings.HasPrefix(url, "/api") || strings.HasPrefix(url, "/health") {
			return c.Next()
		}
		return c.SendFile(indexPath)
	}
}
`;
