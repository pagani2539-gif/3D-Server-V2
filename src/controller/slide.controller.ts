import { Response, Request } from "express";
import { SildeService } from '../service/slide.service'
import Joi from "joi";
import { ResponseTemplate, HandleErrorTemplate } from '../common/server-respons'

import { Slide } from '../model/slide.model'
import { slideAddSchema, slideUpdateSchema, slideRemoveSchema, slideGetSchema, slideSearchSchema } from '../validator/slide.validate'

const getAll = async (req: Request, res: Response) => {
    // console.log('req.params',JSON.stringify(req.params));
    // console.log('req.body',JSON.stringify(req.body));
    // console.log('req.query',JSON.stringify(req.query));

    const params = {
        keyword: req.query.keyword,
        pageSize: parseInt(req.query.pageSize),
        pageIndex: parseInt(req.query.pageIndex),
    };
    const validate = await Joi.validate(params, slideSearchSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await SildeService.getAll(params.keyword, params.pageSize, params.pageIndex);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const get = async (req: Request, res: Response) => {

    const slide: Slide = req.body;
    const validate = await Joi.validate(slide, slideGetSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('slide', slide);

    try {
        const result = await SildeService.get(slide.id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const add = async (req: Request, res: Response) => {

    const slide: Slide = req.body;
    const validate = await Joi.validate(slide, slideAddSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('slide', slide);

    try {
        const result = await SildeService.add(slide)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const update = async (req: Request, res: Response) => {

    const slide: Slide = req.body;
    const validate = await Joi.validate(slide, slideUpdateSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('slide', slide);

    try {
        const result = await SildeService.update(slide)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const remove = async (req: Request, res: Response) => {

    const slide: Slide = req.body;
    const validate = await Joi.validate(slide, slideRemoveSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('slide', slide);

    try {
        const result = await SildeService.remove(slide.id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const SlideController = {
    getAll: getAll,
    get: get,
    add: add,
    update: update,
    remove: remove,
}