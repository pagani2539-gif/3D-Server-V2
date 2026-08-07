# Legacy PCD/FTP Installation Checklist

> This checklist is retained for rollback/reference only. The active PCD path
> now pulls files from the Sensor over HTTP and validates the embedded
> `trs_id` before processing. FileZilla is no longer part of the active API
> startup path.

This service uses FileZilla Server as the production FTP endpoint. The API
does not open a second FTP listener on port 21.

## Required FileZilla configuration

For the Sensor user, configure one mount point:

| Setting | Value |
| --- | --- |
| Virtual path | `/` |
| Native path | `C:\3D-Server-V2\public\sensor\pcd` |
| Access mode | `Read + Write` |
| Subdirectories | Apply permissions |
| Directory structure | Writable |

The native path must match the API runtime path. If the service is installed
outside `C:\3D-Server-V2`, set `PUBLIC_ROOT` or `SERVICE_ROOT` consistently
for the API and update the FileZilla native path to the resolved
`public\\sensor\\pcd` directory.

## Preflight checks

Run from the repository root:

```powershell
.\api\scripts\pcd-installation-check.ps1
```

The API also logs `[deployment-preflight]` during startup. It checks that the
local PCD root exists and is writable and that an FTP service is reachable on
the configured host/port. It cannot verify FileZilla's per-user mount mapping,
so the upload test below is still required.

## End-to-end acceptance test

1. Confirm the FileZilla service is running.
2. Confirm the Sensor username/password matches the FileZilla user.
3. Send one test vehicle through the Sensor.
4. Confirm a `.pcd` file appears under:

`public\sensor\pcd\YYYY\MM\DD\Lane1\Laser\`

5. Confirm the API log contains `pcd_file_wait` with `ready:true`.
6. Open the transaction in the web UI and confirm Point Cloud is displayed.

If a test fails, search the API log for `pcd_file_missing`. The event includes
the expected PCD root and the FileZilla remediation to check.

## Release gate

Do not mark a new machine ready until the end-to-end test passes. A successful
API health response alone does not prove that FileZilla can write to the
mounted directory.
