import { Response, Request } from "express";
import Joi from "joi";

import { HandleErrorTemplate, ResponseTemplate } from "../common/server-respons";
import { ParkingBox } from "../model/parking-box.model";
import { ParkingBoxSchema } from "../validator/parking-box.validate";
import { ParkingBoxService } from "../service/parking-box.service";

const add = async (req: Request, res: Response) => {
    const doc: ParkingBox = req.body;
    const validate = await Joi.validate(doc, ParkingBoxSchema.AddSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ParkingBoxService.add(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const update = async (req: Request, res: Response) => {
    const doc: ParkingBox = req.body;
    const validate = await Joi.validate(doc, ParkingBoxSchema.UpdateSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ParkingBoxService.update(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const remove = async (req: Request, res: Response) => {
    const doc: ParkingBox = req.query;
    console.log('remove',doc);
    
    const validate = await Joi.validate(doc, ParkingBoxSchema.RemoveSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ParkingBoxService.remove(doc._id);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const getAll = async (req: Request, res: Response) => {
    const params = { rowID: req.query.rowID };
    console.log('params',params);

    try {
        const result = await ParkingBoxService.getAll(params.rowID);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const ParkingBoxController = {
    add: add,
    update: update,
    remove: remove,
    getAll: getAll
}