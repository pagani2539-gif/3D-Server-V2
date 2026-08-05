import { Request, Response } from 'express';
import { HandleErrorTemplate, ResponseTemplate } from '../common/server-respons';
import { OverviewTransactionLinkModel } from '../model/overview-transaction-link.model';
import { CameraSnapshotService } from '../service/camera-snapshot.service';

const latest = async (req: Request, res: Response) => {
    try {
        const limit = Math.max(1, Math.min(5000, Number(req.query.limit) || 50));
        const query: any = {};
        if (req.query.lane !== undefined && req.query.lane !== '') query.lane = Number(req.query.lane);
        if (req.query.since) {
            const since = new Date(String(req.query.since));
            if (!Number.isNaN(since.getTime())) query.stamp = { $gte: since };
        }
        const records: any[] = await OverviewTransactionLinkModel.find(query).sort({ stamp: -1 }).limit(limit).lean();
        const result = records.map(record => ({
            transactionId: record.transactionId,
            lane: record.lane,
            stamp: record.stamp,
            pathOverviewImage: record.pathOverviewImage,
        }));
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const capabilities = async (_req: Request, res: Response) => {
    try {
        return ResponseTemplate(res, 200, CameraSnapshotService.getLaneCapabilities());
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const OverviewSnapshotController = { latest: latest, capabilities: capabilities };
