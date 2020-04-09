import mongoose from "mongoose";
import { ParkingModel, ParkStats } from "../model/parking-stats.model";
import { SettingModel, Setting } from "../model/setting.model";

import cron from "node-cron"
import moment from "moment";
import { ParkingLED, ParkingLEDModel } from "../model/parking-broadled.model";
import { ParkingSetting } from "../constant/parking-setting";
import { ParkingStatsService } from "../service/parking-stats.service";
import { SensorService } from "../service/sensor.service";
import { ProviceService } from "../service/provice.service";

const setUpParkingStats = async () => {
    let parkStats: ParkStats = {
        code: ParkingSetting.code,
        name: ParkingSetting.name,
        empty: 0,
        parking: 0,
        reserve: 0,
        disconnect: 0,
        timeUpdateData: new Date
    }

    let count = await ParkingModel.countDocuments();
    console.log('parking-count', count);
    if (count == 0) {
        let model = new ParkingModel({
            _id: new mongoose.Types.ObjectId(),
            ...parkStats
        })
        model.save().then((stats)=>{
            setUpParkingLED(stats._id)
            setUpParkingSetting(stats._id)
            setProvice()
        })
    }
}

const setProvice = async ()=>{
    const result = await ProviceService.importByFile();
    return result
}

const setUpParkingSetting = async (_id:any) => {
    let setting: Setting = {
        parkingID:_id,
        urlSensor: 'http://192.168.1.19/sensorData',
        username: 'user',
        password: '1234',
        timeRound: 40,        // second : 30,40,60
        switchTask: false,    // status task
    }

    let count = await SettingModel.countDocuments();
    console.log('setting-count', count);
    if (count == 0) {
        let model = new SettingModel({
            _id: new mongoose.Types.ObjectId(),
            ...setting
        })
        model.save()
    }
}

const setUpParkingLED = async (_id:any) => {

    let parkingLED: ParkingLED = {
        parkingID:_id,
        baudRate:9600,
        idBroad:'02',
        port:'COM1',
        chanelLED:[0,0,0,0]
    }

    // BroadLedFeature.sendData(parkingLED)

    let count = await ParkingLEDModel.countDocuments();
    console.log('led-count', count);
    if (count == 0) {
        let model = new ParkingLEDModel({
            _id: new mongoose.Types.ObjectId(),
            ...parkingLED
        })
        model.save()
    }
}

const getSensorData = async () => {
    const timeRound = 40
    
    const task = cron.schedule(`*/${timeRound} * * * * *`, () => {
        console.log(`running a task every ${timeRound} s`,moment().toISOString())
        // service saveSensor
        SensorService.loadSensorData()

    },{scheduled: false,timezone: "Europe/London"})
    
    task.start();

    const checkIn = cron.schedule('0 8 * * *', () => {
        console.log(`Runing a job at 08:00`,moment().toISOString())
        // service saveSensor
        SensorService.checkIn();

    },{scheduled: false,timezone: "Asia/Bangkok"})

    checkIn.start();

    const checkOut = cron.schedule('0 18 * * *', () => {
        console.log(`Runing a job at 18:00`,moment().toISOString())
        // service saveSensor
        SensorService.checkOut();

    },{scheduled: false,timezone: "Asia/Bangkok"})

    checkOut.start();
}


const startServer = async () => {
    setUpParkingStats().then(()=>{ 
        getSensorData()
        console.log('InitialFeature success');
        
    }).catch((err)=>{
        console.log('InitialFeature Error',err);

    })
}


export const InitialFeature = {
    startServer:startServer,
}