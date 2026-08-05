import { Response, Request } from "express";
import Joi from "joi";
import { ResponseTemplate, HandleErrorTemplate } from '../common/server-respons'
import { ProviceSchema } from '../validator/provice.validate'
import { ProviceService } from '../service/provice.service'
import { Provice } from '../model/provice.model'

const getAll = async (_req: Request, res: Response) => {

    // const params = {
    //     keyword: req.query.keyword,
    //     pageSize: parseInt(req.query.pageSize),
    //     pageIndex: parseInt(req.query.pageIndex),
    // };
    // const validate = await Joi.validate(params, ProviceSchema.SearchSchema).error;
    // if (validate) {
    //     return HandleErrorTemplate(res, 400, validate.message);
    // }

    try {
        const result = await ProviceService.getAll();
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const get = async (req: Request, res: Response) => {

    const params = {
        id: req.query.id,
    };
    const validate = await Joi.validate(params, ProviceSchema.GetSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    // console.log('validate', validate);
    // console.log('slide', doc);

    try {
        const result = await ProviceService.get(params.id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const add = async (req: Request, res: Response) => {

    console.log('add', req.body);
    const doc: Provice = req.body;
    const validate = await Joi.validate(doc, ProviceSchema.AddSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    // console.log('validate', validate);
    // console.log('slide', doc);

    try {
        const result = await ProviceService.add(doc)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const update = async (req: Request, res: Response) => {

    const doc: Provice = req.body;
    const validate = await Joi.validate(doc, ProviceSchema.UpdateSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await ProviceService.update(doc)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const remove = async (req: Request, res: Response) => {

    const doc: Provice = req.body;
    const validate = await Joi.validate(doc, ProviceSchema.RemoveSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await ProviceService.remove(doc._id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const ProviceController = {
    getAll: getAll,
    get: get,
    add: add,
    update: update,
    remove: remove,
}
