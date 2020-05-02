import mongoose from "mongoose";

export interface Transaction3D {
    _id?: string,
    pathPCD?: string,
    pathImage: string,
    license_plate: string,
    province: string,
    typeCar: string,
    station: string,
    lane: string,
    width: number,
    long: number,
    hight: number,
    stamp: Date,
    timestamp: Date,
}

export const Transaction3DSchema = new mongoose.Schema({
    _id: mongoose.Schema.Types.ObjectId,
    pathPCD: { type: String },
    pathImage: { type: String },
    license_plate: { type: String },
    province: { type: String },
    typeCar: { type: String },
    station: { type: String },
    lane: { type: String },
    width: { type: Number },
    long: { type: Number },
    hight: { type: Number },
    timestamp: { type: Date, required: true, default: new Date },
})

export const Transaction3DModel = mongoose.model('transaction_3d', Transaction3DSchema);