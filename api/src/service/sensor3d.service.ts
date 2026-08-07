import mongoose from "mongoose";
import { HttpService } from "../common/http-service";
import { Transaction3DModel, Sensor3D, Transaction3D } from "../model/transaction-3d.model";
import { LPRModel } from "../model/lpr.model";
import { PCDModel } from "../model/pcd.model";
import moment from "moment";
// import fs from 'fs'
import fs from 'fs-extra'
import Jimp from "jimp";
import path from "path";
import { Sensor3DConfig } from "../model/sensor3d-config.model";
import { ocrServer } from "../config/sensor-3d";
import { DateTimeService } from "../common/datetime-service";
import { createCanvas } from "canvas";
import readline from "readline";
import { ParkingStatsService } from "./parking-stats.service";
import { StatusService } from "./status.service";
import { SettingThirdPartyService } from "./setting-third-party.service";
import { CameraSnapshotService } from "./camera-snapshot.service";
import { OverviewTransactionLinkModel } from "../model/overview-transaction-link.model";
import { resolveVehicleClassMetadata } from "../constant/vehicle-class-map";
import { parsePCDHeader, PCDHeaderMetadata } from "../common/pcd-header";
import { RuntimePaths } from "../config/runtime-paths";
import { PCDHttpService } from "./pcd-http.service";

const log3DStage = (id: string, lane: string, stage: string, stageStartedAt: number, processStartedAt: number, details: any = {}) => {
    const now = Date.now();
    console.log('[3d-processing]', JSON.stringify({
        timestamp: new Date(now).toISOString(),
        id: id,
        lane: lane,
        stage: stage,
        durationMs: now - stageStartedAt,
        totalMs: now - processStartedAt,
        ...details,
    }));
}

const PCD_BACKFILL_RETRY_MS = 2000;
const PCD_BACKFILL_MAX_WAIT_MS = 180000;
const LPR_WAIT_POLL_MS = 100;
const LPR_WAIT_TIMEOUT_MS = 5000;
const LPR_CONTEXT_RETENTION_MS = 30000;

interface PendingPCDJob {
    transactionId: any,
    id: string,
    lane: string,
    pcdServer: string,
    queuedAt: number,
    nextRetryAt: number,
}

const pendingPCDJobs = new Map<string, PendingPCDJob>();
const pendingLPRJobs = new Map<string, Promise<any>>();

// Function S3D-02
const addLPR = async (config: Sensor3DConfig, doc: Sensor3D) => {

    // load file 
    // const image = await Jimp.read(config.cameraServer)
    // let img = await HttpService.get(config.cameraServer, {}, {});

    // set value
    let id = doc.transit_begin[0].$.id
    let date = moment(doc.transit_begin[0].$.time_iso)
    let fileName = `${date.format('YYYY_MM_DD_T_HH_mm_ss')}-${id}.jpg`
    let path = `${RuntimePaths.storedPublicPath('lpr', 'images', date.format('YYYY/MM/DD'))}/`
    let fullpath = path + fileName
    // let x = new Date(doc.transit_begin[0].$.time_iso_ms)
    let stamp = DateTimeService.stringISOtoDate(doc.transit_begin[0].$.time_iso_ms)
    let lane = doc.transit_begin[0].$.lane
    const overviewAtMs = stamp.getTime();
    const overviewPromise = config.overviewEnabled && config.overviewCameraServer
        ? CameraSnapshotService.captureOverview(config.overviewCameraServer, lane, `${id}`, doc.transit_begin[0].$.time_iso, config.overviewSnapshotDelayMs || 0, Number.isFinite(overviewAtMs) ? overviewAtMs : undefined)
        : Promise.resolve(undefined);

    // load file and write file
    fs.mkdirSync(RuntimePaths.resolveStoredPath(path), { recursive: true });
    await HttpService.downloadImage(config.cameraServer, RuntimePaths.resolveStoredPath(fullpath));
    // console.log(`downloadImage`,img);

    // save data LPR
    const lprModel = new LPRModel({
        _id: new mongoose.Types.ObjectId(),
        id: `${id}`,
        filename: fileName,
        path: path,
        fullpath: fullpath,
        stamp: stamp,
        lane: lane,
    });
    console.log('already add lprModel id :', id);
    // console.log('lprModel fullpath :', fullpath);

    const savedLpr: any = await lprModel.save();
    if (config.overviewEnabled && config.overviewCameraServer) {
        const overviewFullpath = await overviewPromise;
        if (overviewFullpath) {
            savedLpr.overviewFullpath = overviewFullpath;
            await savedLpr.save();
        }
    }
    return savedLpr;
}

const lprJobKey = (config: Sensor3DConfig, id: string, lane: string | number) =>
    `${config.sensorServer}|${String(lane)}|${String(id)}`;

const startLPR = (config: Sensor3DConfig, doc: Sensor3D) => {
    const begin = doc.transit_begin[0].$;
    const key = lprJobKey(config, begin.id, begin.lane);
    const job = addLPR(config, doc);
    pendingLPRJobs.set(key, job);
    job.finally(() => {
        setTimeout(() => {
            if (pendingLPRJobs.get(key) === job) pendingLPRJobs.delete(key);
        }, LPR_CONTEXT_RETENTION_MS);
    }).catch(() => undefined);
    return job;
};

