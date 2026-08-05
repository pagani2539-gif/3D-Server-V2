import { Response, Request } from "express";
import Joi from "joi";

import { HandleErrorTemplate, ResponseTemplate } from "../common/server-respons";
import { ParkingRow } from "../model/parking-row.model";
import { ParkingRowSchema } from "../validator/parking-row.validate";
import { ParkingRowService } from "../service/parking-row.service";
import { ParkingBoxService } from "../service/parking-box.service";

const get = async (req: Request, res: Response) => {
    const params = { parkingID: req.query.parkingID };
    const validate = await Joi.validate(params, ParkingRowSchema.SearchSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const rows = await ParkingRowService.getAll(params.parkingID);
        const result: any[] = []
        for (const row of rows) {
            let _parkingBox = await ParkingBoxService.getAll(row._id)
            result.push({
                ...row.toObject(),
                parkingBox: _parkingBox
            })
        }

        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const add = async (req: Request, res: Response) => {
    const doc: ParkingRow = req.body;
    const validate = await Joi.validate(doc, ParkingRowSchema.AddSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ParkingRowService.add(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const update = async (req: Request, res: Response) => {
    const doc: ParkingRow = req.body;
    const validate = await Joi.validate(doc, ParkingRowSchema.UpdateSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ParkingRowService.update(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const remove = async (req: Request, res: Response) => {
    const doc: ParkingRow = req.query;
    const validate = await Joi.validate(doc, ParkingRowSchema.RemoveSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ParkingRowService.remove(doc._id);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const ParkingRowController = {
    get: get,
    add: add,
    update: update,
    remove: remove
}