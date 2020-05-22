import mongoose from "mongoose";
import { HttpService } from "../common/http-service";
import { sensor3dConfigDev } from "../config/sensor-3d";
import { Transaction3DModel, Transaction3D, TransitBegin } from "../model/transaction-3d.model";
import { LPRModel } from "../model/lpr.model";
import { PCDModel } from "../model/pcd.model";
import moment from "moment";
import fs from "fs";

// Function S3D-02
const addLPR = async (doc: Transaction3D) => {

    let header = {};
    let url = "http://localhost:9090/test/capture"
    let data = await HttpService.get(url, {}, header);
    let date = new Date()
    let name = Math.random().toString(36).replace(/[^a-z]+/g, '').substr(0, 5);
    let fileName = `${name}.jpg`
    let path = ` /tmp/lpr/images/${date.getFullYear()}/${date.getMonth()}/${date.getDate()}/`
    let fullpath = path + fileName
    let transit_begin = doc.transit_begin as unknown as any[]
    let stamp = transit_begin[0].$.time_iso_ms
    let lane = sensor3dConfigDev[0].lane
    await fs.writeFile(fullpath, data, 'binary', function (err) {
        if (err) throw err
        console.log('File saved.')
    });
    const lprModel = new LPRModel({
        _id: new mongoose.Types.ObjectId(),
        filename: fileName,
        path: path,
        fullpath: fullpath,
        stamp: stamp,
        lane: lane,
    });
    const result = await lprModel.save();
    const condition = { pathImage: fullpath };
    let ocr = await compareImage(condition)
    console.log('ocr:', ocr)
    return result
}

// Function S3D-03
const addPCD = async (doc: Transaction3D) => {
    console.log('data:', doc)
    let id = doc.$.id
    let header = {};
    let url = `http://localhost:9090/test/file_pcd_download?id=${id}`
    let data = await HttpService.get(url, {}, header);
    let date = new Date()
    let transit_end = doc.transit_end as unknown as any[]
    let fileName = `${transit_end[0].$.id}.pcd`
    let path = ` /tmp/sensor/pcd/${date.getFullYear()}/${date.getMonth()}/${date.getDate()}/`
    let fullpath = path + fileName
    let stamp = transit_end[0].$.time_iso_ms
    let lane = sensor3dConfigDev[0].lane
    await fs.writeFile(fullpath, data, 'binary', function (err) {
        if (err) throw err
        console.log('File saved.')
    });
    const pcdModel = new PCDModel({
        _id: new mongoose.Types.ObjectId(),
        filename: fileName,
        path: path,
        fullpath: fullpath,
        stamp: stamp,
        lane: lane,
    });
    const result = await pcdModel.save();
    const condition = {
        pathPCD: fullpath,
        typeCar: transit_end[0].$.class_id,
        station: '',
        lane: transit_end[0].$.lane,
        width: transit_end[0].$.width,
        long: transit_end[0].$.long,
        hight: transit_end[0].$.height,
        stamp: transit_end[0].$.time_iso_ms,
        start: transit_end[0].$.time_iso_ms,
        end: transit_end[0].$.time_iso_ms
    };
    let ocr = await compareImage(condition)
    console.log('ocr:', ocr)
    return result;
}

// Function S3D-04
const compareImage = async (data: any) => {
    console.log('data', data)
    const getTimeAfter1500Mins = (date:Date) => {
        let timeAfter150Mins = new Date();
        timeAfter150Mins = new Date(timeAfter150Mins.setMinutes(timeAfter150Mins.getMinutes() - 1500));
    };
    const getTimeBefore1500Mins = (date:Date) => {
        let timeBefore1500Mins = new Date();
        timeBefore1500Mins = new Date(timeBefore1500Mins.setMinutes(timeBefore1500Mins.getMinutes() + 1500));
    };
    let startTime = getTimeAfter1500Mins(data.start)
    let endTime = getTimeBefore1500Mins(data.end)
    const datas:any = await LPRModel.find({ stamp: { $gt: startTime , $lt: endTime} }).sort({ 'timestamp': -1 });  
    let img = fs.readFileSync(datas.fullpath);
    let base64 = img.toString('base64');
    let url = 'http://0ff8ec90.ngrok.io/plateDetect'
    let param = {
        "plate": {
            "license_plate": "",
            "province": "",
            "plate_path": ""
        },
        "plates": [
            {
                "base64": base64,
                 "plate_path": datas.fileName
            }
        ]
    }
    let header = {};
    let _data = await HttpService.post(url, param, header);
    let province = _data.plate.province;
    let license_plate = _data.plate.license_plate;
    const newObj = Object.assign(data, { license_plate: license_plate, province: province });
    let result = await savePassingStation(newObj)
    return result
}

// Function S3D-05
const savePassingStation = async (data: any) => {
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
        timestamp: moment(new Date()).add(543, 'year').format('DD-MM-YYYY HH:mm').toString(),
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