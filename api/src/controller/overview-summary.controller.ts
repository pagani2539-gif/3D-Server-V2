import { Request, Response } from 'express';
import Joi from 'joi';
import { HandleErrorTemplate, ResponseTemplate } from '../common/server-respons';
import { ReportSchema } from '../validator/report.validate';
import { OverviewSummaryService } from '../service/overview-summary.service';

const getOverviewSummary = async (req: Request, res: Response) => {
    const doc = req.body || {};
    const validate = await Joi.validate(doc, ReportSchema.TransactionSchema3D).error;
    if (validate) return HandleErrorTemplate(res, 400, validate.message);

    try {
        const result = await OverviewSummaryService.getOverviewSummary(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
};

const getOverviewDashboardSummary = async (req: Request, res: Response) => {
    const doc = req.body || {};
    const validate = await Joi.validate(doc, ReportSchema.TransactionSchema3D).error;
    if (validate) return HandleErrorTemplate(res, 400, validate.message);

    try {
        const result = await OverviewSummaryService.getOverviewDashboardSummary(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
};

export const OverviewSummaryController = {
    getOverviewSummary,
    getOverviewDashboardSummary,
};
