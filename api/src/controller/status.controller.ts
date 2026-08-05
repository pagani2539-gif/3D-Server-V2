import { Response, Request } from "express";
import Joi from "joi";

import { HandleErrorTemplate, ResponseTemplate } from "../common/server-respons";
import { Setting } from "../model/setting.model";
import { StatusSchema } from "../validator/status.validate";
import { StatusService } from "../service/status.service";

const getAll = async (_req: Request, res: Response) => {
    try {
        const result = await StatusService.getAll();
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const get = async (req: Request, res: Response) => {
    const params = { id: req.query.id };
    const validate = await Joi.validate(params, StatusSchema.SearchSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await StatusService.get(params.id);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const getByParkingId = async (_req: Request, res: Response) => {
    try {
        const result = await StatusService.getByParkingId();
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const add = async (req: Request, res: Response) => {
    const doc: Setting = req.body;
    const validate = await Joi.validate(doc, StatusSchema.AddSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await StatusService.add(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const update = async (req: Request, res: Response) => {
    const doc: Setting = req.body;
    const validate = await Joi.validate(doc, StatusSchema.UpdateSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await StatusService.update(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const connect = async (req: Request, res: Response) => {
    const doc: Setting = req.body;
    const validate = await Joi.validate(doc, StatusSchema.UpdateSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await StatusService.connect(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const StatusController = {
    getAll: getAll,
    get: get,
    getByParkingId: getByParkingId,
    add: add,
    update: update,
    connect: connect,
}
