import { Response, Request } from "express";
import Joi from "joi";
import { ResponseTemplate, HandleErrorTemplate } from '../common/server-respons'
import { ContentSchema } from '../validator/content.validate'
import { ContentService } from '../service/content.service'
import { Content } from '../model/conten.model'

const getAll = async (req: Request, res: Response) => {

    const params = {
        keyword: req.query.keyword,
        type: req.query.type,
        pageSize: parseInt(req.query.pageSize),
        pageIndex: parseInt(req.query.pageIndex),
    };
    const validate = await Joi.validate(params, ContentSchema.SearchSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ContentService.getAll(params.keyword,params.type, params.pageSize, params.pageIndex);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const get = async (req: Request, res: Response) => {

    const params = {
        id: req.query.id,
    };
    const validate = await Joi.validate(params, ContentSchema.GetSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    // console.log('validate', validate);
    // console.log('slide', doc);

    try {
        const result = await ContentService.get(params.id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const add = async (req: Request, res: Response) => {

    console.log('add', req.body);
    const doc: Content = req.body;
    const validate = await Joi.validate(doc, ContentSchema.AddSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    // console.log('validate', validate);
    // console.log('slide', doc);

    try {
        const result = await ContentService.add(doc)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const update = async (req: Request, res: Response) => {

    const doc: Content = req.body;
    const validate = await Joi.validate(doc, ContentSchema.UpdateSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await ContentService.update(doc)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const remove = async (req: Request, res: Response) => {

    const doc: Content = req.body;
    const validate = await Joi.validate(doc, ContentSchema.RemoveSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await ContentService.remove(doc.id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const ContentController = {
    getAll: getAll,
    get: get,
    add: add,
    update: update,
    remove: remove,
}