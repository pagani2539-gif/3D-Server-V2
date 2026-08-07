# Secret migration runbook

The API now reads Firebase, SMTP, JWT, and Basic Auth credentials from
environment variables.
No real credential values belong in this file, `.env.example`, or source code.

## Required variables

| Variable | Used by |
| --- | --- |
| `JWT_SECRET` | Login token signing and verification |
| `BASIC_AUTH_USER` | Basic Auth username for account creation/reset endpoints |
| `BASIC_AUTH_PASSWORD` | Basic Auth password for account creation/reset endpoints |
| `SMTP_USER` | Gmail/SMTP authentication |
| `SMTP_PASSWORD` | Gmail App Password or SMTP credential |
| `SMTP_FROM` | Sender address; defaults to `SMTP_USER` |
| `FIREBASE_PROJECT_ID` | FCM endpoint selection |
| `FIREBASE_CLIENT_EMAIL` | Firebase service-account authentication |
| `FIREBASE_PRIVATE_KEY` | Firebase service-account authentication |

`FIREBASE_PRIVATE_KEY` may contain escaped `\\n` sequences; the API converts
them to PEM newlines at runtime.

## Migration order

1. Create a new Firebase service-account key and a new Gmail App Password.
2. Create a long random `JWT_SECRET`.
3. Put the new values in the production environment/secret store. Do not
   paste them into Git, chat, or `pm2.yaml`.
4. Build the API and verify it starts without `[secret-config] Missing` errors.
5. Test login, an authenticated API request, notification topic/device, and
   both contact and password-reset email flows.
6. Revoke the old Firebase key and Gmail credential.
7. Treat existing JWTs as invalid after the JWT secret cutover; users must log
   in again.

JWT is required at startup. SMTP and Firebase values are loaded only when
email or push notification features are called, so unused integrations do not
prevent the Login API from starting. Basic Auth values are required only when
the protected account creation/reset endpoints are used.

During migration, `JWT_KEY` is accepted as a temporary compatibility fallback
when `JWT_SECRET` has not yet been configured. Replace it with `JWT_SECRET`
before the next security rotation.

The application no longer creates a default `admin / 1234` account and no
longer uses `1234` as a default Basic Auth or sensor/third-party password.
Create or reset an administrator through the supported user-management flow,
and provide Basic Auth and external-service credentials through the environment.
