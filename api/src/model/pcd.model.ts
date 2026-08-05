import mongoose from "mongoose";

export interface PCD {
    _id?:string,
    id:String,
    filename:string,
    path:string,
    fullpath:string,
    stamp:Date,
    lane:string,
    pcdClassId?:string,
    pcdClassCmk?:string,
    pcdClassName?:string,
    pcdDirection?:string,
}


export const PCDSchema = new mongoose.Schema({
    _id:mongoose.Schema.Types.ObjectId,
    id:{type:String},
    filename:{type:String},
    path:{type:String},
    fullpath:{type:String},
    stamp: {type:Date,default:new Date},
    lane:{type:String},
    pcdClassId:{type:String},
    pcdClassCmk:{type:String},
    pcdClassName:{type:String},
    pcdDirection:{type:String},
})

// Supports the processing lookup:
// findOne({ id, lane }).sort({ stamp: -1 })
// Build in the background to reduce impact when this schema is deployed to an
// existing production collection.
PCDSchema.index(
    { id: 1, lane: 1, stamp: -1 },
    { name: 'idx_pcd_id_lane_stamp', background: true }
);

export const PCDModel = mongoose.model('pcd',PCDSchema);
