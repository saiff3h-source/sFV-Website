# SF V security backups

The API now contains an owner-only manual backup endpoint (`POST /api/security-backup`) and an automatic incident hook when login rate limits are exceeded.

## Required Cloudflare configuration

The feature intentionally fails closed until all required resources are configured.

1. Create a **private R2 bucket** named `sfv-security-backups` (do not enable public access).
2. In the Cloudflare Pages project's Functions bindings, bind that bucket as `BACKUPS`.
3. Add these encrypted/runtime secrets or variables to the Pages project:
   - `BACKUP_ENCRYPTION_KEY`: base64 encoding of exactly 32 random bytes. Generate it offline with a cryptographically secure random generator; store it only as a Cloudflare secret and in a separate password manager for recovery.
   - `RESEND_API_KEY`: Resend API key stored as a secret.
   - `ALERT_FROM`: sender address on a domain verified in Resend.
4. Set the destination address in code to the project owner's approved mailbox. Current destination: `saiff3h@gmail.com`.
5. Deploy, then sign in as the owner and send an authenticated same-origin POST request to `/api/security-backup` with `Content-Type: application/json` and body `{}`.

## Safety properties and limitations

- Backup contents are encrypted with AES-256-GCM before being written to the private R2 bucket.
- Session tokens and login-rate-limit records are deliberately excluded.
- The backup endpoint is owner-only; it never deletes or overwrites the live database.
- Email contains an incident notice and backup identifier, never the database contents.
- Automatic backup currently triggers on the login rate-limit lockout signal. This is a heuristic, not proof of compromise; no system can reliably detect every intrusion from application code alone.
- A backup is rejected rather than silently truncated if it exceeds the configured row/size safety limits.
- Keep the encryption key separately and securely. Without it, encrypted backups cannot be restored.
- R2 object retention/versioning, scheduled routine backups, and a tested restore procedure must be configured separately before treating this as a complete disaster-recovery plan.