const waitForLPR = async (config: Sensor3DConfig, id: string, lane: string | number) => {
    const key = lprJobKey(config, id, lane);
    const deadline = Date.now() + LPR_WAIT_TIMEOUT_MS;
    while (Date.now() <= deadline) {
        const job = pendingLPRJobs.get(key);
        if (job) {
            try {
                return await job;
            } catch (error) {
                console.log('[3d-processing]', JSON.stringify({
                    timestamp: new Date().toISOString(),
                    id: id,
                    lane: lane,
                    stage: 'lpr_wait_failed',
                    error: error instanceof Error ? error.message : String(error),
                }));
                return undefined;
            }
        }

        try {
            const persisted = await LPRModel.findOne({ id: String(id), lane: String(lane) })
                .sort({ stamp: -1, _id: -1 })
                .lean();
            if (persisted) return persisted;
        } catch (error) {
            console.log('[3d-processing]', JSON.stringify({
                timestamp: new Date().toISOString(),
                id: id,
                lane: lane,
                stage: 'lpr_lookup_failed',
                error: error instanceof Error ? error.message : String(error),
            }));
        }
        await new Promise<void>(resolve => setTimeout(resolve, Math.min(LPR_WAIT_POLL_MS, Math.max(1, deadline - Date.now()))));
    }

    console.log('[3d-processing]', JSON.stringify({
        timestamp: new Date().toISOString(),
        id: id,
        lane: lane,
        stage: 'lpr_wait_timeout',
        timeoutMs: LPR_WAIT_TIMEOUT_MS,
    }));
    return undefined;
};

const normalizeDirection = (value: any): string => {
    if (value === undefined || value === null) return '';
    return String(value).trim().toUpperCase();
};

const resolveDirectionMetadata = (sourceDirection: any, pcdDirection: any, expectedDirection: any) => {
    const source = normalizeDirection(sourceDirection);
    const pcd = normalizeDirection(pcdDirection);
    const expected = normalizeDirection(expectedDirection);
    const wrongWayCandidate = Boolean(expected && source && source !== expected);
    return {
        sourceDirection: source,
        pcdDirection: pcd,
        expectedDirection: expected,
        wrongWayCandidate,
        directionStatus: wrongWayCandidate
            ? 'wrong-way-candidate'
            : (source && pcd && source !== pcd)
                ? 'source-mismatch'
                : expected && source === expected
                    ? 'expected'
                    : expected && !source
                        ? 'unknown'
                        : 'unconfigured',
    };
};
const addPathPCD = async (doc: Sensor3D) => {
    const id = doc.transit_begin[0].$.id
    const lane = doc.transit_begin[0].$.lane
    const time_iso = doc.transit_begin[0].$.time_iso
    const pcd_name = `transit_${moment(time_iso, 'YYYY-MM-DDTHH:mm:ss').format('YYYYMMDD-HHmmss')}_id${doc.transit_begin[0].$.id}.pcd`
    const pcd_path = `${RuntimePaths.storedPublicPath(
        'sensor',
        'pcd',
        moment(time_iso, 'YYYY-MM-DDTHH:mm:ss').format('YYYY/MM/DD'),
        `Lane${lane}`,
        'Laser'
    )}/`
    const pcd_full_path = pcd_path + pcd_name
    // save data PCD
    const pcdModel = new PCDModel({
        _id: new mongoose.Types.ObjectId(),
        id: id,
        filename: pcd_name,
        path: pcd_path,
        fullpath: pcd_full_path,
        stamp: time_iso,
        lane: lane,
    });
    await pcdModel.save();

}

const schedulePCDBackfill = (job: PendingPCDJob) => {
    const key = String(job.transactionId);
    if (pendingPCDJobs.has(key)) return;

    pendingPCDJobs.set(key, job);
    setTimeout(() => processPCDBackfill(key), PCD_BACKFILL_RETRY_MS);
};

