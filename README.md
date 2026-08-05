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
| Backend API | 3210 | `3d-api` | Sensor, FTP, MongoDB, Socket.IO, OCR integration, and WIM delivery |
| Web client | 3220 | `3d-web` | Next.js application from `web/` |
| LPR | existing configuration | `lpr-service` | License-plate recognition service |

Port 3220 is served directly by the Next.js application in `web/`. The legacy
Nginx static website is retired and must not be started on port 3220.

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

For the installed Windows environment, PM2 should contain `3d-api`, `3d-web`,
and `lpr-service`. Save the verified process list with `npx.cmd pm2 save` so the existing
PM2 Windows startup integration can restore it after reboot.

Docker
# docker-compose down && docker-compose build && docker-compose up
# docker-compose build && docker-compose up
# docker-compose up
# docker-compose down

MongoDB
#  ----- mongodb-tools -----
#  mongorestore --host 127.0.0.1:27017 -u root -p example --authenticationDatabase admin --db center ./dump/center
#  mongodump --host 127.0.0.1:27017 -u root -p example --authenticationDatabase admin --db center

# script
# mongoimport --host 127.0.0.1:27017 -u root -p example --authenticationDatabase admin --db center -c users --file ./dump/center/users.metadata.json
# mongoexport --host 127.0.0.1:27017 -u root -p example --authenticationDatabase admin --db center --collection users --out ./dump/center/users.json


# ----- manual -----
# mongodump --archive=/data/db/backup.gz  --gzip --db center -u root -p example --authenticationDatabase admin
# mongorestore --archive=/data/db/backup.gz --gzip --db center -u root -p example --authenticationDatabase admin

HEROKU
# ---- test ----
# heroku local web 

# ---- deploy ----
# git add .
# git commit -m "reless<version>"
# git push heroku master
# heroku logs 
# heroku open

PM2
# npm install pm2 -g
# npm install pm2-windows-startup -g
# pm2-startup install
# pm2 start pm2.yaml
# pm2 monit
# pm2 save
# reboot
# pm2 ls
