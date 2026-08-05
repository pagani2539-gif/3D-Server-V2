import mongoose from "mongoose";

export interface ParkingBox {
    _id?: string
    rowID:string,
    name: string
    sensorID: number
    status: string          // empty,parking,reseve,disconnect
}

const ParkingBoxSchema = new mongoose.Schema({
    id: mongoose.Schema.Types.ObjectId,
    rowID: {type:mongoose.Schema.Types.ObjectId,ref:'parking_row',required:true},
    name: { type: String, required: true},
    sensorID: { type: Number, required: true},
    status: { type: String, required: true, default: "empty" }, 
})
export const ParkingBoxModel = mongoose.model('parking_box',ParkingBoxSchema);