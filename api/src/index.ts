// <===================== Express =====================>

import express from "express";
import cors from "cors";
import { RuntimePaths } from "./config/runtime-paths";
import { HttpSecurity } from "./config/http-security";

const app = express();
app.disable('x-powered-by');
app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (req.path.indexOf('/auth/') === 0) res.setHeader('Cache-Control', 'no-store');
    next();
});
app.use(cors({ origin: HttpSecurity.corsOrigin }));
app.use(express.json({ limit: '1mb' }));

import { UserRouter } from './router/user.router';
import { AuthenticationRouter } from './router/authentication.router';
import { Report3DRouter } from "./router/report3d.route";
import { APIRouter } from "./router/api.route";
import { Sensor3DRouter } from "./router/sensor3d.route";
import { SettingDeviceRouter } from "./router/setting-device.router";
import { OverviewSnapshotRouter } from "./router/overview-snapshot.router";
import { SystemHealthRouter } from './router/system-health.route';
import { StationConfigRouter } from './router/station-config.router';
import { ReportFileRouter } from './router/report-file.router';
import { OperationsRouter } from './router/operations.route';

app.use('/auth', AuthenticationRouter);
app.use('/user', UserRouter);
app.use('/sensor-3d', Sensor3DRouter);
app.use('/report-3d', Report3DRouter);
app.use('/api', APIRouter);
app.use('/setting-device', SettingDeviceRouter);
app.use('/overview-snapshot', OverviewSnapshotRouter);
app.use('/system', SystemHealthRouter);
app.use('/station-config', StationConfigRouter);
app.use('/file', ReportFileRouter);
app.use('/operations', OperationsRouter);
app.use('/public', express.static(RuntimePaths.publicRoot, {
    setHeaders: (res) => {
        res.setHeader('Cache-Control', 'private, max-age=3600');
        res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
        res.setHeader('X-Content-Type-Options', 'nosniff');
    },
}))

app.get('/', (_req, res) => {
    return res.status(200).json({ message: 'Hello wold' })
});


app.use((req: express.Request, _res: express.Response, next: express.NextFunction) => {
    const error: any = new Error('Not Found');
    error.status = 404;
    console.warn('[http-404]', JSON.stringify({
        timestamp: new Date().toISOString(),
        method: req.method,
        url: req.originalUrl || req.url,
        userAgent: req.get('user-agent') || '',
        referer: req.get('referer') || '',
    }));
    next(error);
});

app.use((error: any, req: express.Request, res: express.Response) => {
    const status = error.status || 500;
    if (status >= 500) {
        console.error('[http-500]', req.method, req.originalUrl || req.url, error);
    }

    res.status(status);
    res.json({
        error: {
            message: error.message
        }
    });
});

export const App = app;

// <===================== Express =====================>
