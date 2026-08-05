import { Response, Request } from "express";
import Joi from "joi";
import { ResponseTemplate, HandleErrorTemplate } from '../common/server-respons'
import { CounterSchema } from '../validator/counter.validate'
import { CounterService } from '../service/counter.service'

const add = async (req: Request, res: Response) => {

    console.log('add', req.body);
    const doc: any = req.body;
    const validate = await Joi.validate(doc, CounterSchema.save).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        let result = await CounterService.add(doc);
        console.log('result',result);
        
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const CounterController = {
    add:add,
}