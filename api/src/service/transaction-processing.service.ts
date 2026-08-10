import { TransactionProcessingRunModel } from '../model/transaction-processing-run.model';

const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const expiration = () => new Date(Date.now() + RETENTION_MS);

const begin = async (data: { processingKey: string, transitId: string, lane: string, sensorServer: string, pcdServer: string, queuedAt: Date }) => {
    await TransactionProcessingRunModel.updateOne(
        { processingKey: data.processingKey },
        {
            $setOnInsert: { ...data, state: 'processing', currentStage: 'queued', expiresAt: expiration() },
            $push: { stages: { name: 'queued', at: data.queuedAt } },
        },
        { upsert: true }
    ).exec();
};

const stage = async (processingKey: string, name: string, details: any = {}, state?: string) => {
    const set: any = { currentStage: name, expiresAt: expiration() };
    if (state) set.state = state;
    if (name === 'started') set.startedAt = new Date();
    await TransactionProcessingRunModel.updateOne(
        { processingKey },
        { $set: set, $push: { stages: { name, at: new Date(), details } } }
    ).exec();
};

const awaitingPCD = async (processingKey: string, eventKey: string, transactionId: any) => {
    await TransactionProcessingRunModel.updateOne(
        { processingKey },
        {
            $set: { eventKey, transactionId, state: 'awaiting_pcd', currentStage: 'pcd_backfill_queued', expiresAt: expiration() },
            $push: { stages: { name: 'pcd_backfill_queued', at: new Date() } },
        }
    ).exec();
};

const completed = async (processingKey: string, transactionId: any, eventKey?: string) => {
    await TransactionProcessingRunModel.updateOne(
        { processingKey },
        {
            $set: { transactionId, eventKey, state: 'completed', currentStage: 'completed', completedAt: new Date(), lastError: null, expiresAt: expiration() },
            $push: { stages: { name: 'completed', at: new Date() } },
        }
    ).exec();
};

const failed = async (processingKey: string, error: any) => {
    await TransactionProcessingRunModel.updateOne(
        { processingKey },
        {
            $set: { state: 'failed', currentStage: 'failed', lastError: error instanceof Error ? error.message : String(error), expiresAt: expiration() },
            $push: { stages: { name: 'failed', at: new Date() } },
        }
    ).exec();
};

const retry = async (processingKey: string, error?: any) => {
    await TransactionProcessingRunModel.updateOne(
        { processingKey },
        {
            $set: { state: 'awaiting_pcd', currentStage: 'pcd_backfill_retry', lastError: error ? error instanceof Error ? error.message : String(error) : null, expiresAt: expiration() },
            $inc: { retryCount: 1 },
        }
    ).exec();
};

const pendingPCD = () => TransactionProcessingRunModel.find({ state: 'awaiting_pcd', transactionId: { $exists: true } })
    .sort({ updatedAt: 1 }).limit(1000).lean().exec();

export const TransactionProcessingService = { begin, stage, awaitingPCD, completed, failed, retry, pendingPCD };
