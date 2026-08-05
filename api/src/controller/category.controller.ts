import { Response, Request } from "express";
import Joi from "joi";
import { ResponseTemplate, HandleErrorTemplate } from '../common/server-respons'
import { CategorySchema } from '../validator/category.validate'
import { CategoryService } from '../service/category.service'
import { Category } from '../model/category.model'

const getAll = async (req: Request, res: Response) => {

    const params = {
        keyword: req.query.keyword,
        pageSize: parseInt(req.query.pageSize),
        pageIndex: parseInt(req.query.pageIndex),
    };
    const validate = await Joi.validate(params, CategorySchema.SearchSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await CategoryService.getAll(params.keyword, params.pageSize, params.pageIndex);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const get = async (req: Request, res: Response) => {

    const params = {
        id: req.query.id,
    };
    const validate = await Joi.validate(params, CategorySchema.GetSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    // console.log('validate', validate);
    // console.log('slide', doc);

    try {
        const result = await CategoryService.get(params.id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const add = async (req: Request, res: Response) => {

    console.log('add', req.body);
    const doc: Category = req.body;
    const validate = await Joi.validate(doc, CategorySchema.AddSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    // console.log('validate', validate);
    // console.log('slide', doc);

    try {
        const result = await CategoryService.add(doc)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const update = async (req: Request, res: Response) => {

    const doc: Category = req.body;
    const validate = await Joi.validate(doc, CategorySchema.UpdateSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await CategoryService.update(doc)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const remove = async (req: Request, res: Response) => {

    const doc: Category = req.body;
    const validate = await Joi.validate(doc, CategorySchema.RemoveSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await CategoryService.remove(doc.id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const CategoryController = {
    getAll: getAll,
    get: get,
    add: add,
    update: update,
    remove: remove,
}