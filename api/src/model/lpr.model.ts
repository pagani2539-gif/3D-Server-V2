import mongoose from "mongoose";

export interface LPR {
    _id?:string,
    id:String,
    filename:string,
    path:string,
    fullpath:string,
    overviewFullpath?:string,
    stamp:Date,
    lane:string,
}


export const LPRSchema = new mongoose.Schema({
    _id:mongoose.Schema.Types.ObjectId,
    id:{type:String},
    filename:{type:String},
    path:{type:String},
    fullpath:{type:String},
    overviewFullpath:{type:String},
    stamp: {type:Date,default:new Date},
    lane:{type:String},
})

export const LPRModel = mongoose.model('lpr',LPRSchema);
