import mongoose from "mongoose";

export interface LPR {
    _id?:string,
    eventKey?:string,
    id:String,
    filename:string,
    path:string,
    fullpath:string,
    overviewFullpath?:string,
    status?:string,
    discardedAt?:Date,
    stamp:Date,
    lane:string,
}


export const LPRSchema = new mongoose.Schema({
    _id:mongoose.Schema.Types.ObjectId,
    eventKey:{type:String,select:false},
    id:{type:String},
    filename:{type:String},
    path:{type:String},
    fullpath:{type:String},
    overviewFullpath:{type:String},
    status:{type:String,default:'active'},
    discardedAt:{type:Date},
    stamp: {type:Date,default:new Date},
    lane:{type:String},
})

LPRSchema.index({ id: 1, lane: 1, stamp: -1 }, { name: 'idx_lpr_id_lane_stamp', background: true });
LPRSchema.index({ eventKey: 1 }, { unique: true, sparse: true, name: 'uidx_lpr_event_key', background: true });

export const LPRModel = mongoose.model('lpr',LPRSchema);
