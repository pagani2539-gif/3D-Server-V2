import { Response, Request } from "express";
import Joi from "joi";

import { HandleErrorTemplate, ResponseTemplate } from "../common/server-respons";
import { Report } from "../model/report.model";
import { ReportSchema } from "../validator/report.validate";
import { ReportService } from "../service/report.service";

const getTransaction = async (req: Request, res: Response) => {
    const doc = req.query;
    const validate = await Joi.validate(doc, ReportSchema.TransactionSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ReportService.getTransaction(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const getCountTransaction = async (req: Request, res: Response) => {
    const doc = req.body;
    const validate = await Joi.validate(doc, ReportSchema.TransactionCountSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ReportService.getCountTransaction(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const postTransaction = async (req: Request, res: Response) => {
    const doc: Report = req.body;
    const validate = await Joi.validate(req.body, ReportSchema.TransactionSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ReportService.postTransaction(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const postTransactionTemp = async (req: Request, res: Response) => {
    const doc: Report = req.body;
    const validate = await Joi.validate(doc, ReportSchema.TransactionSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ReportService.postTransactionTemp(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const ReportController = {
    getTransaction: getTransaction,
    getCountTransaction: getCountTransaction,
    postTransaction: postTransaction,
    postTransactionTemp: postTransactionTemp
}