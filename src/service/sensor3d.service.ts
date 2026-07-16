import mongoose from "mongoose";
import { HttpService } from "../common/http-service";
import { Transaction3DModel, Sensor3D, TransitBegin, Transaction3D } from "../model/transaction-3d.model";
import { LPRModel } from "../model/lpr.model";
import { PCDModel } from "../model/pcd.model";
import moment from "moment";
// import fs from 'fs'
import fs from 'fs-extra'
import Jimp from "jimp";
import { Sensor3DConfig } from "../model/sensor3d-config.model";
import { ocrServer } from "../config/sensor-3d";
import { DateTimeService } from "../common/datetime-service";
import { CanvasRenderService } from "chartjs-node-canvas";
import readline from "readline";
import { ParkingStatsService } from "./parking-stats.service";
import { StatusService } from "./status.service";
import { SettingThirdPartyService } from "./setting-third-party.service";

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

const PCD_READY_POLL_MS = 150;
const PCD_READY_TIMEOUT_MS = 4000;
const PCD_READY_STABLE_CHECKS = 2;

interface PCDFileReadiness {
    ready: boolean,
    exists: boolean,
    size: number,
    checks: number,
    stableChecks: number,
    timedOut: boolean,
}

const wait = (durationMs: number) => new Promise<void>((resolve) => setTimeout(resolve, durationMs));

const statFile = (fullpath: string) => new Promise<any>((resolve, reject) => {
    fs.stat(fullpath, (error, stats) => error ? reject(error) : resolve(stats));
});

const verifyFileReadable = (fullpath: string) => new Promise<void>((resolve, reject) => {
    fs.access(fullpath, fs.constants.R_OK, (error) => error ? reject(error) : resolve());
});

const waitForStablePCDFile = async (fullpath: string, maxWaitMs: number): Promise<PCDFileReadiness> => {
    const startedAt = Date.now();
    let previousSize = -1;
    let previousModifiedAt = -1;
    let stableChecks = 0;
    let checks = 0;
    let exists = false;
    let size = 0;

    while (true) {
        checks++;
        try {
            const stats = await statFile(fullpath);
            exists = stats.isFile();
            size = stats.size;
            const modifiedAt = stats.mtime.getTime();

            if (exists && size > 0) {
                if (size === previousSize && modifiedAt === previousModifiedAt) {
                    stableChecks++;
                } else {
                    stableChecks = 1;
                }

                previousSize = size;
                previousModifiedAt = modifiedAt;

                if (stableChecks >= PCD_READY_STABLE_CHECKS) {
                    await verifyFileReadable(fullpath);
                    return { ready: true, exists: true, size, checks, stableChecks, timedOut: false };
                }
            } else {
                stableChecks = 0;
                previousSize = -1;
                previousModifiedAt = -1;
            }
        } catch (error) {
            exists = false;
            size = 0;
            stableChecks = 0;
            previousSize = -1;
            previousModifiedAt = -1;
        }

        const elapsedMs = Date.now() - startedAt;
        if (elapsedMs >= maxWaitMs) {
            return { ready: false, exists, size, checks, stableChecks, timedOut: true };
        }

        await wait(Math.min(PCD_READY_POLL_MS, maxWaitMs - elapsedMs));
    }
}

