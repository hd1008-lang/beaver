// internal/auth/token.go — HS256 JWT on crypto/hmac. Counterpart of node/auth/jwt.ts, but
// stricter: alg must be exactly HS256, base64url is strict and unpadded, exp is required
// and enforced, sub must be a non-empty string. Emitted only when auth is on.
export const authTokenGoTemplate = (): string => `// Package auth implements bearer-token authentication with the standard library only:
// HS256 tokens, PBKDF2 password hashes, the guard middleware and the register/login
// handlers.
package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strings"
	"time"
)

// TokenLifetime is how long an issued token stays valid.
const TokenLifetime = time.Hour

// ErrInvalidToken is returned for every token problem; the cause is deliberately not
// distinguished, so a client learns nothing about which check failed.
var ErrInvalidToken = errors.New("invalid or expired token")

// b64 is unpadded base64url. Strict also rejects non-zero trailing bits.
var b64 = base64.RawURLEncoding.Strict()

type tokenHeader struct {
	Alg string \`json:"alg"\`
	Typ string \`json:"typ"\`
}

type tokenClaims struct {
	Sub string \`json:"sub"\`
	Iat int64  \`json:"iat"\`
	Exp int64  \`json:"exp"\`
}

func mac(signingInput string, secret []byte) []byte {
	h := hmac.New(sha256.New, secret)
	h.Write([]byte(signingInput))
	return h.Sum(nil)
}

// SignToken issues a token for userID that expires TokenLifetime after now.
func SignToken(userID string, secret []byte, now time.Time) (string, error) {
	header, err := json.Marshal(tokenHeader{Alg: "HS256", Typ: "JWT"})
	if err != nil {
		return "", err
	}
	claims, err := json.Marshal(tokenClaims{Sub: userID, Iat: now.Unix(), Exp: now.Add(TokenLifetime).Unix()})
	if err != nil {
		return "", err
	}
	signingInput := b64.EncodeToString(header) + "." + b64.EncodeToString(claims)
	return signingInput + "." + b64.EncodeToString(mac(signingInput, secret)), nil
}

// VerifyToken checks a token and returns its subject. It accepts only three non-empty
// strict base64url parts, a valid signature (constant-time comparison), a header whose
// alg is exactly HS256, a non-empty string sub and a numeric exp that is still in the
// future at now. Anything else is ErrInvalidToken.
func VerifyToken(token string, secret []byte, now time.Time) (string, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return "", ErrInvalidToken
	}
	for _, part := range parts {
		// The base64 decoder skips CR and LF; a token must not contain them.
		if part == "" || strings.ContainsAny(part, "\\r\\n") {
			return "", ErrInvalidToken
		}
	}
	signature, err := b64.DecodeString(parts[2])
	if err != nil || !hmac.Equal(signature, mac(parts[0]+"."+parts[1], secret)) {
		return "", ErrInvalidToken
	}

	// The signature is valid, so the token was issued with this secret; still check it.
	rawHeader, err := b64.DecodeString(parts[0])
	if err != nil {
		return "", ErrInvalidToken
	}
	var header map[string]json.RawMessage
	if json.Unmarshal(rawHeader, &header) != nil || !isString(header["alg"], "HS256") {
		return "", ErrInvalidToken
	}

	rawClaims, err := b64.DecodeString(parts[1])
	if err != nil {
		return "", ErrInvalidToken
	}
	var claims map[string]json.RawMessage
	if json.Unmarshal(rawClaims, &claims) != nil {
		return "", ErrInvalidToken
	}
	var sub *string
	var exp *float64
	if json.Unmarshal(claims["sub"], &sub) != nil || sub == nil || *sub == "" {
		return "", ErrInvalidToken
	}
	if json.Unmarshal(claims["exp"], &exp) != nil || exp == nil || float64(now.Unix()) >= *exp {
		return "", ErrInvalidToken
	}
	return *sub, nil
}

// isString reports whether raw is the JSON string want. A missing key (nil) is false.
func isString(raw json.RawMessage, want string) bool {
	var s string
	return raw != nil && json.Unmarshal(raw, &s) == nil && s == want
}
`;