const processPCDBackfill = async (key: string) => {
    const job = pendingPCDJobs.get(key);
    if (!job) return;

    const elapsedMs = Date.now() - job.queuedAt;
    if (elapsedMs >= PCD_BACKFILL_MAX_WAIT_MS) {
        pendingPCDJobs.delete(key);
        console.log('[3d-processing]', JSON.stringify({
            timestamp: new Date().toISOString(),
            id: job.id,
            lane: job.lane,
            stage: 'pcd_backfill_expired',
            elapsedMs,
            maxWaitMs: PCD_BACKFILL_MAX_WAIT_MS,
        }));
        return;
    }

    try {
        const transaction: any = await Transaction3DModel.findById(job.transactionId).lean();
        const pcd: any = await PCDModel.findOne({ id: job.id, lane: job.lane })
            .sort({ stamp: -1 })
            .limit(1)
            .lean();
        const pcdFilePath = pcd && pcd.fullpath
            ? RuntimePaths.resolveStoredPath(pcd.fullpath)
            : '';
        let exists = Boolean(pcdFilePath) && await fs.pathExists(pcdFilePath);
        let pcdHeader: PCDHeaderMetadata = {};

        if (exists) {
            pcdHeader = await readPCDHeader(pcdFilePath);
            if (pcdHeader.transitId !== job.id) {
                exists = false;
                console.log('[3d-processing]', JSON.stringify({
                    timestamp: new Date().toISOString(),
                    id: job.id,
                    lane: job.lane,
                    stage: 'pcd_local_identity_mismatch',
                    returnedTransitId: pcdHeader.transitId,
                    path: pcd.fullpath,
                }));
            }
        }

        if (!exists && pcdFilePath && job.pcdServer) {
            const result = await PCDHttpService.fetchExactPCD(job.pcdServer, job.id);
            console.log('[3d-processing]', JSON.stringify({
                timestamp: new Date().toISOString(),
                id: job.id,
                lane: job.lane,
                stage: 'pcd_http_fetch',
                state: result.state,
                httpStatus: result.httpStatus,
                durationMs: result.durationMs,
                responseFilename: result.responseFilename,
                returnedTransitId: result.header.transitId,
                contentLength: result.body ? result.body.length : 0,
                error: result.error,
            }));
            if (result.state === 'exact-match' && result.body) {
                // The FTP path is normally created by the upload flow, but a
                // backfill can run before that path exists (for example after
                // a date/lane rollover). Ensure the destination exists before
                // writing the temporary file.
                await fs.ensureDir(path.dirname(pcdFilePath));
                const temporaryPath = `${pcdFilePath}.part-${process.pid}`;
                await fs.writeFile(temporaryPath, result.body);
                await fs.move(temporaryPath, pcdFilePath, { overwrite: true });
                exists = true;
            }
        }

        const stats = exists ? await fs.stat(pcdFilePath) : undefined;

        if (!transaction || transaction.pathPCDImage || !pcd || !stats || !stats.isFile() || stats.size <= 0) {
            if (!transaction || transaction.pathPCDImage) {
                pendingPCDJobs.delete(key);
                return;
            }
            setTimeout(() => processPCDBackfill(key), PCD_BACKFILL_RETRY_MS);
            return;
        }

        pcdHeader = await readPCDHeader(pcdFilePath);
        if (pcdHeader.transitId !== job.id) {
            console.log('[3d-processing]', JSON.stringify({
                timestamp: new Date().toISOString(),
                id: job.id,
                lane: job.lane,
                stage: 'pcd_identity_rejected',
                returnedTransitId: pcdHeader.transitId,
            }));
            setTimeout(() => processPCDBackfill(key), PCD_BACKFILL_RETRY_MS);
            return;
        }
        const dataPCD = await readPCD(pcdFilePath);
        const imagePCD = await mkChart(dataPCD);
        const time = moment(transaction.stamp || new Date());
        const fileNamePCD = `${time.format('YYYY_MM_DD_T_HH_mm_ss')}-${job.id}.jpeg`;
        const imagePath = `${RuntimePaths.storedPublicPath('sensor', 'img', time.format('YYYY/MM/DD'))}/${fileNamePCD}`;
        const imageFilePath = RuntimePaths.resolveStoredPath(imagePath);

        await fs.ensureDir(path.dirname(imageFilePath));
        await fs.writeFile(imageFilePath, imagePCD);

        if (pcd._id && (pcdHeader.classId || pcdHeader.classCmk || pcdHeader.className || pcdHeader.direction)) {
            await PCDModel.updateOne({ _id: pcd._id }, {
                $set: {
                    pcdClassId: pcdHeader.classId,
                    pcdClassCmk: pcdHeader.classCmk,
                    pcdClassName: pcdHeader.className,
                    pcdDirection: pcdHeader.direction,
                },
            }).exec();
        }

        const updated = await Transaction3DModel.updateOne(
            {
                _id: job.transactionId,
                $or: [
                    { pathPCDImage: { $exists: false } },
                    { pathPCDImage: '' },
                    { pathPCDImage: null },
                ],
            },
            {
                $set: {
                    pathPCD: pcd.fullpath,
                    pathPCDImage: imagePath,
                    pcdClassCmk: pcdHeader.classCmk,
                    pcdClassName: pcdHeader.className,
                    pcdDirection: pcdHeader.direction,
                },
            }
        ).exec();
        const changed = Number((updated as any).modifiedCount || (updated as any).nModified || 0) > 0;

        pendingPCDJobs.delete(key);
        console.log('[3d-processing]', JSON.stringify({
            timestamp: new Date().toISOString(),
            id: job.id,
            lane: job.lane,
            stage: 'pcd_backfill_completed',
            elapsedMs,
            points: dataPCD.length,
            updated: changed,
        }));

        if (changed) {
            const refreshed = await Transaction3DModel.findById(job.transactionId).lean();
            if (refreshed) await saveDatatoMainServer(refreshed);
        }
    } catch (error) {
        console.log('[3d-processing]', JSON.stringify({
            timestamp: new Date().toISOString(),
            id: job.id,
            lane: job.lane,
            stage: 'pcd_backfill_retry',
            elapsedMs,
            error: error instanceof Error ? error.message : String(error),
        }));
        setTimeout(() => processPCDBackfill(key), PCD_BACKFILL_RETRY_MS);
    }
};

