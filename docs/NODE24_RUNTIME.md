# Node.js 24 Runtime Decision

## Decision

This repository intentionally targets Node.js 24. The supported range is:

```json
{
  "engines": {
    "node": ">=24 <25"
  }
}
```

This constraint is deliberate and must not be reverted to Node.js 10 as a review
cleanup. Node.js 24 is the installation and production target for both the legacy
backend service and the Next.js web application in the current environment.

## Scope

The runtime decision does not authorize unrelated dependency upgrades or broad
refactoring. The repository still contains an old TypeScript compiler and legacy
backend dependencies, including native packages. Changes to those packages must
be reviewed and tested separately.

The external integration contracts remain unchanged:

- Sensor TCP/XML behavior and stored PCD path compatibility
- existing HTTP routes and response shapes
- Socket.IO event names and payloads
- MongoDB transaction behavior
- WIM payload, ordering, completeness, and delivery-guard rules

## Installation checks

Before installing or building, confirm the active runtime:

```powershell
node --version
npm.cmd --version
```

`node --version` must report `v24.x`.

Build the backend API and web application independently:

```powershell
# Install from the committed lockfiles when dependency installation is approved
npm.cmd --prefix api ci
npm.cmd --prefix web ci

# Backend API
npm.cmd --prefix api run build

# Next.js web application
npm.cmd --prefix web run build
```

Do not install or update dependencies merely to suppress warnings. Record and
investigate native-module or legacy-API failures before changing package versions.

## Runtime layout

The installed service layout is:

```text
3d-api      Node/Express backend API  port 3210
3d-web      Next.js web application   port 3220
OCR/LPR     External service          http://localhost:5000/plateDetect
```

The legacy Nginx static frontend on port 3220 is retired. External users should
reach the Next.js application from `web/` directly on port 3220. The backend
continues to operate as an API and integration service on port 3210.

The current `pm2.yaml` starts `3d-api` and `3d-web`. OCR/LPR is an external
service and is not started by that file. On a Windows host configured for PM2
startup, persist the verified PM2 list with:

```powershell
pm2 save
```

## Required validation

For changes affected by the runtime migration, record at minimum:

- the exact Node.js 24 patch version
- backend TypeScript build result
- Next.js production build result
- backend startup and database connection result
- client HTTP response on port 3220
- relevant Sensor TCP/XML, PCD HTTP, Socket.IO, OCR, MongoDB, and WIM contract checks

Passing compilation alone is not sufficient evidence for processing or WIM
compatibility.
