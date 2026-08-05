import mongoose from "mongoose";

export interface Sensor3DConfig {
    lane: number,
    sensorServer: string, // เซ็นเซอร์ตรวจจับเมื่อวัตถุผ่าน
    sensorPort: number, // เซ็นเซอร์ตรวจจับเมื่อวัตถุผ่าน
    cameraServer: string, // ดาวน์โหลดรูปภาพวัตถุที่ผ่านกล้อง
    overviewEnabled?: boolean,
    overviewCameraServer?: string,
    overviewSnapshotDelayMs?: number,
    pcdServer: string, // ดาวน์โหลดรูปภาพวัตถุที่ผ่านกล้อง
    class_id:string[],
    detailed_class_code?:string[],
    expected_direction?:string,
}

export const TransitSchema = new mongoose.Schema({
    _id:mongoose.Schema.Types.ObjectId,
    transit: {type:Boolean,required:true,default:false},
    timestamp: {type:Date,required:true,default:new Date},
})

export const TransitModel = mongoose.model('transit',TransitSchema);
