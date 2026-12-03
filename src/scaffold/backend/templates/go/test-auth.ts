// internal/auth/auth_test.go (JWT only). Go escapes are kept as written (String.raw).
export const authTestGoTemplate = (): string => String.raw`package auth

import (
	"crypto/hmac"
	"crypto/pbkdf2"
	"crypto/sha256"
	"encoding/base64"
	"strconv"
	"strings"
	"testing"
	"time"
)

var (
	testSecret = []byte(strings.Repeat("t", 40))
	now        = time.Unix(1_800_000_000, 0)
)

// forge builds a token from raw header and claims JSON, signed over exactly the text it
// carries. mutate may change the encoded parts before signing.
func forge(header, claims string, mutate func(h, c string) (string, string)) string {
	h := base64.RawURLEncoding.EncodeToString([]byte(header))
	c := base64.RawURLEncoding.EncodeToString([]byte(claims))
	if mutate != nil {
		h, c = mutate(h, c)
	}
	signingInput := h + "." + c
	return signingInput + "." + base64.RawURLEncoding.EncodeToString(mac(signingInput, testSecret))
}

const goodHeader = "{\"alg\":\"HS256\",\"typ\":\"JWT\"}"

func validClaims(offset time.Duration) string {
	return "{\"sub\":\"user-1\",\"exp\":" + strconv.FormatInt(now.Add(offset).Unix(), 10) + "}"
}

func mustSign(t *testing.T, sub string, at time.Time) string {
	t.Helper()
	token, err := SignToken(sub, testSecret, at)
	if err != nil {
		t.Fatal(err)
	}
	return token
}

func TestSignedTokenVerifies(t *testing.T) {
	token := mustSign(t, "user-1", now)
	if len(strings.Split(token, ".")) != 3 {
		t.Fatalf("a token has three parts: %q", token)
	}
	sub, err := VerifyToken(token, testSecret, now)
	if err != nil || sub != "user-1" {
		t.Fatalf("got %q, %v", sub, err)
	}
}

func TestTokenLifetime(t *testing.T) {
	token := mustSign(t, "user-1", now)
	if _, err := VerifyToken(token, testSecret, now.Add(TokenLifetime-time.Second)); err != nil {
		t.Errorf("valid until the last second: %v", err)
	}
	if _, err := VerifyToken(token, testSecret, now.Add(TokenLifetime)); err == nil {
		t.Error("a token must be invalid at its expiry time")
	}
	if _, err := VerifyToken(token, testSecret, now.Add(48*time.Hour)); err == nil {
		t.Error("an expired token must be rejected")
	}
}

func TestWrongSecretIsRejected(t *testing.T) {
	token := mustSign(t, "user-1", now)
	if _, err := VerifyToken(token, []byte(strings.Repeat("o", 40)), now); err == nil {
		t.Fatal("a token signed with another secret must be rejected")
	}
}

func TestTamperedTokenIsRejected(t *testing.T) {
	token := mustSign(t, "user-1", now)
	parts := strings.Split(token, ".")

	otherClaims := forge("{\"alg\":\"HS256\",\"typ\":\"JWS\"}", "{\"sub\":\"admin\",\"exp\":9999999999}", nil)
	otherParts := strings.Split(otherClaims, ".")

	cases := map[string]string{
		"claims replaced, old signature": parts[0] + "." + otherParts[1] + "." + parts[2],
		"header replaced, old signature": otherParts[0] + "." + parts[1] + "." + parts[2],
		"signature truncated":            token[:len(token)-2],
		"signature extended":             token + "A",
		"signature flipped":              parts[0] + "." + parts[1] + "." + flipFirst(parts[2]),
		"payload flipped":                parts[0] + "." + flipFirst(parts[1]) + "." + parts[2],
	}
	for name, tampered := range cases {
		if _, err := VerifyToken(tampered, testSecret, now); err == nil {
			t.Errorf("%s: a tampered token was accepted", name)
		}
	}
}

func flipFirst(s string) string {
	if s[0] == 'A' {
		return "B" + s[1:]
	}
	return "A" + s[1:]
}

func TestAlgorithmMustBeHS256(t *testing.T) {
	claims := validClaims(time.Hour)
	headers := map[string]string{
		"none":            "{\"alg\":\"none\",\"typ\":\"JWT\"}",
		"None":            "{\"alg\":\"None\"}",
		"lower-case":      "{\"alg\":\"hs256\"}",
		"HS512":           "{\"alg\":\"HS512\"}",
		"empty":           "{\"alg\":\"\"}",
		"missing":         "{\"typ\":\"JWT\"}",
		"null":            "{\"alg\":null}",
		"number":          "{\"alg\":256}",
		"not an object":   "[\"HS256\"]",
		"not JSON at all": "HS256",
	}
	for name, header := range headers {
		// Signed with the real secret, so only the header can make it invalid.
		if _, err := VerifyToken(forge(header, claims, nil), testSecret, now); err == nil {
			t.Errorf("alg %s: accepted", name)
		}
	}
	if _, err := VerifyToken(forge(goodHeader, claims, nil), testSecret, now); err != nil {
		t.Fatalf("control token rejected: %v", err)
	}

	// The classic unsigned token: alg none and an empty signature.
	unsigned := base64.RawURLEncoding.EncodeToString([]byte("{\"alg\":\"none\"}")) + "." +
		base64.RawURLEncoding.EncodeToString([]byte(claims)) + "."
	if _, err := VerifyToken(unsigned, testSecret, now); err == nil {
		t.Fatal("an unsigned alg=none token was accepted")
	}
}

func TestExpiryIsRequiredAndEnforced(t *testing.T) {
	cases := map[string]string{
		"expired":           validClaims(-time.Second),
		"expires right now": validClaims(0),
		"missing exp":       "{\"sub\":\"user-1\"}",
		"null exp":          "{\"sub\":\"user-1\",\"exp\":null}",
		"string exp":        "{\"sub\":\"user-1\",\"exp\":\"9999999999\"}",
		"boolean exp":       "{\"sub\":\"user-1\",\"exp\":true}",
		"zero exp":          "{\"sub\":\"user-1\",\"exp\":0}",
	}
	for name, claims := range cases {
		if _, err := VerifyToken(forge(goodHeader, claims, nil), testSecret, now); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
	if sub, err := VerifyToken(forge(goodHeader, validClaims(time.Second), nil), testSecret, now); err != nil || sub != "user-1" {
		t.Fatalf("control token: %q, %v", sub, err)
	}
}

func TestSubjectIsRequired(t *testing.T) {
	exp := ",\"exp\":" + strconv.FormatInt(now.Add(time.Hour).Unix(), 10) + "}"
	cases := map[string]string{
		"missing":  "{\"x\":1" + exp,
		"empty":    "{\"sub\":\"\"" + exp,
		"null":     "{\"sub\":null" + exp,
		"number":   "{\"sub\":7" + exp,
		"object":   "{\"sub\":{}" + exp,
		"array":    "[]",
		"null doc": "null",
	}
	for name, claims := range cases {
		if _, err := VerifyToken(forge(goodHeader, claims, nil), testSecret, now); err == nil {
			t.Errorf("sub %s: accepted", name)
		}
	}
}

func TestMalformedTokensAreRejected(t *testing.T) {
	token := mustSign(t, "user-1", now)
	parts := strings.Split(token, ".")
	tokens := map[string]string{
		"empty":             "",
		"one part":          "abc",
		"two parts":         parts[0] + "." + parts[1],
		"four parts":        token + ".x",
		"empty header":      "." + parts[1] + "." + parts[2],
		"empty payload":     parts[0] + ".." + parts[2],
		"empty signature":   parts[0] + "." + parts[1] + ".",
		"padded signature":  token + "=",
		"standard alphabet": strings.NewReplacer("-", "+", "_", "/").Replace(token) + "+",
		"spaces":            " " + token,
	}
	for name, bad := range tokens {
		if _, err := VerifyToken(bad, testSecret, now); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
}

// The base64 decoder skips CR and LF, so a token with one inserted would otherwise still
// decode to the same bytes.
func TestLineBreaksInsideATokenAreRejected(t *testing.T) {
	token := mustSign(t, "user-1", now)
	parts := strings.Split(token, ".")
	for _, breaker := range []string{"\r", "\n", "\r\n"} {
		inSignature := parts[0] + "." + parts[1] + "." + parts[2][:10] + breaker + parts[2][10:]
		if _, err := VerifyToken(inSignature, testSecret, now); err == nil {
			t.Errorf("%q inside the signature: accepted", breaker)
		}
		// Signed over the text that contains the line break, so the signature is valid.
		inPayload := forge(goodHeader, validClaims(time.Hour), func(h, c string) (string, string) {
			return h, c[:8] + breaker + c[8:]
		})
		if _, err := VerifyToken(inPayload, testSecret, now); err == nil {
			t.Errorf("%q inside the payload: accepted", breaker)
		}
	}
}

// A base64 string whose last character carries bits that are not part of the data decodes
// to the same bytes in lenient mode. The verifier must refuse such a signature.
func TestNonCanonicalSignatureEncodingIsRejected(t *testing.T) {
	const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
	token := mustSign(t, "user-1", now)
	last := token[len(token)-1]
	index := strings.IndexByte(alphabet, last)
	for variant := index &^ 3; variant < index&^3+4; variant++ {
		if variant == index {
			continue
		}
		forged := token[:len(token)-1] + string(alphabet[variant])
		if _, err := VerifyToken(forged, testSecret, now); err == nil {
			t.Errorf("signature ending in %q (same bytes as %q) was accepted", alphabet[variant], last)
		}
	}
}

func TestSignatureIsHMACSHA256(t *testing.T) {
	token := mustSign(t, "user-1", now)
	parts := strings.Split(token, ".")
	h := hmac.New(sha256.New, testSecret)
	h.Write([]byte(parts[0] + "." + parts[1]))
	if want := base64.RawURLEncoding.EncodeToString(h.Sum(nil)); parts[2] != want {
		t.Fatalf("signature = %s, want %s", parts[2], want)
	}
}

func TestPasswordHashAndVerify(t *testing.T) {
	hash, err := HashPassword("correct horse")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(hash, "pbkdf2-sha256$600000$") || len(strings.Split(hash, "$")) != 4 {
		t.Fatalf("unexpected hash format: %s", hash)
	}
	if strings.Contains(hash, "correct horse") {
		t.Fatal("the hash contains the password")
	}
	if !VerifyPassword("correct horse", hash) {
		t.Error("the right password was rejected")
	}
	for _, wrong := range []string{"", "correct horse ", "Correct horse", "wrong"} {
		if VerifyPassword(wrong, hash) {
			t.Errorf("password %q was accepted", wrong)
		}
	}

	other, err := HashPassword("correct horse")
	if err != nil {
		t.Fatal(err)
	}
	if other == hash {
		t.Error("two hashes of one password are equal: the salt is not random")
	}
	if !VerifyPassword("correct horse", other) {
		t.Error("the second hash does not verify")
	}
}

func TestPasswordParametersComeFromTheStoredHash(t *testing.T) {
	salt := []byte("0123456789abcdef")
	key, err := pbkdf2.Key(sha256.New, "secret", salt, 1000, 32)
	if err != nil {
		t.Fatal(err)
	}
	enc := base64.RawStdEncoding.EncodeToString
	stored := "pbkdf2-sha256$1000$" + enc(salt) + "$" + enc(key)
	if !VerifyPassword("secret", stored) {
		t.Error("a hash made with other parameters must still verify")
	}
	if VerifyPassword("Secret", stored) {
		t.Error("a wrong password was accepted")
	}
}

func TestMalformedStoredHashesNeverMatch(t *testing.T) {
	stored := []string{
		"",
		"x",
		"plaintext",
		"pbkdf2-sha256$600000$AAAA",
		"pbkdf2-sha256$600000$AAAA$BBBB$CCCC",
		"scrypt$600000$AAAA$BBBB",
		"pbkdf2-sha256$abc$AAAA$BBBB",
		"pbkdf2-sha256$0$AAAA$BBBB",
		"pbkdf2-sha256$-5$AAAA$BBBB",
		"pbkdf2-sha256$10000001$AAAA$BBBB",
		"pbkdf2-sha256$99999999999999999999$AAAA$BBBB",
		"pbkdf2-sha256$1000$!!!$BBBB",
		"pbkdf2-sha256$1000$AAAA$!!!",
		"pbkdf2-sha256$1000$AAAA$",
	}
	for _, hash := range stored {
		if VerifyPassword("", hash) || VerifyPassword("anything", hash) {
			t.Errorf("%q matched a password", hash)
		}
	}
}
`;