// Function S3D-02
const addLPR = async (config: Sensor3DConfig, doc: Sensor3D) => {

    // load file 
    // const image = await Jimp.read(config.cameraServer)
    // let img = await HttpService.get(config.cameraServer, {}, {});

    // set value
    let id = doc.transit_begin[0].$.id
    let date = moment(doc.transit_begin[0].$.time_iso)
    let fileName = `${date.format('YYYY_MM_DD_T_HH_mm_ss')}-${id}.jpg`
    let path = `public/lpr/images/${date.format('YYYY/MM/DD')}/`
    let fullpath = path + fileName
    // let x = new Date(doc.transit_begin[0].$.time_iso_ms)
    let stamp = DateTimeService.stringISOtoDate(doc.transit_begin[0].$.time_iso_ms)
    let lane = doc.transit_begin[0].$.lane

    // load file and write file
    fs.mkdirSync(`${path}`, { recursive: true });
    let img = await HttpService.downloadImage(config.cameraServer, fullpath);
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

    lprModel.save();
}
const addPathPCD = async (doc: Sensor3D) => {
    const id = doc.transit_begin[0].$.id
    const lane = doc.transit_begin[0].$.lane
    const time_iso = doc.transit_begin[0].$.time_iso
    const pcd_name = `transit_${moment(time_iso, 'YYYY-MM-DDTHH:mm:ss').format('YYYYMMDD-HHmmss')}_id${doc.transit_begin[0].$.id}.pcd`
    const pcd_path = 'public/sensor/pcd/' + moment(time_iso, 'YYYY-MM-DDTHH:mm:ss').format('YYYY/MM/DD/') + `Lane${lane}/Laser/`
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
    const result = await pcdModel.save();

}
const process3D = async (config: Sensor3DConfig, doc: Sensor3D, queuedAt: number = Date.now()) => {
    const time_iso = moment(doc.transit_end[0].$.time_iso)
    const id = doc.transit_end[0].$.id
    const lane = doc.transit_end[0].$.lane
    const processStartedAt = Date.now();
    log3DStage(id, lane, 'started', processStartedAt, processStartedAt, {
        waitMs: processStartedAt - queuedAt,
    });

    const readinessDeadline = queuedAt + PCD_READY_TIMEOUT_MS;
    let stageStartedAt = Date.now();
    let pcd = await PCDModel.findOne({ id: id, lane: lane, }).sort({ stamp: -1 }).limit(1).lean()
    log3DStage(id, lane, 'pcd_lookup', stageStartedAt, processStartedAt, {
        found: !!pcd,
    });

    if (!pcd || !pcd.fullpath) {
        stageStartedAt = Date.now();
        let recordChecks = 1;
        while ((!pcd || !pcd.fullpath) && Date.now() < readinessDeadline) {
            await wait(Math.min(PCD_READY_POLL_MS, readinessDeadline - Date.now()));
            recordChecks++;
            pcd = await PCDModel.findOne({ id: id, lane: lane, }).sort({ stamp: -1 }).limit(1).lean();
        }
        log3DStage(id, lane, 'pcd_record_wait', stageStartedAt, processStartedAt, {
            found: !!pcd,
            checks: recordChecks,
        });
    }

    if (!pcd || !pcd.fullpath) {
        log3DStage(id, lane, 'failed', processStartedAt, processStartedAt, {
            reason: 'pcd_record_not_found',
        });
        return null;
    }

    stageStartedAt = Date.now();
    const readiness = await waitForStablePCDFile(
        pcd.fullpath,
        Math.max(0, readinessDeadline - Date.now())
    );
    log3DStage(id, lane, 'pcd_file_wait', stageStartedAt, processStartedAt, {
        ready: readiness.ready,
        exists: readiness.exists,
        size: readiness.size,
        checks: readiness.checks,
        stableChecks: readiness.stableChecks,
        timedOut: readiness.timedOut,
        pollIntervalMs: PCD_READY_POLL_MS,
        legacyFallback: !readiness.ready,
    });

    stageStartedAt = Date.now();
    const exists = await fs.pathExists(pcd.fullpath);
    log3DStage(id, lane, 'pcd_file_check', stageStartedAt, processStartedAt, {
        exists: exists,
        path: pcd.fullpath,
    });
    let fullpathImagePCD = ''
    let fullPathPCD = ''
    if (exists) {
        stageStartedAt = Date.now();
        let dataPCD = await readPCD(pcd.fullpath);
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
        const pathPCD = `public/sensor/img/${time_iso.format('YYYY/MM/DD')}/`
        fullpathImagePCD = pathPCD + fileNamePCD
        fs.mkdirSync(`${pathPCD}`, { recursive: true });
        fs.writeFile(fullpathImagePCD, imagePCD, 'binary', function (err) {
            (err)
                ? console.log('File not save.')
                : console.log('File saved.')
        });
    } else {
        log3DStage(id, lane, 'pcd_file_missing', processStartedAt, processStartedAt, {
            path: pcd.fullpath,
        });
    }

    stageStartedAt = Date.now();
    let ParkingStats: any = await ParkingStatsService.getFirst();
    log3DStage(id, lane, 'parking_lookup', stageStartedAt, processStartedAt);
    const model3D: Transaction3D = {
        id_vehicle: doc.transit_end[0].$.id,
        pathPCD: fullPathPCD,
        pathPCDImage: fullpathImagePCD,
        typeCar: doc.transit_end[0].$.class_id,
        station: ParkingStats.name,
        stationId: ParkingStats.code,
        stationIp: ParkingStats.ip,
        lane: doc.transit_end[0].$.lane,
        width: +doc.transit_end[0].$.width,
        long: +doc.transit_end[0].$.length,
        hight: +doc.transit_end[0].$.height,
        stamp: DateTimeService.stringISOtoDate(doc.transit_end[0].$.time_iso_ms),
    };
    // trickPacking
    stageStartedAt = Date.now();
    let trickPacking = await StatusService.trickPacking(doc.transit_end[0].$.class_id, doc.transit_end[0].$.id, 'in')
    log3DStage(id, lane, 'counter', stageStartedAt, processStartedAt);
    // OCR
    stageStartedAt = Date.now();
    let transaction3D = await compareImage(model3D)
    log3DStage(id, lane, 'ocr', stageStartedAt, processStartedAt);
    // console.log('ocr:', transaction3D)
    // Save transaction3D
    stageStartedAt = Date.now();
    let transaction = await savePassingStation(transaction3D)
    log3DStage(id, lane, 'mongo_save', stageStartedAt, processStartedAt);
    log3DStage(id, lane, 'completed', processStartedAt, processStartedAt, {
        transactionId: transaction && transaction._id,
    });
    return transaction;

    // load file
    let header = {
    };
    let idSensor = (doc.transit_end[0]) ? doc.transit_end[0].$.id : 0;
    let url = `${config.pcdServer}?id=${idSensor}`
    let data = await HttpService.downloadPCD(url, {}, header);

    if (data) {
        // set value
        let date = new Date()
        let fileName = `${date.getTime()}-${idSensor}.pcd`
        let path = `public/sensor/pcd/${date.getFullYear()}/${+date.getMonth() + 1}/${date.getDate()}/`
        let fullpath = path + fileName
        let stamp = DateTimeService.stringISOtoDate(doc.transit_end[0].$.time_iso_ms)
        let lane = doc.transit_end[0].$.lane

        // write file
        fs.mkdirSync(`${path}`, { recursive: true });
        // console.log('data pcd ===========',data);

        fs.writeFileSync(fullpath, data, 'binary')

        let dataPCD = await readPCD(fullpath);

        let imagePCD = await mkChart(dataPCD)
        // set value
        let fileNamePCD = `${date.getTime()}-${idSensor}.jpeg`
        let pathPCD = `public/sensor/img/${date.getFullYear()}/${+date.getMonth() + 1}/${date.getDate()}/`
        let fullpathPCD = pathPCD + fileNamePCD
        // write file
        fs.mkdirSync(`${pathPCD}`, { recursive: true });
        fs.writeFile(fullpathPCD, imagePCD, 'binary', function (err) {
            (err)
                ? console.log('File not save.')
                : console.log('File saved.')
        });

        // save data PCD
        const pcdModel = new PCDModel({
            _id: new mongoose.Types.ObjectId(),
            filename: fileName,
            path: path,
            fullpath: fullpath,
            stamp: stamp,
            lane: lane,
        });
        const result = await pcdModel.save();

        let ParkingStats: any = await ParkingStatsService.getFirst();


        const model3D: Transaction3D = {
            id_vehicle: doc.transit_end[0].$.id,
            pathPCD: fullpath,
            pathPCDImage: fullpathPCD,
            typeCar: doc.transit_end[0].$.class_id,
            station: ParkingStats.name,
            stationId: ParkingStats.code,
            stationIp: ParkingStats.ip,
            lane: doc.transit_end[0].$.lane,
            width: +doc.transit_end[0].$.width,
            long: +doc.transit_end[0].$.length,
            hight: +doc.transit_end[0].$.height,
            stamp: DateTimeService.stringISOtoDate(doc.transit_end[0].$.time_iso_ms),
        };

        // trickPacking
        let trickPacking = await StatusService.trickPacking(doc.transit_end[0].$.class_id, doc.transit_end[0].$.id, 'in')
        // OCR
        let transaction3D = await compareImage(model3D)
        // console.log('ocr:', transaction3D)
        // Save transaction3D
        let transaction = await savePassingStation(transaction3D)
        return transaction;
    } else {
        console.log('downloadPCD error :');
    }
}

