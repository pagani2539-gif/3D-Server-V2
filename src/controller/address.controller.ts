import { Response, Request } from "express";
import Joi from "joi";
import { ResponseTemplate, HandleErrorTemplate } from '../common/server-respons'
import { AddressSchema } from '../validator/address.validate'
import { AddressService } from '../service/address.service'
import { Address } from '../model/address.model'

const getAll = async (req: Request, res: Response) => {

    const params = {
        keyword: req.query.keyword,
        // type: req.query.type,
        pageSize: parseInt(req.query.pageSize),
        pageIndex: parseInt(req.query.pageIndex),
    };
    const validate = await Joi.validate(params, AddressSchema.SearchSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await AddressService.getAll(params.keyword, params.pageSize, params.pageIndex);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const get = async (req: Request, res: Response) => {

    const params = {
        id: req.query.id,
    };
    const validate = await Joi.validate(params, AddressSchema.GetSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    // console.log('validate', validate);
    // console.log('slide', doc);

    try {
        const result = await AddressService.get(params.id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const add = async (req: Request, res: Response) => {

    console.log('add', req.body);
    const doc: Address = req.body;
    const validate = await Joi.validate(doc, AddressSchema.AddSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    // console.log('validate', validate);
    // console.log('slide', doc);

    try {
        const result = await AddressService.add(doc)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const update = async (req: Request, res: Response) => {

    const doc: Address = req.body;
    const validate = await Joi.validate(doc, AddressSchema.UpdateSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    // console.log('doc', doc);

    try {
        const result = await AddressService.update(doc)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const remove = async (req: Request, res: Response) => {

    const doc: Address = req.body;
    const validate = await Joi.validate(doc, AddressSchema.RemoveSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    // console.log('doc', doc);

    try {
        const result = await AddressService.remove(doc.id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const AddressController = {
    getAll: getAll,
    get: get,
    add: add,
    update: update,
    remove: remove,
}