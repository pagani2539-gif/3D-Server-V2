import mongoose from "mongoose";

export interface Sensor {
    status: string,
    lastSeen: string,
    lat: number,
    REF: number,
    ID: number,
    uptime: string,
    idx: number,
    occ: number,
    lon: number,
    disconnectedStatus: number,
    amrx: string,
    amry: string,
    amrz: string,
    cal: string,
    veryLastSeen: string,
    box:any[]
}

export interface SensorData {
    lastUpdate: string,
    data: Sensor[],
}

export const BoxSchema = new mongoose.Schema({
    id: mongoose.Schema.Types.ObjectId,
    index: { type: Number, required: true, default: 0 },
    name: { type: String, required: true, default: "" },
    sensorID: { type: Number, required: true, default: 0 },
    updateData: { type: Date, required: true, default: new Date },
    status: { type: String, required: true, default: "empty" }, 
})

BoxSchema.pre('update',(next)=>{
    console.log('BoxSchema')    
    next()
})

export const SensorSchema = new mongoose.Schema({
    status: { type: String ,required: true},
    // lastSeen: { type: String },
    // lat: { type: Number },
    // REF: { type: Number },
    ID: { type: Number ,required: true},
    // uptime: { type: String },
    // idx: { type: Number },
    // occ: { type: Number },
    // lon: { type: Number, },
    disconnectedStatus: { type: Number ,required: true},
    // amrx: { type: String },
    // amry: { type: String },
    // amrz: { type: String },
    // cal: { type: String },
    // veryLastSeen: { type: String },
    box: [BoxSchema]
})

export const SensorDataSchema = new mongoose.Schema({
    lastUpdate: { type: String, required: true }
})

export const SensorDataModel = mongoose.model('SensorData', SensorDataSchema);
export const SensorModel = mongoose.model('Sensor', SensorSchema);