import mongoose from "mongoose";
import { partitionDocument, partitionResult } from "../common/partition-response";
import { Sensor, SensorModel, SensorDataModel, SensorData } from "../model/sensor.model";
import { Setting } from "../model/setting.model";
import { HttpService } from "../common/http-service";
import { StatusService } from "./status.service";
import { resolve } from "dns";
import { ParkingBoxService } from "./parking-box.service";
import moment from "moment";

const SensorDB = SensorModel;

// Function PKS-09
const getAll = async (keyword = '') => {

    const result = await SensorDB
        // .where('type',type)
        .find(
            { 'status': { $regex: '.*' + keyword + '.*' } }
        )

    return result;

}

const get = async (id: any) => {
    const snapshot = await SensorDB.findById(id)
    return snapshot
}

const getBysensorID = async (sensorID: any) => {
    const snapshot = await SensorDB.findOne({ 'ID': sensorID })
    return snapshot
}

const add = async (doc: any) => {
    const model = new SensorModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await model.save();
    return result;
}

const update = async (doc: any) => {
    const result = await SensorDB.updateOne({ _id: doc._id }, { $set: doc }).exec()
    return result;
}

const remove = async (id: any) => {
    const result = await SensorDB.remove({ _id: id }).exec();
    return result;
}

// Function PKS-10
const setSensorData = async (sensorData: SensorData) => {
    for (const sensor of sensorData.data) {

        let saveData = {
            status: sensor.status,
            ID: sensor.ID,
            disconnectedStatus: sensor.disconnectedStatus,
        }

        const data = await SensorDB.findOne({ 'ID': saveData.ID }).exec();
        if (data) {
            let _data = data.toObject();
            _data.status = saveData.status
            _data.disconnectedStatus = saveData.disconnectedStatus
            console.log('update setSensorData ', _data.ID);
            update(_data);
        } else {
            console.log('create setSensorData ', saveData.ID);
            add(saveData);
        }
    }
}

const loadSensorData = async () => {

    try {

        let result = await StatusService.getByParkingId()
        let defaultData: Setting = {
            parkingID: '',
            urlSensor: 'http://192.168.1.19/sensorData',
            username: 'user',
            password: '1234',
            timeRound: 40,        // second : 30,40,60
            switchTask: false,    // status task
        }

        let doc: Setting = (result) ? result.toObject() : defaultData

        if (doc.switchTask) {

            let auth = Buffer.from(doc.username + ":" + doc.password).toString('base64');
            let header = { "Authorization": "Basic " + auth };
            let data = await HttpService.get(doc.urlSensor, {}, header);
            // console.log('HttpService', data.data);
            if (data) {
                if (data.data) {
                    setSensorData(data)
                }
            } else {
                console.log('loadSensorData', null);
            }
        } else {
            console.log('switchTask', doc.switchTask);
        }
    } catch (error) {
        console.log('loadSensorData', error);

    }
}

const checkIn = async () => {

    try {
        let url = "https://prod-06.southeastasia.logic.azure.com:443/workflows/04e96742e2b8486887187157b1ccf15e/triggers/manual/paths/invoke?api-version=2016-10-01&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=kJ8CVGXLs5GmsF9vNxubGWlhKLRVobsmXAEb0hYqADs"
        let param = {
            "SubmitterEmail": "anusordu@scg.com",
            "SubmissionDateTime": moment().toISOString(),
            "CheckInDate": moment().toISOString(),
            "WorkStatus": "ปฏิบัติงานที่บ้าน",
            "CheckInTime": "Check-in เช้า เวลา 07.30",
            "Task1": "Dev",
            "Task2": null,
            "Task3": null,
            "HealthCondition": "สุขภาพสมบูรณ์ แข็งแรง",
            "PersonInteractedWith": "Test",
            "Symptoms": "",
            "symptomsOrther": null,
            "AdditionalComments": "Test",
            "RiskLevel": "F5 ไม่มีความเสี่ยง",
            "F2RiskDesc": "",
            "F3RiskDesc": "",
            "ResponseID": null
        };
        let header = {};
        let data = await HttpService.post(url, param, header);
        console.log("checkIn", data);
    } catch (error) {
        console.log('loadSensorData', error);

    }
}

const checkOut = async () => {

    try {
        let url = "https://prod-06.southeastasia.logic.azure.com:443/workflows/04e96742e2b8486887187157b1ccf15e/triggers/manual/paths/invoke?api-version=2016-10-01&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=kJ8CVGXLs5GmsF9vNxubGWlhKLRVobsmXAEb0hYqADs"
        let param = {
            "SubmitterEmail": "anusordu@scg.com",
            "SubmissionDateTime": moment().toISOString(),
            "CheckInDate": moment().toISOString(),
            "WorkStatus": "ปฏิบัติงานที่บ้าน",
            "CheckInTime": "Check-out เย็น เวลา 16.30",
            "Task1": null,
            "Task2": null,
            "Task3": null,
            "HealthCondition": "สุขภาพสมบูรณ์ แข็งแรง",
            "PersonInteractedWith": "Test",
            "Symptoms": "",
            "symptomsOrther": null,
            "AdditionalComments": "Test",
            "RiskLevel": "",
            "F2RiskDesc": "",
            "F3RiskDesc": "",
            "ResponseID": null
        };
        let header = {};
        let data = await HttpService.post(url, param, header);
        console.log("checkIn", data);
    } catch (error) {
        console.log('loadSensorData', error);

    }
}

// Function PKS-11
const sensorChangeStatus = (_id: string) => {
    return new Promise<any>((resolve, reject) => {
        SensorDB.findById(_id).then(_sensorData => {
            let sensorData: any = null;
            if (_sensorData) {
                console.log('loadSensorData success');
                sensorData = _sensorData.toObject()
            } else {
                console.log('loadSensorData', null);
                reject()
            }
            ParkingBoxService.findOneBySensorID(sensorData.ID).then(_parkingBoxData => {
                let parkingBoxData: any = null;
                if (_parkingBoxData) {
                    console.log('loadParkingData success');
                    parkingBoxData = _parkingBoxData
                } else {
                    console.log('loadParkingData', null);
                    reject()
                }
                if (parkingBoxData.status != 'reserve') {
                    // Parking isn't reserved.
                    if (sensorData.disconnectedStatus == 1) {
                        // Sensor disconnected.
                        parkingBoxData.status = 'disconnect'
                    }
                    else if (sensorData.status == 'Occupied') {
                        // Sensor occupied.
                        parkingBoxData.status = 'parking'
                    }
                    else if (sensorData.status == 'Vacant') {
                        // Sensor vacant.
                        parkingBoxData.status = 'empty'
                    }
                    // console.log('beforUpdate box', parkingBoxData);
                    ParkingBoxService.update(parkingBoxData).then((box) => {
                        // console.log('AffterUpdate box', box);
                        resolve();
                    }).catch(error => {
                        reject(error);
                    })
                }
                resolve()
            }).catch(error => {
                reject(error);
            })
        }).catch(error => {
            reject(error);
        })
    })
}


export const SensorService = {
    getAll: getAll,
    add: add,
    get: get,
    update: update,
    remove: remove,
    setSensorData: setSensorData,
    loadSensorData: loadSensorData,
    sensorChangeStatus: sensorChangeStatus,
    getBysensorID: getBysensorID,
    checkIn: checkIn,
    checkOut: checkOut,
}