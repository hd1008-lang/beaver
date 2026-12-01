// internal/auth/password.go — PBKDF2-SHA256 from crypto/pbkdf2 (Go 1.24+), the standard
// library counterpart of Node's scrypt hashing. The parameters are stored with the hash
// so they can be raised later without invalidating existing users. Emitted only when auth
// is on.
export const authPasswordGoTemplate = (): string => `package auth

import (
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"fmt"
	"strconv"
	"strings"
)

const (
	hashScheme       = "pbkdf2-sha256"
	pbkdf2Iterations = 600000 // OWASP's current PBKDF2-HMAC-SHA256 recommendation
	saltLength       = 16
	keyLength        = 32
	// maxIterations bounds the cost read back from a stored hash.
	maxIterations = 10_000_000
)

var b64Std = base64.RawStdEncoding

// HashPassword returns "pbkdf2-sha256$<iterations>$<salt>$<key>". It is slow on purpose;
// call it outside any lock.
func HashPassword(password string) (string, error) {
	salt := make([]byte, saltLength)
	if _, err := rand.Read(salt); err != nil {
		return "", err
	}
	key, err := pbkdf2.Key(sha256.New, password, salt, pbkdf2Iterations, keyLength)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%s$%d$%s$%s", hashScheme, pbkdf2Iterations, b64Std.EncodeToString(salt), b64Std.EncodeToString(key)), nil
}

// VerifyPassword checks password against a stored hash with a constant-time
// comparison. A malformed stored value is simply a mismatch.
func VerifyPassword(password, stored string) bool {
	parts := strings.Split(stored, "$")
	if len(parts) != 4 || parts[0] != hashScheme {
		return false
	}
	iterations, err := strconv.Atoi(parts[1])
	if err != nil || iterations < 1 || iterations > maxIterations {
		return false
	}
	salt, err := b64Std.DecodeString(parts[2])
	if err != nil {
		return false
	}
	want, err := b64Std.DecodeString(parts[3])
	if err != nil || len(want) == 0 {
		return false
	}
	got, err := pbkdf2.Key(sha256.New, password, salt, iterations, len(want))
	if err != nil {
		return false
	}
	return subtle.ConstantTimeCompare(got, want) == 1
}
`;
