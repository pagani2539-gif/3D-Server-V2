import mongoose from "mongoose";

export interface ParkStats {
    _id?:string
    code:string,
    status?:Boolean,
    name:string,
    ip?:string,
    proviceCode?:string,
    empty: number
    parking: number
    reserve: number
    disconnect: number,
    timeUpdateData:Date,
}


export const ParkingSchema = new mongoose.Schema({
    id:mongoose.Schema.Types.ObjectId,
    code: {type:String,default:""},
    status: {type:Boolean,default:true},
    name: {type:String,default:""},
    ip: {type:String,default:""},
    proviceCode: {type:String,default:null},
    empty: {type:Number,default:0},
    parking: {type:Number,default:0},
    reserve: {type:Number,default:0},
    disconnect: {type:Number,default:0},
    timeUpdateData: {type:Date,default:new Date},
})

export const ParkingModel = mongoose.model('parking_stats',ParkingSchema);