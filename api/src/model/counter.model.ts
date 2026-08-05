import mongoose from "mongoose";

export interface Counter {
    id?: string,
    sensorID: string,
    vehicle_type: string,
    stamp: string,
    direction: string,
}

export const CounterSchema = new mongoose.Schema({
    id: mongoose.Schema.Types.ObjectId,
    sensorID: { type: String, default: null },     // sensor
    vehicle_type: { type: String, required: true }, // type car
    direction: { type: String, required: true },    // in/out
    stamp: { type: Date, default: new Date },
})

export const CounterModel = mongoose.model('Counter', CounterSchema);
