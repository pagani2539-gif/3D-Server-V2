import mongoose from "mongoose";

export interface ParkingRow {
    _id?: string,
    parkingID?: string,
    name: string,
    empty: number
    parking: number
    reserve: number
    disconnect: number
}

export const ParkingRowSchema = new mongoose.Schema({
    id:mongoose.Schema.Types.ObjectId,
    parkingID:{type:mongoose.Schema.Types.ObjectId,ref:'parking_stats',required:true},
    name: {type:String,required:true},
    empty: {type:Number,default:0},
    parking: {type:Number,default:0},
    reserve: {type:Number,default:0},
    disconnect: {type:Number,default:0},
})

export const ParkingRowModel = mongoose.model('parking_row',ParkingRowSchema);