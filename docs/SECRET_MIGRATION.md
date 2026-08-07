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

1. Create a long random `JWT_SECRET`.
2. Put the new values in the production environment/secret store or the
   untracked repository-root `.env` used by the API process. Do not paste them
   into Git, chat, or `pm2.yaml`.
3. Build the API and verify it starts without `[secret-config] Missing` errors.
4. Test login and an authenticated API request.
5. Treat existing JWTs as invalid after the JWT secret cutover; users must log
   in again.

JWT is required at startup in production. Local development uses a safe
development-only fallback when `JWT_SECRET` is not provided. Basic Auth values
are required only when the protected account creation endpoint is used.

During migration, `JWT_KEY` is accepted as a temporary compatibility fallback
when `JWT_SECRET` has not yet been configured. Replace it with `JWT_SECRET`
before the next security rotation.

Production never creates a default `admin / 1234` account and never uses
`1234` as a default Basic Auth or sensor/third-party password. For local
development only, set `NODE_ENV=development` and `DEV_SEED_ADMIN=true` to
create `admin / 1234` when that username does not already exist. The seed does
not overwrite an existing user. Create production administrators and change
their passwords through the supported user-management flow, and provide Basic
Auth credentials through the environment.
