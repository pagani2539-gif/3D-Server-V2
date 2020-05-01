import mongoose from "mongoose";

export interface Transaction3D  {
    _id?:string,
    data3D?:any[],
    image: string,
    codeCar: string,
    provice: string,
    TypeCar: string,
    date: Date,
    time: Date,
    station: string,
    chanel: string,
    width: number,
    long: number,
    hight: number,
    timestamp:Date,
}

export const Transaction3DSchema = new mongoose.Schema({
    _id:mongoose.Schema.Types.ObjectId,
    data3D:{type:Array,default:[]},
    image: {type:String},
    codeCar: {type:String},
    provice: {type:String},
    TypeCar: {type:String},
    date: {type:Date,required:true,default:new Date},
    time: {type:Date,required:true,default:new Date},
    station: {type:String},
    chanel: {type:String},
    width: {type:Number},
    long: {type:Number},
    hight: {type:Number},
    timestamp: {type:Date,required:true,default:new Date},
})

export const Transaction3DModel = mongoose.model('transaction_3d',Transaction3DSchema);