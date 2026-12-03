// internal/note/handler.go — routes, statuses, codes and messages equal to node/routes.ts.
// The caller passes the router to register on (a Group), which is where a guard such as
// authentication is attached.
export const noteHandlerGoTemplate = (modulePath: string): string => `package note

import (
	"errors"
	"fmt"
	"net/url"
	"strings"
	"unicode/utf8"

	"github.com/gofiber/fiber/v3"

	"${modulePath}/internal/httperr"
)

// Handler serves the notes routes.
type Handler struct {
	repo Repository
}

// NewHandler returns a Handler backed by repo.
func NewHandler(repo Repository) *Handler {
	return &Handler{repo: repo}
}

// Register mounts the routes on r (paths are relative to wherever r is mounted).
func (h *Handler) Register(r fiber.Router) {
	r.Get("/", h.list)
	r.Get("/:id", h.get)
	r.Post("/", h.create)
	r.Put("/:id", h.update)
	r.Delete("/:id", h.remove)
}

// paramID decodes the :id path parameter exactly once. Fiber leaves most percent
// escapes encoded and passes a malformed one through, so a bad escape is a 400 here,
// as in the Node backend. The string is cloned: Fiber reuses its request buffers.
func paramID(c fiber.Ctx) (string, error) {
	id, err := url.PathUnescape(c.Params("id"))
	if err != nil || !utf8.ValidString(id) {
		return "", httperr.BadRequest("Malformed request")
	}
	return strings.Clone(id), nil
}

func notFound(id string) error {
	return httperr.NotFound(fmt.Sprintf("Note %s not found", id))
}

func (h *Handler) list(c fiber.Ctx) error {
	notes, err := h.repo.List(c.Context())
	if err != nil {
		return err
	}
	if notes == nil {
		notes = []Note{}
	}
	return c.JSON(notes)
}

func (h *Handler) get(c fiber.Ctx) error {
	id, err := paramID(c)
	if err != nil {
		return err
	}
	n, err := h.repo.Get(c.Context(), id)
	if errors.Is(err, ErrNotFound) {
		return notFound(id)
	}
	if err != nil {
		return err
	}
	return c.JSON(n)
}

func (h *Handler) create(c fiber.Ctx) error {
	in, err := ParseCreate(c.Body())
	if err != nil {
		return err
	}
	n, err := h.repo.Create(c.Context(), in)
	if err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(n)
}

func (h *Handler) update(c fiber.Ctx) error {
	id, err := paramID(c)
	if err != nil {
		return err
	}
	in, err := ParseUpdate(c.Body())
	if err != nil {
		return err
	}
	n, err := h.repo.Update(c.Context(), id, in)
	if errors.Is(err, ErrNotFound) {
		return notFound(id)
	}
	if err != nil {
		return err
	}
	return c.JSON(n)
}

func (h *Handler) remove(c fiber.Ctx) error {
	id, err := paramID(c)
	if err != nil {
		return err
	}
	err = h.repo.Delete(c.Context(), id)
	if errors.Is(err, ErrNotFound) {
		return notFound(id)
	}
	if err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}
`;
