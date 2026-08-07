import mongoose from "mongoose";

export interface SettingDevice {
    _id?: string,
    lane: number,
    sensorServer: string, // เซ็นเซอร์ตรวจจับเมื่อวัตถุผ่าน
    sensorPort: number,
    cameraServer: string, // ดาวน์โหลดรูปภาพวัตถุที่ผ่านกล้อง
    overviewEnabled?: boolean,
    overviewCameraServer?: string,
    overviewSnapshotDelayMs?: number,
    pcdServer: string, // ดาวน์โหลดไฟล์ pcd (Modal 3D)
    class_id:string[],
    detailed_class_code?:string[],
    expected_direction?:string,
}

export const SettingDeviceSchema = new mongoose.Schema({
    id: mongoose.Schema.Types.ObjectId,
    lane: { type: Number, required: true },
    sensorServer: { type: String, required: true },
    sensorPort: { type: Number, required: true },
    cameraServer: { type: String, required: true },
    overviewEnabled: { type: Boolean },
    overviewCameraServer: { type: String },
    overviewSnapshotDelayMs: { type: Number },
    pcdServer: { type: String, required: true },
    class_id: { type: Array },
    detailed_class_code: { type: Array },
    expected_direction: { type: String },
})

export const SettingDeviceModel = mongoose.model('setting-device', SettingDeviceSchema);
