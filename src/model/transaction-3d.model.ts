import mongoose from "mongoose";

export interface Transaction3D  {
    _id?:string,
    $:{
        id: string,
        type: string,
    },
    transit_begin: TransitBegin,
    transit_end:TransitEnd
}

export interface TransitBegin {
    $:{
        id: string,
        lane: string,
        lane_id: string,
        time_iso: string,
        time_iso_ms: string,
        speed: string,
    },
}

export interface TransitEnd {
    $:{
        id: string,
        lane: string,
        lane_id: string,
        time_iso: string,
        time_iso_ms: string,
        speed: string,
        height: string,
        width: string,
        length: string,
        refl_idx: string,
        refl_pos: string,
        gap: string,
        headway: string,
        occupancy: string,
        classification: string,
        class_id: string,
        class_name: string,
        position: string,
        direction: string,
    }
}

export const Transaction3DSchema = new mongoose.Schema({
    _id:mongoose.Schema.Types.ObjectId,
    $:{type:Object},
    transit_begin: {type:Array},
    transit_end: {type:Array},
})

export const Transaction3DModel = mongoose.model('transaction_3d',Transaction3DSchema);

