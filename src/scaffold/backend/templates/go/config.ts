// internal/config/config.go — counterpart of node/config.ts. The JWT secret (Phase 05,
// JWT slice) is a cart-driven addition here and in main.go/server.go; with auth off nothing
// about it may appear in the output.
export const configGoTemplate = (hasAuth: boolean): string => `// Package config loads the runtime configuration from the environment, after reading
// a .env file in the working directory if there is one. Variables that are already set
// win over the file.
package config

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strconv"
${hasAuth ? '\t"unicode/utf8"\n' : ''}
	"github.com/gofiber/fiber/v3/middleware/cors"
	"github.com/joho/godotenv"
)

const (
	defaultPort       = 8080
	defaultDBPath     = "./data/db.json"
	defaultCORSOrigin = "http://localhost:5173"
)

// Config is the validated configuration.
type Config struct {
	Port       int
	DBPath     string
	CORSOrigin string
	// StaticDir is set only inside the Docker fullstack image (the web build to serve);
	// it is empty (and no static files are served) otherwise. Always absolute when set.
	StaticDir string${hasAuth
  ? `
	// UsersPath is the users file: users.json next to DB_PATH, a store of its own.
	UsersPath string
	// JWTSecret signs and verifies tokens. It is never printed or logged.
	JWTSecret string`
  : ''}
}

// Load reads .env (if present) and the environment. A bad value is an error whose
// message is safe to print: it never quotes the contents of .env.
func Load() (Config, error) {
	if err := godotenv.Load(); err != nil && !errors.Is(err, fs.ErrNotExist) {
		// Never print err: a parse error can quote the offending line of the file.
		return Config{}, errors.New("could not read .env (check that it contains valid KEY=value lines)")
	}
	return fromEnv()
}

func fromEnv() (Config, error) {
	port, err := parsePort()
	if err != nil {
		return Config{}, err
	}

	corsOrigin := envOr("CORS_ORIGIN", defaultCORSOrigin)
	if err := checkOrigin(corsOrigin); err != nil {
		return Config{}, err
	}

	cfg := Config{
		Port:       port,
		DBPath:     envOr("DB_PATH", defaultDBPath),
		CORSOrigin: corsOrigin,
	}

	if dir := os.Getenv("STATIC_DIR"); dir != "" {
		abs, err := filepath.Abs(dir)
		if err != nil {
			return Config{}, fmt.Errorf("STATIC_DIR %q cannot be resolved to an absolute path", dir)
		}
		cfg.StaticDir = abs
	}
${hasAuth
  ? `
	secret, err := requireSecret()
	if err != nil {
		return Config{}, err
	}
	cfg.JWTSecret = secret

	cfg.UsersPath = filepath.Join(filepath.Dir(cfg.DBPath), usersFileName)
	if filepath.Clean(cfg.UsersPath) == filepath.Clean(cfg.DBPath) {
		return Config{}, fmt.Errorf("DB_PATH must not be named %s: that file holds the users", usersFileName)
	}
`
  : ''}
	return cfg, nil
}

${hasAuth
  ? `const (
	usersFileName   = "users.json"
	minSecretLength = 32
)

// requireSecret rejects a missing, empty or short JWT_SECRET. The message never echoes
// the value.
func requireSecret() (string, error) {
	secret := os.Getenv("JWT_SECRET")
	if utf8.RuneCountInString(secret) < minSecretLength {
		return "", fmt.Errorf("JWT_SECRET must be set to a random string of at least %d characters (see .env.example)", minSecretLength)
	}
	return secret, nil
}

`
  : ''}// envOr returns the variable, or def when it is unset or empty.
func envOr(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

func parsePort() (int, error) {
	raw, set := os.LookupEnv("PORT")
	if !set {
		return defaultPort, nil
	}
	port, err := strconv.Atoi(raw)
	if err != nil || port < 1 || port > 65535 {
		return 0, fmt.Errorf("PORT must be an integer between 1 and 65535 (got %q)", raw)
	}
	return port, nil
}

// checkOrigin rejects an origin the CORS middleware cannot use. The middleware panics
// on one it cannot parse, so the check builds it once under recover and reports a
// fixed message instead of the panic text.
func checkOrigin(origin string) (err error) {
	defer func() {
		if recover() != nil {
			err = fmt.Errorf("CORS_ORIGIN %q is not a valid origin (expected something like %s)", origin, defaultCORSOrigin)
		}
	}()
	cors.New(cors.Config{AllowOrigins: []string{origin}})
	return nil
}
`;