const process3D = async (config: Sensor3DConfig, doc: Sensor3D, queuedAt: number = Date.now()) => {
    const time_iso = moment(doc.transit_end[0].$.time_iso)
    const id = doc.transit_end[0].$.id
    const lane = doc.transit_end[0].$.lane
    const processStartedAt = Date.now();
    log3DStage(id, lane, 'started', processStartedAt, processStartedAt, {
        waitMs: processStartedAt - queuedAt,
    });

    let stageStartedAt = Date.now();
    let pcd = await PCDModel.findOne({ id: id, lane: lane, }).sort({ stamp: -1 }).limit(1).lean()
    log3DStage(id, lane, 'pcd_lookup', stageStartedAt, processStartedAt, {
        found: !!pcd,
    });

    const pcdFilePath = pcd && pcd.fullpath
        ? RuntimePaths.resolveStoredPath(pcd.fullpath)
        : '';
    stageStartedAt = Date.now();
    let exists = Boolean(pcdFilePath) && await fs.pathExists(pcdFilePath);
    log3DStage(id, lane, 'pcd_file_check', stageStartedAt, processStartedAt, {
        exists: exists,
        path: pcd && pcd.fullpath,
        mode: 'non_blocking',
    });
    let fullpathImagePCD = ''
    let fullPathPCD = ''
    let pcdHeader: PCDHeaderMetadata = {}
    if (exists) {
        stageStartedAt = Date.now();
        pcdHeader = await readPCDHeader(pcdFilePath);
        if (pcdHeader.transitId !== id) {
            exists = false;
            pcdHeader = {};
            log3DStage(id, lane, 'pcd_identity_rejected', stageStartedAt, processStartedAt, {
                returnedTransitId: pcdHeader.transitId,
                path: pcd && pcd.fullpath,
            });
        }
    }
    if (exists) {
        stageStartedAt = Date.now();
        if (pcd._id && (pcdHeader.classId || pcdHeader.classCmk || pcdHeader.className || pcdHeader.direction)) {
            await PCDModel.updateOne({ _id: pcd._id }, {
                $set: {
                    pcdClassId: pcdHeader.classId,
                    pcdClassCmk: pcdHeader.classCmk,
                    pcdClassName: pcdHeader.className,
                    pcdDirection: pcdHeader.direction,
                },
            }).exec();
        }
        let dataPCD = await readPCD(pcdFilePath);
        log3DStage(id, lane, 'pcd_read', stageStartedAt, processStartedAt, {
            points: dataPCD.length,
        });
        fullPathPCD = pcd.fullpath
        stageStartedAt = Date.now();
        let imagePCD = await mkChart(dataPCD)
        log3DStage(id, lane, 'chart_render', stageStartedAt, processStartedAt, {
            imageBytes: imagePCD.length,
        });
        // set value
        let fileNamePCD = `${time_iso.format('YYYY_MM_DD_T_HH_mm_ss')}-${id}.jpeg`
        const pathPCD = `${RuntimePaths.storedPublicPath('sensor', 'img', time_iso.format('YYYY/MM/DD'))}/`
        fullpathImagePCD = pathPCD + fileNamePCD
        fs.mkdirSync(RuntimePaths.resolveStoredPath(pathPCD), { recursive: true });
        fs.writeFile(RuntimePaths.resolveStoredPath(fullpathImagePCD), imagePCD, 'binary', function (err) {
            (err)
                ? console.log('File not save.')
                : console.log('File saved.')
        });
    } else {
        log3DStage(id, lane, 'pcd_file_pending', processStartedAt, processStartedAt, {
            path: pcd && pcd.fullpath,
            pcdRoot: RuntimePaths.publicPath('sensor', 'pcd'),
            retryMode: 'background',
            maxRetryMs: PCD_BACKFILL_MAX_WAIT_MS,
        });
    }

    stageStartedAt = Date.now();
    let ParkingStats: any = await ParkingStatsService.getFirst();
    log3DStage(id, lane, 'parking_lookup', stageStartedAt, processStartedAt);
    const transitEnd = doc.transit_end[0].$;
    const detailedClass = resolveVehicleClassMetadata({
        xmlClassification: transitEnd.classification,
        xmlClassName: transitEnd.class_name,
        pcdClassCmk: pcdHeader.classCmk,
        pcdClassName: pcdHeader.className,
    });
    const direction = resolveDirectionMetadata(transitEnd.direction, pcdHeader.direction, config.expected_direction);
    const model3D: Transaction3D = {
        id_vehicle: doc.transit_end[0].$.id,
        pathPCD: fullPathPCD,
        pathPCDImage: fullpathImagePCD,
        overviewExpected: Boolean(config.overviewEnabled && config.overviewCameraServer),
        typeCar: doc.transit_end[0].$.class_id,
        sourceClassification: transitEnd.classification,
        sourceClassName: transitEnd.class_name,
        pcdClassCmk: pcdHeader.classCmk,
        pcdClassName: pcdHeader.className,
        detailedClassCode: detailedClass.detailedClassCode,
        detailedClassName: detailedClass.detailedClassName,
        detailedClassNameTh: detailedClass.detailedClassNameTh,
        detailedClassGroup: detailedClass.detailedClassGroup,
        sourceDirection: direction.sourceDirection,
        pcdDirection: direction.pcdDirection,
        expectedDirection: direction.expectedDirection,
        directionStatus: direction.directionStatus,
        wrongWayCandidate: direction.wrongWayCandidate,
        station: ParkingStats.name,
        stationId: ParkingStats.code,
        stationIp: ParkingStats.ip,
        lane: doc.transit_end[0].$.lane,
        speed: +doc.transit_end[0].$.speed,
        width: +doc.transit_end[0].$.width,
        long: +doc.transit_end[0].$.length,
        hight: +doc.transit_end[0].$.height,
        stamp: DateTimeService.stringISOtoDate(doc.transit_end[0].$.time_iso_ms),
    };
    // trickPacking
    stageStartedAt = Date.now();
    await StatusService.trickPacking(doc.transit_end[0].$.class_id, doc.transit_end[0].$.id, 'in')
    log3DStage(id, lane, 'counter', stageStartedAt, processStartedAt);
    // OCR
    stageStartedAt = Date.now();
    const lprData = await waitForLPR(config, id, lane);
    log3DStage(id, lane, 'lpr_ready', stageStartedAt, processStartedAt, {
        found: Boolean(lprData),
    });
    stageStartedAt = Date.now();
    let transaction3D = await compareImage(model3D, lprData)
    log3DStage(id, lane, 'ocr', stageStartedAt, processStartedAt);
    // console.log('ocr:', transaction3D)
    // Save transaction3D
    stageStartedAt = Date.now();
    let transaction = await savePassingStation(transaction3D)
    log3DStage(id, lane, 'mongo_save', stageStartedAt, processStartedAt);
    log3DStage(id, lane, 'completed', processStartedAt, processStartedAt, {
        transactionId: transaction && transaction._id,
    });
    if (!exists && transaction && transaction._id) {
        schedulePCDBackfill({
            transactionId: transaction._id,
            id,
            lane,
            pcdServer: config.pcdServer,
            queuedAt,
            nextRetryAt: Date.now() + PCD_BACKFILL_RETRY_MS,
        });
    }
    return transaction;
}

