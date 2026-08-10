import mongoose from "mongoose";

export interface Transaction3D  {
    _id?: string,
    eventKey?: string,
    id_vehicle:String,
    pathPCD: string,
    pathPCDImage: string,
    pathImage?: string,
    pathImageCrop?: string,
    overviewExpected?: boolean,
    license_plate?: string,
    province?: string,
    typeCar?: string,
    sourceClassification?: string,
    sourceClassName?: string,
    pcdClassCmk?: string,
    pcdClassName?: string,
    detailedClassCode?: string,
    detailedClassName?: string,
    detailedClassNameTh?: string,
    detailedClassGroup?: string,
    sourceDirection?: string,
    pcdDirection?: string,
    expectedDirection?: string,
    directionStatus?: string,
    wrongWayCandidate?: boolean,
    station?: string,
    stationId?: string,
    stationIp?: string,
    lane: string,
    speed?: number,
    width: number,
    long: number,
    hight: number,
    stamp: Date,
    timestamp?: Date,
    gap?: number,
    headway?: number,
    occupancy?: number,
    reflectivityIndex?: number,
    reflectivityPosition?: number,
    sensorPosition?: string,
    sensorWrongWay?: boolean,
    stopAndGo?: boolean,
    heightAlarm?: boolean,
    axleCount?: number,
    sensorAttributes?: { [key: string]: string },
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
    eventKey: { type: String, select: false },
    id_vehicle:{type:String},
    pathPCD: { type: String },
    pathPCDImage: { type: String },
    pathImage: { type: String },
    pathImageCrop: { type: String },
    // Internal snapshot of the runtime lane capability. Keeping this excluded
    // from normal queries preserves the legacy HTTP and Socket.IO payloads.
    overviewExpected: { type: Boolean, select: false },
    license_plate: { type: String },
    province: { type: String },
    typeCar: { type: String },
    sourceClassification: { type: String },
    sourceClassName: { type: String },
    pcdClassCmk: { type: String },
    pcdClassName: { type: String },
    detailedClassCode: { type: String },
    detailedClassName: { type: String },
    detailedClassNameTh: { type: String },
    detailedClassGroup: { type: String },
    sourceDirection: { type: String },
    pcdDirection: { type: String },
    expectedDirection: { type: String },
    directionStatus: { type: String },
    wrongWayCandidate: { type: Boolean },
    station: { type: String },
    stationId: { type: String },
    stationIp: { type: String },
    lane: { type: Number },
    speed: { type: Number },
    width: { type: Number },
    long: { type: Number },
    hight: { type: Number },
    gap: { type: Number },
    headway: { type: Number },
    occupancy: { type: Number },
    reflectivityIndex: { type: Number },
    reflectivityPosition: { type: Number },
    sensorPosition: { type: String },
    sensorWrongWay: { type: Boolean },
    stopAndGo: { type: Boolean },
    heightAlarm: { type: Boolean },
    axleCount: { type: Number },
    sensorAttributes: { type: mongoose.Schema.Types.Mixed, select: false },
    stamp: { type: Date, required: true, default: new Date },
    timestamp: { type: Date, required: true, default: new Date,index: true  },
})

// Report queries commonly constrain Lane/type and sort within a time window.
// Keep the existing timestamp index for all-lane queries and add these
// verified compound indexes for the filtered report paths.
Transaction3DSchema.index({ lane: 1, timestamp: -1 });
Transaction3DSchema.index({ typeCar: 1, timestamp: -1 });
Transaction3DSchema.index({ eventKey: 1 }, { unique: true, sparse: true, name: 'uidx_transaction_event_key', background: true });

export const Transaction3DModel = mongoose.model('transaction_3ds',Transaction3DSchema);

