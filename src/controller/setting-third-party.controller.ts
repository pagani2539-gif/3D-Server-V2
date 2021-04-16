import { Response, Request } from "express";
import Joi from "joi";
import { ResponseTemplate, HandleErrorTemplate } from '../common/server-respons'
import { SettingThirdPartyService } from "../service/setting-third-party.service";
import { SettingThirdPartyValidate } from "../validator/setting-trird-party.validate";

const getAll = async (req: Request, res: Response) => {
    // console.log('req.params',JSON.stringify(req.params));
    // console.log('req.body',JSON.stringify(req.body));
    // console.log('req.query',JSON.stringify(req.query));

    const params = {
        keyword: req.query.keyword,
        pageSize: parseInt(req.query.pageSize),
        pageIndex: parseInt(req.query.pageIndex),
    };
    // const validate = await Joi.validate(params, SettingThirdPartyValidate.SearchSchema).error;
    // if (validate) {
    //     return HandleErrorTemplate(res, 400, validate.message);
    // }

    try {
        const result = await SettingThirdPartyService.getAll();
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const getByType = async (req: Request, res: Response) => {
    // console.log('req.params',JSON.stringify(req.params));
    // console.log('req.body',JSON.stringify(req.body));
    // console.log('req.query',JSON.stringify(req.query));

    const params = {
        type: req.query.type,
    };
    // const validate = await Joi.validate(params, SettingThirdPartyValidate.SearchSchema).error;
    // if (validate) {
    //     return HandleErrorTemplate(res, 400, validate.message);
    // }

    try {
        const result = await SettingThirdPartyService.getByType(params.type);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const get = async (req: Request, res: Response) => {

    const doc: any = req.query;
    const validate = await Joi.validate(doc, SettingThirdPartyValidate.GetSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await SettingThirdPartyService.get(doc.id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const add = async (req: Request, res: Response) => {

    const doc: any = req.body;
    const validate = await Joi.validate(doc, SettingThirdPartyValidate.AddSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await SettingThirdPartyService.add(doc)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const update = async (req: Request, res: Response) => {

    const doc: any = req.body;
    const validate = await Joi.validate(doc, SettingThirdPartyValidate.UpdateSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await SettingThirdPartyService.update(doc)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const remove = async (req: Request, res: Response) => {

    const doc: any = req.query;
    const validate = await Joi.validate(doc, SettingThirdPartyValidate.RemoveSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await SettingThirdPartyService.remove(doc.id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const SettingThirdPartyController = {
    getAll: getAll,
    getByType: getByType,
    get: get,
    add: add,
    update: update,
    remove: remove,
}