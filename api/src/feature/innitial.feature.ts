import mongoose from "mongoose";
import { ParkingModel, ParkStats } from "../model/parking-stats.model";

import cron from "node-cron"
import moment from "moment";
import { ParkingSetting } from "../constant/parking-setting";
import { ProviceService } from "../service/provice.service";
import { AuthenticationService } from "../service/authentication.service";
import { Sensor3DService } from "../service/sensor3d.service";
import { SettingThirdPartyService } from "../service/setting-third-party.service";
import { SettingDeviceService } from "../service/setting-device.service";
import { ReportDailySummaryService } from "../service/report-daily-summary.service";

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
        model.save().then(() => {
            setUpThirdPartyParking()
            setUpThirdPartyCentral()
            setUpDevice()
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
        password: '1234',
        permission: 'user'
    }
    const checkUsername = await AuthenticationService.checkUsername(user.username);
    const checkEmail = await AuthenticationService.checkEmail(user.email);
    if (!checkUsername && !checkEmail) {
        const result = await AuthenticationService.signUp(user);
        return result;
    }
}

const setUpThirdPartyParking = async () => {

    let doc: any = {
        type: "parking",
        name: "parking-1",
        url: "http://domain:port/parking",
        username: "",
        password: ""
    }

    let result = await SettingThirdPartyService.getByType('parking')
    console.log('ThirdPartyParking', result.length);
    if (result.length == 0) {
        SettingThirdPartyService.add(doc)
    }
}

const setUpThirdPartyCentral= async () => {

    let doc: any = {
        type: "central",
        name: "central-1",
        url: "http://domain:port/central",
        username: "",
        password: ""
    }

    let result = await SettingThirdPartyService.getByType('central')
    console.log('ThirdPartyCentral', result.length);
    if (result.length == 0) {
        SettingThirdPartyService.add(doc)
    }
}

const setUpDevice= async () => {

    let doc: any = {
        lane: 1,
        sensorServer: '192.168.204.61', // เซ็นเซอร์ตรวจจับเมื่อวัตถุผ่าน
        sensorPort: 12876,
        cameraServer: 'http://192.168.204.63/capture', // ดาวน์โหลดรูปภาพวัตถุที่ผ่านกล้อง
        pcdServer: 'http://192.168.204.61/file_pcd_download.php', // ดาวน์โหลดไฟล์ pcd (Modal 3D)
    }

    let result = await SettingDeviceService.getAll()
    console.log('ThirdPartyCentral', result.length);
    if (result.length == 0) {
        SettingDeviceService.add(doc)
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

const startDailyReportingSummary = () => {
    const task = cron.schedule('10 0 * * *', () => {
        ReportDailySummaryService.materializePreviousClosedDay()
            .then((result) => console.log('Daily reporting summary complete', result))
            .catch((error) => console.error('Daily reporting summary failed', error));
    }, { scheduled: false, timezone: "Asia/Bangkok" });
    task.start();
};


const startServer = async () => {
    setUpParkingStats().then(() => {
        getSensorData()
        startDailyReportingSummary()
        console.log('InitialFeature success');

    }).catch((err) => {
        console.log('InitialFeature Error', err);

    })
}


export const InitialFeature = {
    startServer: startServer,
}
