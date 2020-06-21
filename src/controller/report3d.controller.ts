import { Response, Request } from "express";
import Joi from "joi";

import { HandleErrorTemplate, ResponseTemplate } from "../common/server-respons";
import { Report3D } from "../model/report3d.model";
import { ReportSchema } from "../validator/report.validate";
import { Report3DService } from "../service/report3d.service";

const getTransaction = async (req: Request, res: Response) => {
    const doc = req.body;
    const validate = await Joi.validate(doc, ReportSchema.TransactionSchema3D).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await Report3DService.getTransaction(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const postTransactionTemp = async (req: Request, res: Response) => {
    const doc: Report3D = req.body;
    const validate = await Joi.validate(doc, ReportSchema.TransactionSchema3D).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await Report3DService.postTransactionTemp(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const getTransactionByType = async (req: Request, res: Response) => {
    const doc = req.body;
    const validate = await Joi.validate(doc, ReportSchema.TransactionSchema3D).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await Report3DService.getCountTransactionByType(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const getTransactionSummary = async (req: Request, res: Response) => {
    const doc = req.body;
    const validate = await Joi.validate(doc, ReportSchema.TransactionSchema3D).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await Report3DService.getTransactionSummary(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const Report3DController = {
    getTransaction: getTransaction,
    postTransactionTemp: postTransactionTemp,
    getTransactionByType: getTransactionByType,
    getTransactionSummary: getTransactionSummary,
}