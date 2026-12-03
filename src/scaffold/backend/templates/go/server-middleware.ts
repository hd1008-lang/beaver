// internal/server/middleware.go — error handler, not-found handler and the JSON body
// middleware. Statuses, codes and fixed messages equal node/middleware.ts plus what
// express.json does before the routes run.
export const serverMiddlewareGoTemplate = (modulePath: string): string => `package server

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"mime"
	"strings"

	"github.com/gofiber/fiber/v3"

	"${modulePath}/internal/httperr"
)

// BodyLimit is the largest accepted request body in bytes (100 KiB). It also bounds a
// body after decompression.
const BodyLimit = 102400

func writeError(c fiber.Ctx, status int, code, message string) error {
	return c.Status(status).JSON(httperr.Envelope{Error: httperr.Detail{Code: code, Message: message}})
}

// errorHandler turns every error into the { "error": { code, message } } envelope.
// Client errors raised by Fiber or fasthttp (malformed request, body too large, ...)
// get a fixed message: their own text can quote request bytes.
func errorHandler(c fiber.Ctx, err error) error {
	var appErr *httperr.AppError
	if errors.As(err, &appErr) {
		return writeError(c, appErr.Status, appErr.Code, appErr.Message)
	}

	var fiberErr *fiber.Error
	if errors.As(err, &fiberErr) && fiberErr.Code >= 400 && fiberErr.Code < 500 {
		switch fiberErr.Code {
		case fiber.StatusBadRequest:
			return writeError(c, fiberErr.Code, "BAD_REQUEST", "Malformed request")
		case fiber.StatusNotFound:
			return writeError(c, fiberErr.Code, "NOT_FOUND", "Not found")
		case fiber.StatusRequestEntityTooLarge:
			return writeError(c, fiberErr.Code, "PAYLOAD_TOO_LARGE", "Request body too large")
		case fiber.StatusUnsupportedMediaType:
			return writeError(c, fiberErr.Code, "UNSUPPORTED_MEDIA_TYPE", "Unsupported media type")
		default:
			return writeError(c, fiberErr.Code, "BAD_REQUEST", "Bad request")
		}
	}

	log.Printf("unhandled error: %v", err)
	return writeError(c, fiber.StatusInternalServerError, "INTERNAL_ERROR", "Internal server error")
}

// notFound is the final handler. Being pathless it also answers a known path with an
// unsupported method with 404, as the Node backend does (Fiber would say 405).
func notFound(c fiber.Ctx) error {
	return httperr.NotFound(fmt.Sprintf("Route %s %s not found", c.Method(), c.OriginalURL()))
}

// jsonBody plays the role of express.json: it runs before auth and the routes. Only
// application/json bodies are looked at; other bodies are dropped so that a handler
// sees "not a JSON object". A JSON body must be valid, be an object or an array (a
// bare string/number/null is rejected), use UTF-8 and a supported content encoding.
// When it passes, the (decompressed) body replaces the request body, so handlers read
// plain JSON with c.Body().
func jsonBody() fiber.Handler {
	return func(c fiber.Ctx) error {
		mediaType, params, err := mime.ParseMediaType(c.Get(fiber.HeaderContentType))
		if err != nil || mediaType != "application/json" {
			c.Request().ResetBody()
			return c.Next()
		}
		if charset, ok := params["charset"]; ok && !strings.EqualFold(charset, "utf-8") {
			return fiber.ErrUnsupportedMediaType
		}

		// Fiber decodes the body itself, but reports a failure by writing a status and
		// returning the error text as the body, so the encoding is checked here first.
		encoding := strings.ToLower(strings.TrimSpace(c.Get(fiber.HeaderContentEncoding)))
		switch encoding {
		case "", "identity", "gzip", "deflate", "br":
		default:
			return fiber.ErrUnsupportedMediaType
		}

		body := c.Body()
		if status := c.Response().StatusCode(); status >= fiber.StatusBadRequest {
			return fiber.NewError(status)
		}

		trimmed := bytes.Trim(body, " \\t\\r\\n")
		switch {
		case len(trimmed) == 0:
			// Like body-parser: an empty JSON body is an empty object.
			body = []byte("{}")
		case (trimmed[0] != '{' && trimmed[0] != '[') || !json.Valid(trimmed):
			return fiber.ErrBadRequest
		}

		if encoding != "" && encoding != "identity" || len(trimmed) == 0 {
			c.Request().SetBody(body)
			c.Request().Header.Del(fiber.HeaderContentEncoding)
		}
		return c.Next()
	}
}
`;
