import { Response, Request } from "express";
import Joi from "joi";
import { SensorSchema, Sensor, SensorData } from "../model/sensor.model";
import { HandleErrorTemplate, ResponseTemplate } from "../common/server-respons";
import { SensorService } from "../service/sensor.service";
import { SensorValidate } from "../validator/sensor.validate";

const getAll = async (req: Request, res: Response) => {

    try {
        const result = await SensorService.getAll();
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const saveSensor = async (req: Request, res: Response) => {

    try {
        const doc: SensorData = req.body;
        const validate = await Joi.validate(doc.data, SensorValidate.Sensor).error;
        if (validate) {
            return HandleErrorTemplate(res, 400, validate.message);
        }
        const result = await SensorService.setSensorData(doc);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const SensorController = {
    getAll: getAll,
    saveSensor: saveSensor
}