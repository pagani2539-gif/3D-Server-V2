import mongoose from "mongoose";

export interface ParkingTransaction  {
    _id?:string,
    sensorID: Number,
    // parkingBoxID:string,
    parkingBoxName:string,
    status: string,
    timestamp:Date,
}

export const ParkingTransactionSchema = new mongoose.Schema({
    id:mongoose.Schema.Types.ObjectId,
    sensorID: {type:Number,required:true},
    // parkingBoxID: {type:String,required:true},
    parkingBoxName: {type:String,required:true},
    status: {type:String,required:true},
    timestamp: {type:Date,required:true,default:new Date},
})

export const ParkingTransactionModel = mongoose.model('parking_transaction',ParkingTransactionSchema);