// Function S3D-03
const addPCD = (config: Sensor3DConfig, doc: Sensor3D) => {
    const queuedAt = Date.now();
    const id = doc.transit_end[0].$.id;
    const lane = doc.transit_end[0].$.lane;
    log3DStage(id, lane, 'queued', queuedAt, queuedAt, {
        pollIntervalMs: PCD_READY_POLL_MS,
        maxWaitMs: PCD_READY_TIMEOUT_MS,
        stableChecks: PCD_READY_STABLE_CHECKS,
    });
    process3D(config, doc, queuedAt);
}

// Function S3D-04
const compareImage = async (model3D: any) => {

    // Find path LPR
    let startTime = moment.tz(model3D.stamp, 'Asia/Bangkok').add(+1, 'seconds').toDate()
    let endTime = moment.tz(startTime, 'Asia/Bangkok').add(-10, 'seconds').toDate()
    // let condition = { stamp: { $gt: endTime, $lt: startTime }, lane: model3D.lane,id:model3D.id_vehicle };
    let condition = { id: model3D.id_vehicle };
    // let condition = { lane: model3D.lane };
    console.log('condition', condition);

    // let condition = { lane: model3D.lane };
    let datas: any = await LPRModel.findOne(condition).sort({ _id: -1 });
    // Read file LPR
    // const image = await Jimp.read((datas.fullpath) ? datas.fullpath.trim() : '')
    // let buf = await image.getBufferAsync(Jimp.MIME_JPEG);
    // console.log('datas', datas);

    try {
        if (datas) {
            let buf = fs.readFileSync((datas.fullpath) ? `${datas.fullpath.trim()}` : '');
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
            // set Value
            if (_data.plate.license_plate.length > 5)
                _data.plate.license_plate = [_data.plate.license_plate.slice(0, 2), '-', _data.plate.license_plate.slice(2)].join('');
            let transaction3D: Transaction3D = {
                ...model3D,
                pathImage: datas.fullpath,
                license_plate: formatLicensePlate(_data.plate.license_plate),
                province: _data.plate.province
            }
            return transaction3D
        } else {

        }
    } catch (error) {
        console.log('process-ocr-error');
        let transaction3D: Transaction3D = {
            ...model3D,
            pathImage: datas.fullpath,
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
        license_plate: data.license_plate,
        province: data.province,
        typeCar: data.typeCar,
        station: data.station,
        stationId: data.stationId,
        stationIp: data.stationIp,
        lane: data.lane,
        width: data.width,
        long: data.long,
        hight: data.hight,
        stamp: data.stamp,
        timestamp: data.stamp,
    });
    const result = await transaction3DModel.save();
    return result
}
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

