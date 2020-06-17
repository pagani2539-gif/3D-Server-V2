import mongoose from "mongoose";

import { HttpService } from "../common/http-service";
import { Setting, SettingModel } from "../model/setting.model";
import { ParkingStatsService } from "./parking-stats.service";

const getAll = async () => {
    const result = await SettingModel.find();
    return result;
}

const get = async (id: any) => {
    const result = await SettingModel.findById(id);
    return result;
}

const getByParkingId = async () => {
    const query = await ParkingStatsService.getFirst();
    const parkingStats = (query)?query.toObject():null
    const result = await SettingModel.findOne({ 'parkingID': parkingStats._id });
    return result;
}

const add = async (doc: Setting) => {
    try {
        let auth = Buffer.from(doc.username + ":" + doc.password).toString('base64');
        let header = { "Authorization": "Basic " + auth };
        let data = await HttpService.get(doc.urlSensor, {}, header);

        doc.switchTask = (data) ? true : false;
    } catch (error) {
        doc.switchTask = false;
    }

    const settingModel = new SettingModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await settingModel.save();
    return result;
}

const update = async (doc: Setting) => {
    try {
        let auth = Buffer.from(doc.username + ":" + doc.password).toString('base64');
        let header = { "Authorization": "Basic " + auth };
        let data = await HttpService.get(doc.urlSensor, {}, header);

        doc.switchTask = (data) ? true : false;
    } catch (error) {
        doc.switchTask = false;
    }

    const result = await SettingModel.updateOne({ '_id': doc._id }, doc)
    return result;
}

const connect = async (doc: Setting) => {
    try {
        let auth = Buffer.from(doc.username + ":" + doc.password).toString('base64');
        let header = { "Authorization": "Basic " + auth };
        let data = await HttpService.get(doc.urlSensor, {}, header);

        return (data) ? true : false;
    } catch (error) {
        return false;
    }
}

const trickPacking = async (vehicle_type:string,sensorID:string,direction:string) => {

    try {

        let result = await StatusService.getByParkingId()
        let defaultData: Setting = {
            parkingID: '',
            urlSensor: 'http://192.168.1.19/counter/add',
            username: 'user',
            password: '1234',
            timeRound: 40,        // second : 30,40,60
            switchTask: false,    // status task
        }

        let doc: Setting = (result) ? result.toObject() : defaultData

        let body = {
            sensorID: sensorID,
            vehicle_type: vehicle_type,
            direction: direction
        }

        if (doc.switchTask) {

            let auth = Buffer.from(doc.username + ":" + doc.password).toString('base64');
            let header = { "Authorization": "Basic " + auth };
            let data = await HttpService.put(doc.urlSensor, body, header);
            if (data) {
                console.log('HttpService', data.data);
            } else {
                console.log('trickIn', null);
            }
        } else {
            console.log('switchTask', doc.switchTask);
        }
    } catch (error) {
        console.log('trickIn', error);

    }
}

export const StatusService = {
    getAll: getAll,
    get: get,
    getByParkingId: getByParkingId,
    add: add,
    update: update,
    connect: connect,
    trickPacking: trickPacking,
}