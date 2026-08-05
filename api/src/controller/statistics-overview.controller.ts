import { Request, Response } from 'express';
import { HandleErrorTemplate, ResponseTemplate } from '../common/server-respons';
import { Report3DQuery } from '../service/report3d-query.service';
import { StatisticsOverviewService } from '../service/statistics-overview.service';

const datePattern = /^\d{2}-\d{2}-\d{4}\s\d{2}:\d{2}$/;

const getStatisticsOverview = async (req: Request, res: Response) => {
    const doc: Report3DQuery = req.body || {};
    if (!datePattern.test(String(doc.startDate || '')) || !datePattern.test(String(doc.stopDate || ''))) {
        return HandleErrorTemplate(res, 400, 'startDate and stopDate must use DD-MM-YYYY HH:mm');
    }
    if (doc.asOf !== undefined && !Number.isFinite(new Date(String(doc.asOf)).getTime())) {
        return HandleErrorTemplate(res, 400, 'asOf must be an ISO date-time');
    }
    if (doc.lane !== undefined && doc.lane !== null && doc.lane !== '' && !Number.isFinite(Number(doc.lane))) {
        return HandleErrorTemplate(res, 400, 'lane must be a number');
    }
    if (doc.groupBy !== undefined && ['hour', 'day', 'month'].indexOf(String(doc.groupBy)) < 0) {
        return HandleErrorTemplate(res, 400, 'groupBy must be hour, day, or month');
    }
    try {
        return ResponseTemplate(res, 200, await StatisticsOverviewService.getStatisticsOverview(doc));
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
};

export const StatisticsOverviewController = { getStatisticsOverview };