// Function S3D-03
const addPCD = (config: Sensor3DConfig, doc: Sensor3D) => {
    const queuedAt = Date.now();
    const id = doc.transit_end[0].$.id;
    const lane = doc.transit_end[0].$.lane;
    log3DStage(id, lane, 'queued', queuedAt, queuedAt, {
        pcdReadiness: 'non_blocking',
        backfillRetryMs: PCD_BACKFILL_RETRY_MS,
        backfillMaxWaitMs: PCD_BACKFILL_MAX_WAIT_MS,
    });
    return process3D(config, doc, queuedAt);
}

// Function S3D-04
const savePlateCrop = async (fullpath: string, position: any) => {
    const x1 = Math.floor(Number(position && position.x1));
    const y1 = Math.floor(Number(position && position.y1));
    const x2 = Math.ceil(Number(position && position.x2));
    const y2 = Math.ceil(Number(position && position.y2));
    if (![x1, y1, x2, y2].every(Number.isFinite) || x2 <= x1 || y2 <= y1) {
        console.log('process-ocr-crop-skipped', JSON.stringify({ reason: 'invalid-position', position: position }));
        return;
    }

    const sourcePath = RuntimePaths.resolveStoredPath(fullpath);
    const image = await Jimp.read(sourcePath);
    // OCR often returns a box around the plate number row. Keep the crop tight
    // while adding just enough room for the province text below the numbers.
    const boxWidth = x2 - x1;
    const boxHeight = y2 - y1;
    const horizontalPadding = Math.round(boxWidth * 0.005);
    const topPadding = Math.round(boxHeight * 0.02);
    const bottomPadding = Math.round(boxHeight * 0.08);
    const left = Math.max(0, x1 - horizontalPadding);
    const top = Math.max(0, y1 - topPadding);
    const right = Math.min(image.bitmap.width, x2 + horizontalPadding);
    const bottom = Math.min(image.bitmap.height, y2 + bottomPadding);
    const width = right - left;
    const height = bottom - top;
    if (left >= image.bitmap.width || top >= image.bitmap.height || width <= 0 || height <= 0) {
        console.log('process-ocr-crop-skipped', JSON.stringify({
            reason: 'position-outside-image',
            position: { x1: x1, y1: y1, x2: x2, y2: y2 },
            image: { width: image.bitmap.width, height: image.bitmap.height }
        }));
        return;
    }

    const lprImagesRoot = RuntimePaths.publicPath('lpr', 'images');
    const relativeImagePath = path.relative(lprImagesRoot, sourcePath);
    const isInsideLprImages = relativeImagePath !== ''
        && relativeImagePath !== '..'
        && !relativeImagePath.startsWith(`..${path.sep}`)
        && !path.isAbsolute(relativeImagePath);
    const cropPath = isInsideLprImages
        ? RuntimePaths.publicPath('lpr', 'crops', relativeImagePath)
        : RuntimePaths.publicPath('lpr', 'crops', path.basename(sourcePath));
    await fs.ensureDir(path.dirname(cropPath));
    await image.crop(left, top, width, height).quality(90).writeAsync(cropPath);
    const storedPath = RuntimePaths.toStoredPublicPath(cropPath);
    console.log('process-ocr-crop-saved', JSON.stringify({
        path: storedPath,
        bounds: { left: left, top: top, width: width, height: height }
    }));
    return storedPath;
}

const compareImage = async (model3D: any, lprData?: any) => {

    // Find path LPR
    let condition = { id: String(model3D.id_vehicle), lane: String(model3D.lane) };
    // let condition = { lane: model3D.lane };
    console.log('condition', condition);

    // let condition = { lane: model3D.lane };
    let datas: any = lprData || await LPRModel.findOne(condition).sort({ stamp: -1, _id: -1 }).lean();
    // Read file LPR
    // const image = await Jimp.read((datas.fullpath) ? datas.fullpath.trim() : '')
    // let buf = await image.getBufferAsync(Jimp.MIME_JPEG);
    // console.log('datas', datas);

    try {
        if (datas) {
            let buf = fs.readFileSync((datas.fullpath)
                ? RuntimePaths.resolveStoredPath(`${datas.fullpath.trim()}`)
                : '');
            let base64 = buf.toString('base64')

            // OCR Image By API
            let param = {
                plate: {
                    license_plate: "",
                    province: "",
                    plate_path: ""
                },
                plates: [
                    {
                        base64: base64,
                        plate_path: 'aaa.jpg'
                    }
                ]
            }
            let header = {};
            let _data = await HttpService.post(ocrServer, param, header);
            // console.log('process-ocr', _data);
            let pathImageCrop: string | undefined;
            try {
                pathImageCrop = await savePlateCrop(datas.fullpath.trim(), _data.plate.position);
            } catch (cropError) {
                console.log('process-ocr-crop-error', cropError && cropError.message ? cropError.message : cropError);
            }
            // set Value
            if (_data.plate.license_plate.length > 5)
                _data.plate.license_plate = [_data.plate.license_plate.slice(0, 2), '-', _data.plate.license_plate.slice(2)].join('');
            let transaction3D: Transaction3D = {
                ...model3D,
                pathImage: datas.fullpath,
                pathImageCrop: pathImageCrop,
                _overviewFullpath: datas.overviewFullpath,
                license_plate: formatLicensePlate(_data.plate.license_plate),
                province: _data.plate.province
            }
            return transaction3D
        } else {
            console.log('[3d-processing]', JSON.stringify({
                timestamp: new Date().toISOString(),
                id: model3D.id_vehicle,
                lane: model3D.lane,
                stage: 'lpr_missing',
            }));
            return {
                ...model3D,
                pathImage: '',
                license_plate: '',
                province: '',
            };
        }
    } catch (error) {
        console.log('process-ocr-error', JSON.stringify({
            id: model3D.id_vehicle,
            lane: model3D.lane,
            error: error instanceof Error ? error.message : String(error),
        }));
        let transaction3D: Transaction3D = {
            ...model3D,
            pathImage: datas && datas.fullpath ? datas.fullpath : '',
            _overviewFullpath: datas && datas.overviewFullpath,
            license_plate: "",
            province: ""
        }
        return transaction3D
    }

}
function formatLicensePlate(licensePlate:any) {
    if (/^\d+$/.test(licensePlate)) {
      // Check if all characters are numbers
      if (licensePlate.length === 6) {
        return licensePlate.slice(0, 2) + "-" + licensePlate.slice(2);
      }
      if (licensePlate.length === 7) {
        return licensePlate.slice(0, 3) + "-" + licensePlate.slice(3);
      }
    }
    return licensePlate; // Return the original string if conditions are not met
  }
