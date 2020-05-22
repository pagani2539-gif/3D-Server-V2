import mongoose from "mongoose";

export interface LPR {
    _id?:string,
    filename:string,
    path:string,
    fullpath:string,
    stamp:Date,
    lane:string,
}


export const LPRSchema = new mongoose.Schema({
    _id:mongoose.Schema.Types.ObjectId,
    filename:{type:String},
    path:{type:String},
    fullpath:{type:String},
    stamp: {type:Date,default:new Date},
    lane:{type:String},
})

export const LPRModel = mongoose.model('lpr',LPRSchema);