import mongoose from "mongoose";
import { ParkingSetting } from "../constant/parking-setting";

export interface SettingDevice {
    _id?: string,
    lane: number,
    sensorServer: string, // เซ็นเซอร์ตรวจจับเมื่อวัตถุผ่าน
    sensorPort: number,
    cameraServer: string, // ดาวน์โหลดรูปภาพวัตถุที่ผ่านกล้อง
    pcdServer: string, // ดาวน์โหลดไฟล์ pcd (Modal 3D)
    class_id:string[],
}

export const SettingDeviceSchema = new mongoose.Schema({
    id: mongoose.Schema.Types.ObjectId,
    lane: { type: Number, required: true, default: 1 },
    sensorServer: { type: String, required: true, default: '192.168.204.61' },
    sensorPort: { type: Number, required: true, default: 12876 },
    cameraServer: { type: String, required: true, default: 'http://192.168.204.63/capture' },
    pcdServer: { type: String, required: true, default: 'http://192.168.204.61/file_pcd_download.php' },
    class_id: { type: Array, default: ['0','1','2','3','4','5','6','7','8','9'] },
})

export const SettingDeviceModel = mongoose.model('setting-device', SettingDeviceSchema);