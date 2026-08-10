import mongoose from "mongoose";

export interface StationConfig {
    _id?: string,
    key: string,
    code: string,
    name: string,
    ip?: string,
}

export const StationConfigSchema = new mongoose.Schema({
    key: { type: String, required: true, unique: true, default: 'default' },
    code: { type: String, required: true, default: '01' },
    name: { type: String, required: true, default: '3D Station' },
    ip: { type: String, default: '' },
});

export const StationConfigModel = mongoose.model('station_config', StationConfigSchema);