// Function S3D-05
const savePassingStation = async (data: any) => {
    // console.log('submitData:', data)
    const transaction3DModel = new Transaction3DModel({
        id: new mongoose.Types.ObjectId(),
        pathPCD: data.pathPCD,
        pathPCDImage: data.pathPCDImage,
        pathImage: data.pathImage,
        pathImageCrop: data.pathImageCrop,
        overviewExpected: Boolean(data.overviewExpected),
        license_plate: data.license_plate,
        province: data.province,
        typeCar: data.typeCar,
        sourceClassification: data.sourceClassification,
        sourceClassName: data.sourceClassName,
        pcdClassCmk: data.pcdClassCmk,
        pcdClassName: data.pcdClassName,
        detailedClassCode: data.detailedClassCode,
        detailedClassName: data.detailedClassName,
        detailedClassNameTh: data.detailedClassNameTh,
        detailedClassGroup: data.detailedClassGroup,
        sourceDirection: data.sourceDirection,
        pcdDirection: data.pcdDirection,
        expectedDirection: data.expectedDirection,
        directionStatus: data.directionStatus,
        wrongWayCandidate: data.wrongWayCandidate,
        station: data.station,
        stationId: data.stationId,
        stationIp: data.stationIp,
        lane: data.lane,
        speed: data.speed,
        width: data.width,
        long: data.long,
        hight: data.hight,
        stamp: data.stamp,
        timestamp: data.stamp,
    });
    const result = await transaction3DModel.save();
    if (data._overviewFullpath) {
        try {
            await OverviewTransactionLinkModel.updateOne(
                { transactionId: result._id },
                { $setOnInsert: { transactionId: result._id, sensorId: String(data.id_vehicle), lane: Number(data.lane), pathOverviewImage: data._overviewFullpath, stamp: data.stamp } },
                { upsert: true }
            ).exec();
        } catch (overviewLinkError) {
            console.log('[overview-snapshot]', JSON.stringify({ timestamp: new Date().toISOString(), stage: 'link_failed', transactionId: result._id, lane: data.lane, error: overviewLinkError && overviewLinkError.message ? overviewLinkError.message : String(overviewLinkError) }));
        }
    }
    return result
}
const readPCDHeader = async (filePath: string): Promise<PCDHeaderMetadata> => {
    const headerLines: string[] = [];
    try {
        const fileStream = fs.createReadStream(filePath);
        const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });
        for await (const line of rl) {
            const text = String(line).trim();
            headerLines.push(text);
            if (text.toUpperCase() === 'DATA ASCII') break;
        }
        rl.close();
        fileStream.destroy();
    } catch (error) {
        console.log('readPCDHeader error:', error);
    }
    return parsePCDHeader(headerLines);
};

function findIndexWithDataAscii(arr: any) {
    const targetString = 'DATA ascii';
    for (let i = 0; i < arr.length; i++) {
        if (arr[i].includes(targetString)) {
            return i;
        }
    }
    return -1; // Return -1 if the target string is not found in any element.
}

const readPCD = async (path: string) => {
    try {
        let fileStream = fs.createReadStream(path)
        let rl = readline.createInterface({
            input: fileStream,
            crlfDelay: Infinity
        }) || []

        let array = [];
        let i = 0;
        for await (let line of rl) {
            // Each line in input.txt will be successively available here as `line`.
            // console.log(`Line from file: ${line}`);
            array[i] = line;
            i++;
        }
        const resultIndex = findIndexWithDataAscii(array);
        // let header = array.splice(0, resultIndex);
        let value = array.splice(resultIndex + 1, array.length);

        let data: any[] = [];
        for (let val of value) {
            let line = val.split(' ').map(v => { return parseFloat(v) });
            // return {
            //     x:line[0],
            //     y:line[1],
            //     z:line[2],
            //     color:line[3],
            // }
            let x = -(Math.cos(toRadians(150.0)) * Math.abs(line[0]) * 15.0 -
                Math.cos(toRadians(150.0)) * Math.abs(line[1]) * 30.0);
            let y = -(-Math.abs(line[0]) * 15.0 -
                Math.sin(toRadians(20.0)) * Math.abs(line[1]) * 30.0 -
                Math.abs(line[2]) * 30.0);
            let res = {
                x: +x.toFixed(2),
                y: +y.toFixed(2),
                r: +line[2].toFixed(2),
            };
            data.push(res)
        }

        return data;

    } catch (error) {
        console.log('readPCD error:', error);
        return [];
    }
}

const toRadians = (angle: number) => {
    return angle * (Math.PI / 180);
}

