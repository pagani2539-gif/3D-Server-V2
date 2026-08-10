import { Request, Response } from "express";
import Joi from "joi";
import { HandleErrorTemplate, ResponseTemplate } from "../common/server-respons";
import { StationConfigService } from "../service/station-config.service";

const updateSchema = {
    code: Joi.string().trim().required(),
    name: Joi.string().trim().required(),
    ip: Joi.string().allow('', null),
};

const get = async (_req: Request, res: Response) => {
    try {
        return ResponseTemplate(res, 200, await StationConfigService.get());
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
};

const update = async (req: Request, res: Response) => {
    const validation = Joi.validate(req.body, updateSchema).error;
    if (validation) return HandleErrorTemplate(res, 400, validation.message);
    try {
        return ResponseTemplate(res, 200, await StationConfigService.update(req.body));
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
};

export const StationConfigController = { get, update };
