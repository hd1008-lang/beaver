// Pasted from a real `go mod tidy` run (Go 1.27.4, GOTOOLCHAIN=local) on a scaffolded fixture:
// direct requires are fiber v3.7.0 and godotenv v1.5.1, the rest is what tidy added. Never
// hand-edit; regenerate by scaffolding a fixture and tidying it. The directive must never
// exceed the Docker build image's Go version (golang:1.27-bookworm).
export const goModTemplate = (modulePath: string): string => `module ${modulePath}

go 1.26.0

require (
	github.com/gofiber/fiber/v3 v3.7.0
	github.com/joho/godotenv v1.5.1
)

require (
	github.com/gofiber/schema v1.9.3 // indirect
	github.com/gofiber/utils/v2 v2.6.4 // indirect
	github.com/google/uuid v1.6.0 // indirect
	github.com/klauspost/compress v1.20.3 // indirect
	github.com/mattn/go-colorable v0.1.16 // indirect
	github.com/mattn/go-isatty v0.0.24 // indirect
	github.com/molecule-man/go-brrr v1.3.1 // indirect
	github.com/philhofer/fwd v1.2.1 // indirect
	github.com/tinylib/msgp v1.6.5 // indirect
	github.com/valyala/bytebufferpool v1.0.0 // indirect
	github.com/valyala/fasthttp v1.78.0 // indirect
	golang.org/x/crypto v0.58.0 // indirect
	golang.org/x/net v0.62.0 // indirect
	golang.org/x/sys v0.49.0 // indirect
	golang.org/x/text v0.43.0 // indirect
)
`;
