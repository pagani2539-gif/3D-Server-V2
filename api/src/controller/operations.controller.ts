import { Request, Response } from 'express';
import { HandleErrorTemplate, ResponseTemplate } from '../common/server-respons';
import { SensorOperationsService } from '../service/sensor-operations.service';
import { Transaction3DModel } from '../model/transaction-3d.model';

const getOverview = async (req: Request, res: Response) => {
    try {
        const limit = Number(req.query.limit || 100);
        return ResponseTemplate(res, 200, await SensorOperationsService.getOverview(limit));
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
};

const getSensorAnalytics = async (req: Request, res: Response) => {
    try {
        const hours = Math.max(1, Math.min(Number(req.query.hours || 24), 24 * 31));
        const from = new Date(Date.now() - hours * 60 * 60 * 1000);
        const rows: any[] = await Transaction3DModel.aggregate([
            { $match: { timestamp: { $gte: from } } },
            {
                $group: {
                    _id: '$lane',
                    transactions: { $sum: 1 },
                    averageSpeed: { $avg: '$speed' },
                    averageGap: { $avg: '$gap' },
                    averageHeadway: { $avg: '$headway' },
                    averageOccupancy: { $avg: '$occupancy' },
                    averageReflectivityIndex: { $avg: '$reflectivityIndex' },
                    averageAxleCount: { $avg: '$axleCount' },
                    wrongWayCandidates: { $sum: { $cond: ['$wrongWayCandidate', 1, 0] } },
                    sensorWrongWay: { $sum: { $cond: ['$sensorWrongWay', 1, 0] } },
                    stopAndGo: { $sum: { $cond: ['$stopAndGo', 1, 0] } },
                    heightAlarms: { $sum: { $cond: ['$heightAlarm', 1, 0] } },
                    withAxleCount: { $sum: { $cond: [{ $ne: [{ $type: '$axleCount' }, 'missing'] }, 1, 0] } },
                    latestAt: { $max: '$timestamp' },
                },
            },
            { $sort: { _id: 1 } },
        ]).exec();
        return ResponseTemplate(res, 200, {
            contractVersion: '3d-sensor-analytics.v1',
            from: from.toISOString(),
            to: new Date().toISOString(),
            hours,
            lanes: rows.map((row) => ({ lane: row._id, ...row, _id: undefined })),
        });
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
};

export const OperationsController = { getOverview, getSensorAnalytics };
