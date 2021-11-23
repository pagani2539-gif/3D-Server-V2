import mongoose from "mongoose";

export interface Transaction3D  {
    _id?: string,
    id_vehicle:String,
    pathPCD: string,
    pathPCDImage: string,
    pathImage?: string,
    license_plate?: string,
    province?: string,
    typeCar?: string,
    station?: string,
    stationId?: string,
    stationIp?: string,
    lane: string,
    width: number,
    long: number,
    hight: number,
    stamp: Date,
    timestamp?: Date,
}

export interface Sensor3D  {
    _id?:string,
    $:{
        id: string,
        type: string,
    },
    transit_begin: TransitBegin[],
    transit_end:TransitEnd[]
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
    id: mongoose.Schema.Types.ObjectId,
    id_vehicle:{type:String},
    pathPCD: { type: String },
    pathPCDImage: { type: String },
    pathImage: { type: String },
    license_plate: { type: String },
    province: { type: String },
    typeCar: { type: String },
    station: { type: String },
    stationId: { type: String },
    stationIp: { type: String },
    lane: { type: Number },
    width: { type: Number },
    long: { type: Number },
    hight: { type: Number },
    stamp: { type: Date, required: true, default: new Date },
    timestamp: { type: Date, required: true, default: new Date,index: true  },
})

export const Transaction3DModel = mongoose.model('transaction_3ds',Transaction3DSchema);

