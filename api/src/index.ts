// <===================== Express =====================>

import express from "express";
import cors from "cors";
import { RuntimePaths } from "./config/runtime-paths";

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

import { database, PATH_DB } from "./config/database";

database
    .then(() => {
        // console.log('conected ',success.STATES);
        console.log('conected MongoDB');
        return DevAdminSeedService.run();
    })
    .catch((error) => {
        console.log('Fail conect MongoDB')
        console.log('PATH_DB', PATH_DB)
        console.log('error', error)
    });

import { UserRouter } from './router/user.router';
import { SlideRouter } from './router/slide.router';
import { CategoryRouter } from './router/category.router';
import { AuthenticationRouter } from './router/authentication.router';
import { ProductRouter } from './router/product.router';
import { UploadFileRouter } from './router/upload-file.router';
import { ContentRouter } from "./router/content.route";
import { ContactRouter } from "./router/contact.route";
import { AddressRouter } from "./router/address.route";
import { SettingRouter } from "./router/setting.router";
import { SensorRouter } from "./router/sensor.route";
import { ReportRouter } from "./router/report.route";
import { Report3DRouter } from "./router/report3d.route";
import { APIRouter } from "./router/api.route";
import { ParkingRouter } from "./router/parking.route";
import { ProviceRouter } from "./router/provice.router";
import { CounterRouter } from "./router/counter.route";
import { Sensor3DRouter } from "./router/sensor3d.route";
import { SettingDeviceRouter } from "./router/setting-device.router";
import { SettingThirdPartyRouter } from "./router/setting-third-party.router";
import { OverviewSnapshotRouter } from "./router/overview-snapshot.router";
import { SystemHealthRouter } from './router/system-health.route';
import { DevAdminSeedService } from './service/dev-admin-seed.service';

app.use('/auth', AuthenticationRouter);
app.use('/user', UserRouter);
app.use('/slide', SlideRouter);
app.use('/category', CategoryRouter);
app.use('/product', ProductRouter);
app.use('/content', ContentRouter);
app.use('/file', UploadFileRouter);
app.use('/contact', ContactRouter);
app.use('/address', AddressRouter);
app.use('/setting', SettingRouter);
app.use('/sensor', SensorRouter);
app.use('/sensor-3d', Sensor3DRouter);
app.use('/report', ReportRouter);
app.use('/report-3d', Report3DRouter);
app.use('/api', APIRouter);
app.use('/parking', ParkingRouter);
app.use('/provice', ProviceRouter);
app.use('/counter', CounterRouter);
app.use('/setting-device', SettingDeviceRouter);
app.use('/setting-third-party', SettingThirdPartyRouter);
app.use('/overview-snapshot', OverviewSnapshotRouter);
app.use('/system', SystemHealthRouter);
app.use('/public', express.static(RuntimePaths.publicRoot))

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
