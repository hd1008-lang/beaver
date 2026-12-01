// internal/config/config_test.go. Go sources of the test templates are wrapped in
// String.raw, so Go escapes such as \r\n and \" appear exactly as written. Nothing
// JWT-related is emitted unless auth is on.
const jwtKey = (hasAuth: boolean): string => (hasAuth ? ', "JWT_SECRET"' : '');

const jwtHelpers = String.raw`
// validSecret is long enough for the JWT_SECRET check.
var validSecret = strings.Repeat("k", 32)
`;

const jwtLoadSetup = String.raw`	if _, own := vars["JWT_SECRET"]; !own {
		t.Setenv("JWT_SECRET", validSecret)
	}
`;

const jwtDotEnvLine = String.raw`	t.Setenv("JWT_SECRET", validSecret)
`;

const jwtDefaultsChecks = String.raw`	if cfg.UsersPath != filepath.Join("data", "users.json") {
		t.Errorf("UsersPath = %q, want data/users.json", cfg.UsersPath)
	}
`;

const jwtTests = String.raw`
func TestJWTSecretMissing(t *testing.T) {
	clearEnv(t)
	_, err := fromEnv()
	if err == nil || !strings.Contains(err.Error(), "JWT_SECRET") {
		t.Fatalf("a missing secret must be rejected, naming JWT_SECRET: %v", err)
	}
}

func TestJWTSecretLength(t *testing.T) {
	cases := []struct {
		name   string
		secret string
		ok     bool
	}{
		{"empty", "", false},
		{"31 characters", strings.Repeat("s", 31), false},
		{"31 multi-byte characters", strings.Repeat("é", 31), false},
		{"32 characters", strings.Repeat("s", 32), true},
		{"long", strings.Repeat("s", 80), true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			cfg, err := load(t, map[string]string{"JWT_SECRET": tc.secret})
			if tc.ok {
				if err != nil || cfg.JWTSecret != tc.secret {
					t.Fatalf("a %d-rune secret must be accepted unchanged: %v", len([]rune(tc.secret)), err)
				}
				return
			}
			if err == nil || !strings.Contains(err.Error(), "JWT_SECRET") {
				t.Fatalf("a short secret must be rejected, naming JWT_SECRET: %v", err)
			}
			if tc.secret != "" && strings.Contains(err.Error(), tc.secret) {
				t.Fatalf("the error must never echo the secret: %v", err)
			}
		})
	}
}

func TestUsersFileLivesNextToTheDataFile(t *testing.T) {
	dir := t.TempDir()
	cfg, err := load(t, map[string]string{"DB_PATH": filepath.Join(dir, "app", "db.json")})
	if err != nil {
		t.Fatal(err)
	}
	if want := filepath.Join(dir, "app", "users.json"); cfg.UsersPath != want {
		t.Fatalf("UsersPath = %q, want %q", cfg.UsersPath, want)
	}
}

func TestDataFileMayNotBeTheUsersFile(t *testing.T) {
	_, err := load(t, map[string]string{"DB_PATH": filepath.Join(t.TempDir(), "users.json")})
	if err == nil || !strings.Contains(err.Error(), "DB_PATH") {
		t.Fatalf("DB_PATH named users.json must be rejected: %v", err)
	}
}
`;

