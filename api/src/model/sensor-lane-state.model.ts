import mongoose from 'mongoose';

const SensorLaneStateSchema = new mongoose.Schema({
    key: { type: String, required: true },
    lane: { type: Number, required: true },
    sensorServer: { type: String, required: true },
    sensorPort: { type: Number },
    sensorId: { type: String },
    sensorType: { type: String },
    connectionStatus: { type: String, default: 'unknown' },
    connectedAt: { type: Date },
    disconnectedAt: { type: Date },
    lastHeartbeatAt: { type: Date },
    lastSensorStatusAt: { type: Date },
    lastTrafficStatusAt: { type: Date },
    lastTransitAt: { type: Date },
    lastEventType: { type: String },
    status: { type: String },
    alarms: { type: mongoose.Schema.Types.Mixed },
    photocellStatus: { type: String },
    tailgateMode: { type: String },
    trafficStatus: { type: String },
    averageSpeed: { type: Number },
    receivedEvents: { type: Number, default: 0 },
    discardedTransits: { type: Number, default: 0 },
    parseErrors: { type: Number, default: 0 },
}, { timestamps: true });

SensorLaneStateSchema.index({ key: 1 }, { unique: true, name: 'uidx_sensor_lane_state_key' });
SensorLaneStateSchema.index({ lane: 1 }, { name: 'idx_sensor_lane_state_lane' });

export const SensorLaneStateModel = mongoose.model('sensor_lane_state', SensorLaneStateSchema);
