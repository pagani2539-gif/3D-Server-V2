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
import { AuthenticationService } from "../service/authentication.service";
import { Sensor3DService } from "../service/sensor3d.service";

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
        model.save().then((stats) => {
            setUpParkingLED(stats._id)
            setUpParkingSetting(stats._id)
            setProvice()
            setUser()
        })
    }
}

const setProvice = async () => {
    const result = await ProviceService.importByFile();
    return result
}

const setUser = async () => {
    let user = {
        username: 'admin',
        email: 'anusondd@gmail.com',
        password: 'P@ssw0rd',
        permission: 'user'
    }
    const checkUsername = await AuthenticationService.checkUsername(user.username);
    const checkEmail = await AuthenticationService.checkEmail(user.email);
    if (!checkUsername&&!checkEmail) {
        const result = await AuthenticationService.signUp(user);
        return result;
    }
}

const setUpParkingSetting = async (_id: any) => {
    let setting: Setting = {
        parkingID: _id,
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

const setUpParkingLED = async (_id: any) => {

    let parkingLED: ParkingLED = {
        parkingID: _id,
        baudRate: 9600,
        idBroad: '02',
        port: 'COM1',
        chanelLED: [0, 0, 0, 0]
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
    let date = new Date();
    const task = cron.schedule(`0 0 * * *`, () => {
        console.log(`running a task every removeTemp ${date}`, moment().toISOString())
        // service Sensor3DService
        Sensor3DService.removeTemp();

    }, { scheduled: false, timezone: "Asia/Bangkok" })

    task.start();
}


const startServer = async () => {
    setUpParkingStats().then(() => {
        getSensorData()
        console.log('InitialFeature success');

    }).catch((err) => {
        console.log('InitialFeature Error', err);

    })
}


export const InitialFeature = {
    startServer: startServer,
}