// cmd/server/main.go — the only place that constructs repositories. Bind first
// (net.Listen), log "listening" only after a successful bind, then serve on that listener.
// Swapping in MySQL later means changing this file, not any handler.
export const mainGoTemplate = (modulePath: string, hasAuth: boolean): string => `// Command server is the API entry point.
package main

import (
	"context"
	"fmt"
	"log"
	"net"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gofiber/fiber/v3"

	"${modulePath}/internal/config"
	"${modulePath}/internal/jsonrepo"
	"${modulePath}/internal/server"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		fmt.Fprintf(os.Stderr, "Configuration error: %v\\n", err)
		os.Exit(1)
	}

	// Bind before anything else so a port that is taken fails fast and honestly.
	ln, err := net.Listen("tcp", fmt.Sprintf(":%d", cfg.Port))
	if err != nil {
		fmt.Fprintf(os.Stderr, "Failed to start server on port %d: %v\\n", cfg.Port, err)
		os.Exit(1)
	}

	app := server.NewApp(server.Deps{
		Notes:      jsonrepo.NewNoteRepository(cfg.DBPath),${hasAuth
  ? `
		Users:      jsonrepo.NewUserRepository(cfg.UsersPath),
		JWTSecret:  []byte(cfg.JWTSecret),`
  : ''}
		CORSOrigin: cfg.CORSOrigin,
		StaticDir:  cfg.StaticDir,
	})

	// SIGINT/SIGTERM cancel ctx, which makes Listener shut the server down gracefully.
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	log.Printf("Server listening on port %d", cfg.Port)
	err = app.Listener(ln, fiber.ListenConfig{
		DisableStartupMessage: true,
		GracefulContext:       ctx,
		ShutdownTimeout:       10 * time.Second,
	})
	if err != nil {
		fmt.Fprintf(os.Stderr, "Server error: %v\\n", err)
		os.Exit(1)
	}
	log.Println("Server stopped")
}
`;
