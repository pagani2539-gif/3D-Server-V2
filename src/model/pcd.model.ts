import mongoose from "mongoose";

export interface PCD {
    _id?:string,
    id:String,
    filename:string,
    path:string,
    fullpath:string,
    stamp:Date,
    lane:string,
}


export const PCDSchema = new mongoose.Schema({
    _id:mongoose.Schema.Types.ObjectId,
    id:{type:String},
    filename:{type:String},
    path:{type:String},
    fullpath:{type:String},
    stamp: {type:Date,default:new Date},
    lane:{type:String},
})

export const PCDModel = mongoose.model('pcd',PCDSchema);