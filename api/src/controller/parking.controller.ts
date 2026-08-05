import { Response, Request } from "express";
import Joi from "joi";

import { HandleErrorTemplate, ResponseTemplate } from "../common/server-respons";
import { ParkStats } from "../model/parking-stats.model";
import { ParkingStatsService } from "../service/parking-stats.service";
import { ParkingStatsSchema } from "../validator/parking-stats.validate";

const getAll = async (req: Request, res: Response) => {
    const params = { name: req.query.name };
    const validate = await Joi.validate(params, ParkingStatsSchema.SearchSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ParkingStatsService.getAll(params.name);

        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const get = async (req: Request, res: Response) => {
    const doc: ParkStats = req.query;
    const validate = await Joi.validate(doc, ParkingStatsSchema.GetSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ParkingStatsService.get(doc._id);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const getFirst = async (_req: Request, res: Response) => {

    try {
        const result = await ParkingStatsService.getFirst()
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const add = async (req: Request, res: Response) => {
    const doc: ParkStats = req.body;
    const validate = await Joi.validate(doc, ParkingStatsSchema.AddSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ParkingStatsService.add(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const update = async (req: Request, res: Response) => {
    const doc: ParkStats = req.body;
    const validate = await Joi.validate(doc, ParkingStatsSchema.UpdateSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ParkingStatsService.update(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const remove = async (req: Request, res: Response) => {
    const doc: ParkStats = req.query;
    const validate = await Joi.validate(doc, ParkingStatsSchema.RemoveSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ParkingStatsService.remove(doc._id);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const updateStatus = async (req: Request, res: Response) => {
    const doc: ParkStats = req.body;
    const validate = Joi.validate(doc, ParkingStatsSchema.UpdateSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ParkingStatsService.updateStatus(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const ParkingController = {
    getAll: getAll,
    get: get,
    getFirst: getFirst,
    add: add,
    update: update,
    remove: remove,
    updateStatus:updateStatus
}
