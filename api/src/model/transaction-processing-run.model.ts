import mongoose from 'mongoose';

const ProcessingStageSchema = new mongoose.Schema({
    name: { type: String, required: true },
    at: { type: Date, required: true, default: Date.now },
    durationMs: { type: Number },
    details: { type: mongoose.Schema.Types.Mixed },
}, { _id: false });

const TransactionProcessingRunSchema = new mongoose.Schema({
    processingKey: { type: String, required: true },
    eventKey: { type: String },
    transactionId: { type: mongoose.Schema.Types.ObjectId, ref: 'transaction_3ds' },
    transitId: { type: String, required: true },
    lane: { type: String, required: true },
    sensorServer: { type: String },
    pcdServer: { type: String },
    state: { type: String, required: true, default: 'processing' },
    currentStage: { type: String, default: 'queued' },
    queuedAt: { type: Date, required: true },
    startedAt: { type: Date },
    completedAt: { type: Date },
    retryCount: { type: Number, default: 0 },
    lastError: { type: String },
    stages: { type: [ProcessingStageSchema], default: [] },
    expiresAt: { type: Date, required: true },
}, { timestamps: true });

TransactionProcessingRunSchema.index({ processingKey: 1 }, { unique: true, name: 'uidx_processing_run_key' });
TransactionProcessingRunSchema.index({ state: 1, updatedAt: -1 }, { name: 'idx_processing_run_state_time' });
TransactionProcessingRunSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_processing_runs' });

export const TransactionProcessingRunModel = mongoose.model('transaction_processing_run', TransactionProcessingRunSchema);
