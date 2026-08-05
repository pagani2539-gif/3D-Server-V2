import mongoose from 'mongoose';

const OverviewTransactionLinkSchema = new mongoose.Schema({
    transactionId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true, index: true },
    sensorId: { type: String, required: true },
    lane: { type: Number, required: true },
    pathOverviewImage: { type: String, required: true },
    stamp: { type: Date, required: true },
});

export const OverviewTransactionLinkModel = mongoose.model('overview_transaction_link', OverviewTransactionLinkSchema);
