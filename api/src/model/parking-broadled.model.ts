import mongoose from "mongoose";

export interface ParkingLED {
    _id?:string,
    parkingID?: string,
    idBroad: string,    // 01,02
    baudRate: number,   // 9600
    port:string,        // COM1,COM2,COM3,COM4,COM5
    chanelLED:number[],
}

export const ParkingLEDSchema = new mongoose.Schema({
    id:mongoose.Schema.Types.ObjectId,
    parkingID:{type:mongoose.Schema.Types.ObjectId,ref:'parking_stats',required:true},
    idBroad: {type:String,required:true,default:"02"},
    baudRate: {type:Number,required:true,default:9600},
    port: {type:String,required:true,default:'COM1'},
    chanelLED: {type:Array,default:[0,0,0,0,0,0]}
})

export const ParkingLEDModel = mongoose.model('parking_broadled',ParkingLEDSchema);