const PCD_IMAGE_WIDTH = 800;
const PCD_IMAGE_HEIGHT = 600;
const PCD_IMAGE_PADDING = 36;
const PCD_COLOR_STEPS = 32;
const VIRIDIS_STOPS = [
    [68, 1, 84],
    [59, 82, 139],
    [33, 145, 140],
    [94, 201, 98],
    [253, 231, 37],
];

const percentile = (sortedValues: number[], ratio: number) => {
    if (!sortedValues.length)
        return 0;
    const index = Math.min(sortedValues.length - 1, Math.max(0, Math.floor((sortedValues.length - 1) * ratio)));
    return sortedValues[index];
}

const viridisColor = (ratio: number) => {
    const position = Math.min(1, Math.max(0, ratio)) * (VIRIDIS_STOPS.length - 1);
    const lowerIndex = Math.floor(position);
    const upperIndex = Math.min(VIRIDIS_STOPS.length - 1, lowerIndex + 1);
    const amount = position - lowerIndex;
    const lower = VIRIDIS_STOPS[lowerIndex];
    const upper = VIRIDIS_STOPS[upperIndex];
    return lower.map((value, index) => Math.round(value + (upper[index] - value) * amount));
}

const createPointSprites = () => {
    const sprites = [];
    for (let index = 0; index < PCD_COLOR_STEPS; index++) {
        const sprite = createCanvas(8, 8);
        const context = sprite.getContext('2d');
        const color = viridisColor(index / (PCD_COLOR_STEPS - 1));
        const gradient = context.createRadialGradient(4, 4, 0, 4, 4, 4);
        gradient.addColorStop(0, `rgba(${color[0]}, ${color[1]}, ${color[2]}, 0.95)`);
        gradient.addColorStop(0.45, `rgba(${color[0]}, ${color[1]}, ${color[2]}, 0.72)`);
        gradient.addColorStop(1, `rgba(${color[0]}, ${color[1]}, ${color[2]}, 0)`);
        context.fillStyle = gradient;
        context.fillRect(0, 0, 8, 8);
        sprites.push(sprite);
    }
    return sprites;
}

// Function S3D-06
const removeTemp = async () => {
    let date = moment().add(-90, 'day').toDate();
    console.log('removeTemp', date);

    const tempDirectory = [
        { path: RuntimePaths.publicPath('lpr', 'images', `${date.getFullYear()}`, `${+date.getMonth() + 1}`, `${date.getDate()}`) },
        { path: RuntimePaths.publicPath('sensor', 'img', `${date.getFullYear()}`, `${+date.getMonth() + 1}`, `${date.getDate()}`) },
        { path: RuntimePaths.publicPath('sensor', 'pcd', `${date.getFullYear()}`, `${+date.getMonth() + 1}`, `${date.getDate()}`) },
    ]

    for (const iterator of tempDirectory) {
        removeDirectory(iterator.path)
    }

}

const removeDirectory = async (path: string) => {
    try {
        fs.rmdirSync(path);
        console.log('removeDirectory', path);
    } catch (error) {
        console.log("Con't removeDirectory", path);
    }
}

const mkChart = async (params: any) => {
    const canvas = createCanvas(PCD_IMAGE_WIDTH, PCD_IMAGE_HEIGHT);
    const context = canvas.getContext('2d');
    const background = context.createLinearGradient(0, 0, 0, PCD_IMAGE_HEIGHT);
    background.addColorStop(0, '#0B1728');
    background.addColorStop(1, '#030812');
    context.fillStyle = background;
    context.fillRect(0, 0, PCD_IMAGE_WIDTH, PCD_IMAGE_HEIGHT);

    const points = (Array.isArray(params) ? params : []).filter(point =>
        point && Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.r)
    );
    if (!points.length)
        return canvas.toBuffer('image/jpeg', { quality: 0.9 });

    const xValues = points.map(point => point.x).sort((a, b) => a - b);
    const yValues = points.map(point => point.y).sort((a, b) => a - b);
    const zValues = points.map(point => point.r).sort((a, b) => a - b);
    const xMin = percentile(xValues, 0.01);
    const xMax = percentile(xValues, 0.99);
    const yMin = percentile(yValues, 0.01);
    const yMax = percentile(yValues, 0.99);
    const zMin = percentile(zValues, 0.01);
    const zMax = percentile(zValues, 0.99);
    const xRange = Math.max(xMax - xMin, 1);
    const yRange = Math.max(yMax - yMin, 1);
    const zRange = Math.max(zMax - zMin, 0.01);
    const availableWidth = PCD_IMAGE_WIDTH - (PCD_IMAGE_PADDING * 2);
    const availableHeight = PCD_IMAGE_HEIGHT - (PCD_IMAGE_PADDING * 2);
    const scale = Math.min(availableWidth / xRange, availableHeight / yRange);
    const renderedWidth = xRange * scale;
    const renderedHeight = yRange * scale;
    const offsetX = (PCD_IMAGE_WIDTH - renderedWidth) / 2;
    const offsetY = (PCD_IMAGE_HEIGHT - renderedHeight) / 2;
    const sprites = createPointSprites();

    for (const point of points) {
        if (point.x < xMin || point.x > xMax || point.y < yMin || point.y > yMax)
            continue;
        const x = offsetX + ((point.x - xMin) * scale);
        const y = PCD_IMAGE_HEIGHT - offsetY - ((point.y - yMin) * scale);
        const heightRatio = Math.min(1, Math.max(0, (point.r - zMin) / zRange));
        const spriteIndex = Math.round(heightRatio * (PCD_COLOR_STEPS - 1));
        context.drawImage(sprites[spriteIndex], x - 4, y - 4);
    }

    return canvas.toBuffer('image/jpeg', { quality: 0.9 });
}

// Function S3D-07
const hasWimValue = (value: any) => value !== undefined && value !== null && String(value).trim() !== '';