const configurationChartjs = (data: any) => {
    return {
        // The type of chart we want to create
        type: 'bubble',

        // The data for our dataset
        data: {
            //labels: ["Company 1", "Company 2", "Company 3", "Company 4"],
            datasets: [{
                //label: ["Company 1", "Company 2", "Company 3", "Company 4"],
                // backgroundColor: 'rgba(0, 0, 0, 0.3)',
                backgroundColor: '#F5F5F5',
                borderColor: '#0000',
                borderWidth: 2,
                data: (data) ? data : [{ x: 5, y: 10, r: 10 }, { x: 15, y: 3, r: 15 }, { x: 7, y: 15, r: 30 }, { x: 25, y: 5, r: 10 }],
            }]
        },

        // Configuration options go here
        options: {
            legend: {
                display: false,
            }
        }
    };
}

// Function S3D-06
const removeTemp = async () => {
    let date = moment().add(-90, 'day').toDate();
    console.log('removeTemp', date);

    const tempDirectory = [
        { path: `public/lpr/images/${date.getFullYear()}/${+date.getMonth() + 1}/${date.getDate()}/` },
        { path: `public/sensor/img/${date.getFullYear()}/${+date.getMonth() + 1}/${date.getDate()}/` },
        { path: `public/sensor/pcd/${date.getFullYear()}/${+date.getMonth() + 1}/${date.getDate()}/` },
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
    let newconfigurationChartjs = configurationChartjs(params);
    const canvasRenderService = new CanvasRenderService(400, 400)
    let chartSnapshort = canvasRenderService.renderToBufferSync(newconfigurationChartjs, 'image/jpeg');
    return chartSnapshort;
}

// Function S3D-07
const saveDatatoMainServer = async (data: any) => {
    // console.log('saveDatatoMainServer-data',data);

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
    try {
        let centralList = await SettingThirdPartyService.getByType('central')
        for (let index = 0; index < centralList.length; index++) {
            const element = centralList[index].toObject();
            console.log(element.url, params);
            let result = await HttpService.post(`${element.url}`, params, {});
            console.log('saveDatatoMainServer', true);
        }
        return true
    } catch (error) {
        console.log('saveDatatoMainServer', false);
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
            let result = await HttpService.put(`${element.url}`, params, {});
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
    addPCD: addPCD,
    compareImage: compareImage,
    savePassingStation: savePassingStation,
    removeTemp: removeTemp,
    saveDatatoMainServer: saveDatatoMainServer,
    trigerToParking: trigerToParking,
    addPathPCD: addPathPCD,
}
