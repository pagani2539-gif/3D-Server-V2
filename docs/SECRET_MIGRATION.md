# Secret migration runbook

The API now reads JWT and Basic Auth credentials from environment variables.
No real credential values belong in this file, `.env.example`, or source code.

## Required variables

| Variable | Used by |
| --- | --- |
| `JWT_SECRET` | Login token signing and verification |
| `BASIC_AUTH_USER` | Basic Auth username for account creation/reset endpoints |
| `BASIC_AUTH_PASSWORD` | Basic Auth password for account creation |

## Migration order

1. Optionally create a long random `JWT_SECRET`; when blank, the application
   creates a persistent random value under the ignored `.runtime/secrets/` path.
2. Put any explicitly managed values in the production environment/secret store or the
   untracked repository-root `.env` used by the API process. Do not paste them
   into Git, chat, or `pm2.yaml`.
3. Build the API and verify it starts without `[secret-config] Missing` errors.
4. Test login and an authenticated API request.
5. Treat existing JWTs as invalid after the JWT secret cutover; users must log
   in again.

Production JWT material is generated automatically when not explicitly managed.
Local development uses a development-only fallback. Basic Auth values are
required only when the protected account creation endpoint is used.

During migration, `JWT_KEY` is accepted as a temporary compatibility fallback
when `JWT_SECRET` has not yet been configured. Replace it with `JWT_SECRET`
before the next security rotation.

On an empty production database, the application creates `admin` with a random
password stored in `.runtime/bootstrap/initial-admin.txt`. Change it after the
first login and delete the credential file. Existing users are never modified.

For local development only, `DEV_SEED_ADMIN=true` requires an explicit
`DEV_ADMIN_PASSWORD` containing at least eight characters. Development seed and
Basic Auth credentials never have a hardcoded password fallback.
