import mongoose from "mongoose";
import { ParkingSetting } from "../constant/parking-setting";

export interface Setting {
    _id?: string,
    parkingID: string,
    urlSensor: string,
    username: string,
    password: string,
    timeRound: number,      // second : 30,40,60
    switchTask: boolean,    // status task
}

export const SettingSchema = new mongoose.Schema({
    id: mongoose.Schema.Types.ObjectId,
    parkingID:{type:mongoose.Schema.Types.ObjectId,ref:'parking_stats',required:true},
    urlSensor: { type: String, required: true, default: 'http://192.168.1.19/sensorData' },
    username: { type: String, required: true, default: 'user' },
    password: { type: String, required: true, default: '1234' },
    timeRound: { type: Number, required: true, default: 40 },
    switchTask: { type: Boolean, required: true, default: false },
})

export const SettingModel = mongoose.model('setting', SettingSchema);