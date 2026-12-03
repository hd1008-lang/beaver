// JWT secret generation commands for the Go backend: no Node needed. Shared by the
// .env.example, README and printed next steps so the three never drift (and by the
// Fullstack root files in Phase 07). The PowerShell snippet uses the cryptographic
// RNG (PowerShell 5.1+) — never Get-Random, which is not a secure source.
export const GO_SECRET_OPENSSL = 'openssl rand -hex 32';

export const GO_SECRET_POWERSHELL =
  "$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') })";
