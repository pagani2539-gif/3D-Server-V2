import mongoose from "mongoose";
import { StationConfigModel } from "../model/station-config.model";

const DEFAULT_KEY = 'default';

const fallbackStation = () => ({
    key: DEFAULT_KEY,
    code: String(process.env.STATION_CODE || '01').trim(),
    name: String(process.env.STATION_NAME || '3D Station').trim(),
    ip: String(process.env.STATION_IP || '').trim(),
});

const readLegacyStation = async () => {
    try {
        const connection: any = mongoose.connection;
        if (!connection.db) return undefined;
        const legacy = await connection.db.collection('parking_stats').findOne({});
        if (!legacy) return undefined;
        return {
            key: DEFAULT_KEY,
            code: String(legacy.code || fallbackStation().code).trim(),
            name: String(legacy.name || fallbackStation().name).trim(),
            ip: String(legacy.ip || '').trim(),
        };
    } catch (error) {
        console.log('[station-config]', JSON.stringify({
            timestamp: new Date().toISOString(),
            stage: 'legacy_read_skipped',
            error: error instanceof Error ? error.message : String(error),
        }));
        return undefined;
    }
};

const ensure = async () => {
    const existing = await StationConfigModel.findOne({ key: DEFAULT_KEY });
    if (existing) return existing;
    const initial = await readLegacyStation() || fallbackStation();
    const station = await StationConfigModel.findOneAndUpdate(
        { key: DEFAULT_KEY },
        { $setOnInsert: initial },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    console.log('[station-config]', JSON.stringify({
        timestamp: new Date().toISOString(),
        stage: 'initialized',
        source: initial.name === fallbackStation().name && initial.code === fallbackStation().code ? 'environment_or_default' : 'legacy_parking_stats',
    }));
    return station;
};

const get = async () => ensure();

const update = async (doc: any) => {
    const value = {
        code: String(doc.code || '').trim(),
        name: String(doc.name || '').trim(),
        ip: String(doc.ip || '').trim(),
    };
    return StationConfigModel.findOneAndUpdate(
        { key: DEFAULT_KEY },
        { $set: value, $setOnInsert: { key: DEFAULT_KEY } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );
};

export const StationConfigService = { ensure, get, update };
