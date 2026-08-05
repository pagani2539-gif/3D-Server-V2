import { Request, Response } from 'express';
import { HandleErrorTemplate, ResponseTemplate } from '../common/server-respons';
import { Report3DQuery, Report3DQueryService } from '../service/report3d-query.service';

const datePattern = /^\d{2}-\d{2}-\d{4}\s\d{2}:\d{2}$/;

const validateQuery = (doc: any) => {
    if (!doc || !datePattern.test(String(doc.startDate || '')) || !datePattern.test(String(doc.stopDate || ''))) {
        return 'startDate and stopDate must use DD-MM-YYYY HH:mm';
    }
    if (doc.lane !== undefined && doc.lane !== null && doc.lane !== '' && !Number.isFinite(Number(doc.lane))) {
        return 'lane must be a number';
    }
    if (doc.page !== undefined && (!Number.isFinite(Number(doc.page)) || Number(doc.page) < 1)) {
        return 'page must be a positive number';
    }
    if (doc.pageSize !== undefined && (!Number.isFinite(Number(doc.pageSize)) || Number(doc.pageSize) < 1 || Number(doc.pageSize) > 200)) {
        return 'pageSize must be between 1 and 200';
    }
    if (doc.groupBy !== undefined && ['hour', 'day', 'month'].indexOf(String(doc.groupBy)) < 0) {
        return 'groupBy must be hour, day, or month';
    }
    if (doc.measurementStatus !== undefined && ['complete', 'zero', 'missing', 'invalid', 'incomplete'].indexOf(String(doc.measurementStatus)) < 0) {
        return 'measurementStatus is invalid';
    }
    if (doc.comparePrevious !== undefined && typeof doc.comparePrevious !== 'boolean') {
        return 'comparePrevious must be boolean';
    }
    if (doc.asOf !== undefined && !Number.isFinite(new Date(String(doc.asOf)).getTime())) {
        return 'asOf must be an ISO date-time';
    }
    return null;
};

const getSummary = async (req: Request, res: Response) => {
    const doc: Report3DQuery = req.body;
    const validationError = validateQuery(doc);
    if (validationError) return HandleErrorTemplate(res, 400, validationError);
    try {
        return ResponseTemplate(res, 200, await Report3DQueryService.getSummary(doc));
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
};

const getTransactions = async (req: Request, res: Response) => {
    const doc: Report3DQuery = req.body;
    const validationError = validateQuery(doc);
    if (validationError) return HandleErrorTemplate(res, 400, validationError);
    try {
        return ResponseTemplate(res, 200, await Report3DQueryService.getTransactions(doc));
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
};

const getVehicleClassSummary = async (req: Request, res: Response) => {
    const doc: Report3DQuery = req.body;
    const validationError = validateQuery(doc);
    if (validationError) return HandleErrorTemplate(res, 400, validationError);
    try {
        return ResponseTemplate(res, 200, await Report3DQueryService.getVehicleClassSummary(doc));
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
};

const getMeasurementStatistics = async (req: Request, res: Response) => {
    const doc: Report3DQuery = req.body;
    const validationError = validateQuery(doc);
    if (validationError) return HandleErrorTemplate(res, 400, validationError);
    try {
        return ResponseTemplate(res, 200, await Report3DQueryService.getMeasurementStatistics(doc));
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
};

const getMeasurementTransactions = async (req: Request, res: Response) => {
    const doc: Report3DQuery = req.body;
    const validationError = validateQuery(doc);
    if (validationError) return HandleErrorTemplate(res, 400, validationError);
    try {
        return ResponseTemplate(res, 200, await Report3DQueryService.getMeasurementTransactions(doc));
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
};

export const Report3DQueryController = { getSummary, getTransactions, getVehicleClassSummary, getMeasurementStatistics, getMeasurementTransactions };
