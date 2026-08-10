# Current system direction

The repository is a 3D-only vehicle-processing product.

- Keep Sensor TCP/XML, authenticated PCD HTTP, LPR, OCR, Overview, MongoDB, Socket.IO, Dashboard, Transactions, Reports, users, health, and local station settings.
- Do not restore WIM/Central, Parking, Counter, CMS/catalog, or generic third-party delivery without explicit owner approval.
- Detailed vehicle classification comes from Sensor/CMK and PCD metadata while preserving the local `typeCar` field used by existing 3D screens and reports.
- See `docs/3D_ONLY_ARCHITECTURE.md` for the current flow and raw Sensor data opportunities.
