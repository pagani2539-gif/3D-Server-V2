import mongoose from "mongoose";
import { HttpService } from "../common/http-service";
import { Transaction3DModel, Sensor3D, TransitBegin, Transaction3D } from "../model/transaction-3d.model";
import { LPRModel } from "../model/lpr.model";
import { PCDModel } from "../model/pcd.model";
import moment from "moment";
import fs from "fs";
import Jimp from "jimp";
import { Sensor3DConfig } from "../model/sensor3d-config.model";
import { ocrServer } from "../config/sensor-3d";
import { DateTimeService } from "../common/datetime-service";

// Function S3D-02
const addLPR = async (config: Sensor3DConfig, doc: Sensor3D) => {

    // load file 
    // const image = await Jimp.read(config.cameraServer)
    // let img = await HttpService.get(config.cameraServer, {}, {});

    // set value
    let date = new Date()
    let fileName = `${date.getTime().toString()}.jpg`
    let path = `public/lpr/images/${date.getFullYear()}/${+date.getMonth() + 1}/${date.getDate()}/`
    let fullpath = path + fileName
    let stamp = DateTimeService.stringISOtoDate(doc.transit_begin[0].$.time_iso_ms)
    let lane = doc.transit_begin[0].$.lane

    // load file and write file
    await fs.mkdirSync(`${path}`, { recursive: true });
    let img = await HttpService.downloadImage(config.cameraServer, fullpath);
    console.log(`downloadImage`, img);

    // save data LPR
    const lprModel = new LPRModel({
        _id: new mongoose.Types.ObjectId(),
        filename: fileName,
        path: path,
        fullpath: fullpath,
        stamp: stamp,
        lane: lane,
    });
    console.log('lprModel', lprModel);

    const result = await lprModel.save();
    return result
}

// Function S3D-03
const addPCD = async (config: Sensor3DConfig, doc: Sensor3D) => {

    // load file
    let header = {};
    let idSensor = (doc.transit_end[0]) ? doc.transit_end[0].$.id : 0;
    let url = `${config.pcdServer}?id=${idSensor}`
    let data = await HttpService.get(url, {}, header);

    // set value
    let date = new Date()
    let fileName = `${idSensor}.pcd`
    let path = `public/sensor/pcd/${date.getFullYear()}/${+date.getMonth() + 1}/${date.getDate()}/`
    let fullpath = path + fileName
    let stamp = DateTimeService.stringISOtoDate(doc.transit_end[0].$.time_iso_ms)
    let lane = doc.transit_end[0].$.lane

    // write file
    await fs.mkdirSync(`${path}`, { recursive: true });
    await fs.writeFile(fullpath, data, 'binary', function (err) {
        if (err) throw err
        console.log('File saved.')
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


    const model3D: Transaction3D = {
        pathPCD: fullpath,
        typeCar: doc.transit_end[0].$.class_id,
        station: '',
        lane: doc.transit_end[0].$.lane,
        width: +doc.transit_end[0].$.width,
        long: +doc.transit_end[0].$.length,
        hight: +doc.transit_end[0].$.height,
        stamp: DateTimeService.stringISOtoDate(doc.transit_end[0].$.time_iso_ms),
    };
    let ocr = await compareImage(model3D)
    console.log('ocr:', ocr)
    return result;
}

// Function S3D-04
const compareImage = async (model3D: any) => {

    // Find path LPR
    let startTime = moment(model3D.stamp).add('minute', -1).toDate()
    let endTime = moment(model3D.stamp).add('minute', +1).toDate()
    // let condition = { stamp: { $gt: startTime, $lt: endTime }, lane: model3D.lane };
    let condition = { lane: model3D.lane };
    let datas: any = await LPRModel.findOne(condition).sort({ _id: -1 });
    // Read file LPR
    // const image = await Jimp.read((datas.fullpath) ? datas.fullpath.trim() : '')
    // let buf = await image.getBufferAsync(Jimp.MIME_JPEG);
    console.log('datas', datas);

    let buf = await fs.readFileSync((datas.fullpath) ? `${datas.fullpath.trim()}` : '');
    let base64 = buf.toString('base64')

    try {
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
        // let _data = await HttpService.post(ocrServer, param, header);
        let _data = {
            plate: {
                license_plate: "",
                province: "",
                plate_path: ""
            }
        }
        console.log('process-ocr', _data);
        // set Value
        let transaction3D: Transaction3D = {
            ...model3D,
            pathImage: datas.fullpath,
            license_plate: _data.plate.license_plate,
            province: _data.plate.province
        }
        // Save transaction3D
        let result = await savePassingStation(transaction3D)
        return result
    } catch (error) {
        console.log('process-ocr-error');
        return null;
    }

}

// Function S3D-05
const savePassingStation = async (data: Transaction3D) => {
    console.log('submitData:', data)
    const transaction3DModel = new Transaction3DModel({
        id: new mongoose.Types.ObjectId(),
        pathPCD: data.pathPCD,
        pathImage: data.pathImage,
        license_plate: data.license_plate,
        province: data.province,
        typeCar: data.typeCar,
        station: data.station,
        lane: data.lane,
        width: data.width,
        long: data.long,
        hight: data.hight,
        stamp: data.stamp,
        timestamp: DateTimeService.getDateNow(),
    });
    const result = await transaction3DModel.save();
    return result
}

export const Sensor3DService = {
    addLPR: addLPR,
    addPCD: addPCD,
    compareImage: compareImage,
    savePassingStation: savePassingStation

}