const isWimTransactionComplete = (data: any) => {
    if (!data)
        return false;

    const requiredEvidence = [
        data.id,
        data.pathPCDImage,
        data.pathImage,
        data.license_plate,
        data.province,
        data.typeCar,
        data.lane,
        data.timestamp,
    ];

    return requiredEvidence.every(hasWimValue) && Number.isFinite(new Date(data.timestamp).getTime());
};

const saveDatatoMainServer = async (data: any) => {
    // console.log('saveDatatoMainServer-data',data);

    const deliveryContext = {
        transactionId: data && data._id,
        id: data && data.id,
        lane: data && data.lane
    };
    if (!isWimTransactionComplete(data)) {
        console.log('[wim-delivery]', JSON.stringify({
            timestamp: new Date().toISOString(),
            stage: 'skipped',
            ...deliveryContext,
            reason: 'incomplete_pcd_lpr_ocr'
        }));
        return null;
    }

    if (data._id) {
        const claim = await Transaction3DModel.updateOne(
            {
                _id: data._id,
                $or: [
                    { wimDeliveryState: { $exists: false } },
                    { wimDeliveryState: { $ne: 'sent' } },
                ],
            },
            { $set: { wimDeliveryState: 'sending', wimDeliveryAt: new Date() } }
        ).exec();
        const claimed = Number((claim as any).modifiedCount || (claim as any).nModified || 0) > 0;
        if (!claimed) {
            console.log('[wim-delivery]', JSON.stringify({
                timestamp: new Date().toISOString(),
                stage: 'skipped',
                ...deliveryContext,
                reason: 'already_claimed_or_sent',
            }));
            return null;
        }
    }

    // stamp: 2021-04-21T03:09:43.411Z,
    // timestamp: 2021-04-21T03:09:43.411Z,
    // id: 607f977a3c673a2a3cf5cd32,
    // pathPCD: 'public/sensor/pcd/2021/4/21/1618974586387-8913.pcd',
    // pathPCDImage: 'public/sensor/img/2021/4/21/1618974586387-8913.jpeg',
    // pathImage: 'public/lpr/images/2021/4/21/1618974581009-8913.jpg',
    // license_plate: '',
    // province: '',
    // typeCar: '6',
    // station: '3D ระยอง',
    // stationId: '1',
    // stationIp: '',
    // lane: 1,
    // width: 770,
    // long: 0,
    // hight: 2770,
    // __v: 0


    let params = {
        Id: data['id'],
        pcdImg: data['pathPCDImage'],  // >path รูปภาพ 3D
        lpr: data['pathImage'], // >path lpr
        licensePlateNumber: data['license_plate'],
        licensePlateProvince: data['province'],
        lane: data['lane'],
        vehicleType: data['typeCar'],
        timeStamp: moment(data['timestamp']).toDate().getTime(),//UNIX time millisec
        width: data['width'],
        height: data['hight'],
        length: data['long'],

        stationId: data['stationId'],
        stationIp: data['stationIp'],

    }
    const startedAt = Date.now();
    try {
        let centralList = await SettingThirdPartyService.getByType('central')
        console.log('[wim-delivery]', JSON.stringify({
            timestamp: new Date().toISOString(),
            stage: 'started',
            ...deliveryContext,
            destinationCount: centralList.length
        }));
        for (let index = 0; index < centralList.length; index++) {
            const element = centralList[index].toObject();
            console.log(element.url, params);
            await HttpService.post(`${element.url}`, params, {});
            console.log('saveDatatoMainServer', true);
            console.log('[wim-delivery]', JSON.stringify({
                timestamp: new Date().toISOString(),
                stage: 'destination_completed',
                ...deliveryContext,
                destinationIndex: index,
                durationMs: Date.now() - startedAt
            }));
        }
        console.log('[wim-delivery]', JSON.stringify({
            timestamp: new Date().toISOString(),
            stage: 'completed',
            ...deliveryContext,
            destinationCount: centralList.length,
            durationMs: Date.now() - startedAt
        }));
        if (data._id) {
            await Transaction3DModel.updateOne(
                { _id: data._id },
                { $set: { wimDeliveryState: 'sent', wimDeliveryAt: new Date() } }
            ).exec();
        }
        return true
    } catch (error) {
        if (data._id) {
            await Transaction3DModel.updateOne(
                { _id: data._id },
                { $set: { wimDeliveryState: 'failed', wimDeliveryAt: new Date() } }
            ).exec();
        }
        console.log('saveDatatoMainServer', false);
        console.log('[wim-delivery]', JSON.stringify({
            timestamp: new Date().toISOString(),
            stage: 'failed',
            ...deliveryContext,
            durationMs: Date.now() - startedAt,
            error: error && error.message ? error.message : String(error)
        }));
        return null;
    }
}

// Function S3D-08
const trigerToParking = async (data: any) => {
    try {
        let params = {
            sensorID: data['id'],
            vehicle_type: data['typeCar'],
            direction: 'in',
        }
        let centralList = await SettingThirdPartyService.getByType('parking')
        for (let index = 0; index < centralList.length; index++) {
            const element = centralList[index].toObject();
            await HttpService.put(`${element.url}`, params, {});
            console.log('trigerToParking', true);
        }
        return true
    } catch (error) {
        console.log('trigerToParking', false);
        return null;
    }
}

export const Sensor3DService = {
    addLPR: addLPR,
    startLPR: startLPR,
    waitForLPR: waitForLPR,
    addPCD: addPCD,
    compareImage: compareImage,
    savePassingStation: savePassingStation,
    removeTemp: removeTemp,
    saveDatatoMainServer: saveDatatoMainServer,
    trigerToParking: trigerToParking,
    addPathPCD: addPathPCD,
}
