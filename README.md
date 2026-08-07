# web-node-service

## Supported runtime

Node.js 24 is the intentionally selected production runtime for this repository.
The supported range is declared in the root `package.json` as `>=24 <25`; it is
not an accidental development-only requirement. The TypeScript and backend
dependency stack remains legacy and must not be upgraded incidentally.

See [`docs/NODE24_RUNTIME.md`](docs/NODE24_RUNTIME.md) for the runtime decision,
installation checks, and deployment notes.

คู่มือติดตั้งภาษาไทยแบบละเอียดอยู่ที่
[`docs/INSTALLATION_TH.md`](docs/INSTALLATION_TH.md)

## Current services

| Service | Port | Process | Purpose |
| --- | ---: | --- | --- |
| Backend API | 3210 | `3d-api` | Sensor, PCD HTTP/local fallback, MongoDB, Socket.IO, OCR integration, and WIM delivery |
| Web client | 3220 | `3d-web` | Next.js application from `web/` |
| MongoDB | 27017 | external service | Default database is `3d` |
| OCR/LPR | `localhost:5000/plateDetect` | external service | Not started by the current `pm2.yaml` |

Port 3220 is served directly by the Next.js application in `web/`. The legacy
Nginx static website is retired and must not be started on port 3220.

The active PCD path retrieves files from the Sensor over HTTP using each lane's
`pcdServer`. The API does not open an FTP listener. If a local PCD file already
exists at the stored path, the backend validates it before attempting HTTP backfill.

## Build and run

```powershell
node --version
npm.cmd --prefix api ci
npm.cmd --prefix web ci
npm.cmd --prefix api run build
npm.cmd --prefix web run build
```

The expected Node version is `v24.x`. Dependency installation or updates still
require explicit approval because native and legacy packages are present.

For local execution:

```powershell
# Backend API
npm.cmd --prefix api start

# Web application
npm.cmd --prefix web run dev
```

For the installed Windows environment, the current `pm2.yaml` contains `3d-api`
and `3d-web`. OCR/LPR is an external service and must be checked separately at
`localhost:5000/plateDetect`. Save the verified PM2 process list with
`pm2 save` so the configured Windows startup integration can restore it after reboot.

Docker (not the current Production deployment path)
# The current Dockerfile still uses node:10 and docker-compose.yml contains a legacy service.
# Do not use this path for the Node.js 24 API/Web deployment until it is separately updated and tested.
# docker-compose down && docker-compose build && docker-compose up
# docker-compose build && docker-compose up
# docker-compose up
# docker-compose down

MongoDB
# The application connection currently supports host/port/database environment values.
# It does not add MongoDB username/password to the connection URI.
#  ----- mongodb-tools (adjust database and authentication to the actual host) -----
#  mongorestore --host 127.0.0.1 --port 27017 --db 3d ./dump/3d
#  mongodump --host 127.0.0.1 --port 27017 --db 3d --out ./dump

# ----- manual -----
# mongodump --archive=./dump/3d.archive --gzip --db 3d
# mongorestore --archive=./dump/3d.archive --gzip --db 3d

PM2
# npm.cmd install --global pm2
# pm2 start pm2.yaml --env production
# pm2 status
# pm2 logs 3d-api
# pm2 save
# reboot and verify pm2 status
