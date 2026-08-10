import mongoose from 'mongoose';

const SensorOperationalEventSchema = new mongoose.Schema({
    eventType: { type: String, required: true },
    severity: { type: String, required: true, default: 'info' },
    lane: { type: Number },
    sensorServer: { type: String },
    sensorId: { type: String },
    transitId: { type: String },
    occurredAt: { type: Date, required: true, default: Date.now },
    details: { type: mongoose.Schema.Types.Mixed },
    expiresAt: { type: Date, required: true },
}, { timestamps: true });

SensorOperationalEventSchema.index({ occurredAt: -1 }, { name: 'idx_sensor_operational_occurred_at' });
SensorOperationalEventSchema.index({ lane: 1, occurredAt: -1 }, { name: 'idx_sensor_operational_lane_time' });
SensorOperationalEventSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_sensor_operational_events' });

export const SensorOperationalEventModel = mongoose.model('sensor_operational_event', SensorOperationalEventSchema);