export const configTestGoTemplate = (hasAuth: boolean): string =>
  String.raw`package config

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)
${hasAuth ? jwtHelpers : ''}
// clearEnv unsets every variable the package reads for the duration of the test, so the
// developer's own environment cannot change the result.
func clearEnv(t *testing.T) {
	t.Helper()
	for _, key := range []string{"PORT", "DB_PATH", "CORS_ORIGIN", "STATIC_DIR"${jwtKey(hasAuth)}} {
		t.Setenv(key, "")
		if err := os.Unsetenv(key); err != nil {
			t.Fatal(err)
		}
	}
}

// load applies vars on a clean environment and returns what fromEnv makes of it.
func load(t *testing.T, vars map[string]string) (Config, error) {
	t.Helper()
	clearEnv(t)
${hasAuth ? jwtLoadSetup : ''}	for key, value := range vars {
		t.Setenv(key, value)
	}
	return fromEnv()
}

func TestDefaults(t *testing.T) {
	cfg, err := load(t, nil)
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Port != 8080 {
		t.Errorf("Port = %d, want 8080", cfg.Port)
	}
	if cfg.DBPath != "./data/db.json" {
		t.Errorf("DBPath = %q, want ./data/db.json", cfg.DBPath)
	}
	if cfg.CORSOrigin != "http://localhost:5173" {
		t.Errorf("CORSOrigin = %q, want http://localhost:5173", cfg.CORSOrigin)
	}
	if cfg.StaticDir != "" {
		t.Errorf("StaticDir = %q, want empty (no static files)", cfg.StaticDir)
	}
${hasAuth ? jwtDefaultsChecks : ''}}

func TestPort(t *testing.T) {
	cases := []struct {
		name string
		port string
		want int
		ok   bool
	}{
		{"lowest", "1", 1, true},
		{"typical", "3000", 3000, true},
		{"highest", "65535", 65535, true},
		{"empty", "", 0, false},
		{"zero", "0", 0, false},
		{"negative", "-1", 0, false},
		{"too high", "65536", 0, false},
		{"not a number", "abc", 0, false},
		{"decimal", "80.5", 0, false},
		{"padded", " 80", 0, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			cfg, err := load(t, map[string]string{"PORT": tc.port})
			if tc.ok {
				if err != nil || cfg.Port != tc.want {
					t.Fatalf("PORT=%q: port %d, error %v; want %d", tc.port, cfg.Port, err, tc.want)
				}
				return
			}
			if err == nil || !strings.Contains(err.Error(), "PORT") {
				t.Fatalf("PORT=%q must be rejected, naming PORT: %v", tc.port, err)
			}
		})
	}
}

func TestDBPath(t *testing.T) {
	cfg, err := load(t, map[string]string{"DB_PATH": "./elsewhere/notes.json"})
	if err != nil || cfg.DBPath != "./elsewhere/notes.json" {
		t.Fatalf("a set DB_PATH is used as given: %q, %v", cfg.DBPath, err)
	}
	cfg, err = load(t, map[string]string{"DB_PATH": ""})
	if err != nil || cfg.DBPath != "./data/db.json" {
		t.Fatalf("an empty DB_PATH falls back to the default: %q, %v", cfg.DBPath, err)
	}
}

func TestCORSOrigin(t *testing.T) {
	good := []string{"https://app.example.com", "http://localhost:3000", "http://127.0.0.1:5173"}
	for _, origin := range good {
		cfg, err := load(t, map[string]string{"CORS_ORIGIN": origin})
		if err != nil || cfg.CORSOrigin != origin {
			t.Errorf("CORS_ORIGIN=%q must be accepted unchanged: %q, %v", origin, cfg.CORSOrigin, err)
		}
	}

	// An empty value must not turn into "any origin": it is the default origin.
	cfg, err := load(t, map[string]string{"CORS_ORIGIN": ""})
	if err != nil || cfg.CORSOrigin != "http://localhost:5173" {
		t.Errorf("an empty CORS_ORIGIN falls back to the default: %q, %v", cfg.CORSOrigin, err)
	}

	// These make the CORS middleware panic; the config must report them instead.
	for _, origin := range []string{"localhost:5173", "http://a.example/path", "not a url"} {
		_, err := load(t, map[string]string{"CORS_ORIGIN": origin})
		if err == nil || !strings.Contains(err.Error(), "CORS_ORIGIN") {
			t.Errorf("CORS_ORIGIN=%q must be rejected, naming CORS_ORIGIN: %v", origin, err)
		}
	}
}

func TestStaticDir(t *testing.T) {
	cfg, err := load(t, nil)
	if err != nil || cfg.StaticDir != "" {
		t.Fatalf("StaticDir is empty when STATIC_DIR is unset: %q, %v", cfg.StaticDir, err)
	}

	// A relative path is resolved against the working directory, once, at startup.
	cfg, err = load(t, map[string]string{"STATIC_DIR": "./web/dist"})
	if err != nil {
		t.Fatal(err)
	}
	cwd, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	if want := filepath.Join(cwd, "web", "dist"); cfg.StaticDir != want {
		t.Errorf("StaticDir = %q, want %q", cfg.StaticDir, want)
	}

	abs := filepath.Join(t.TempDir(), "dist")
	cfg, err = load(t, map[string]string{"STATIC_DIR": abs})
	if err != nil || cfg.StaticDir != abs {
		t.Errorf("an absolute STATIC_DIR is kept: %q, %v", cfg.StaticDir, err)
	}
}

func writeDotEnv(t *testing.T, content string) {
	t.Helper()
	if err := os.WriteFile(".env", []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestLoadReadsDotEnv(t *testing.T) {
	clearEnv(t)
	t.Chdir(t.TempDir())
${hasAuth ? jwtDotEnvLine : ''}	writeDotEnv(t, "PORT=4321\nDB_PATH=./custom/db.json\n")

	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Port != 4321 || cfg.DBPath != "./custom/db.json" {
		t.Fatalf("values from .env were not used: port %d, db path %q", cfg.Port, cfg.DBPath)
	}
}

func TestRealEnvironmentBeatsDotEnv(t *testing.T) {
	clearEnv(t)
	t.Chdir(t.TempDir())
${hasAuth ? jwtDotEnvLine : ''}	t.Setenv("PORT", "9999")
	writeDotEnv(t, "PORT=1234\n")

	cfg, err := Load()
	if err != nil || cfg.Port != 9999 {
		t.Fatalf("a variable that is already set must win over .env: port %d, %v", cfg.Port, err)
	}

	// Even a variable set to an empty string wins; it is then an invalid PORT.
	t.Setenv("PORT", "")
	if _, err := Load(); err == nil {
		t.Fatal("PORT set to an empty string must still win over .env and be rejected")
	}
}

func TestLoadWithoutDotEnv(t *testing.T) {
	clearEnv(t)
	t.Chdir(t.TempDir())
${hasAuth ? jwtDotEnvLine : ''}	cfg, err := Load()
	if err != nil || cfg.Port != 8080 {
		t.Fatalf("a missing .env is fine: port %d, %v", cfg.Port, err)
	}
}

func TestMalformedDotEnvNeverQuotesItself(t *testing.T) {
	clearEnv(t)
	t.Chdir(t.TempDir())
${hasAuth ? jwtDotEnvLine : ''}	writeDotEnv(t, "LEAKY_NAME=\"quoted value that is never closed\nPORT=1\n")

	_, err := Load()
	if err == nil {
		t.Fatal("a malformed .env must be an error")
	}
	for _, leak := range []string{"LEAKY_NAME", "quoted value", "never closed"} {
		if strings.Contains(err.Error(), leak) {
			t.Fatalf("the error quotes the file (%q): %v", leak, err)
		}
	}
}
${hasAuth ? jwtTests : ''}`;
