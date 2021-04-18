import { Response, Request } from "express";
import Joi from "joi";
import { ResponseTemplate, HandleErrorTemplate } from '../common/server-respons'
import { SettingDeviceService } from "../service/setting-device.service";
import { settingDeviceValidate } from "../validator/setting-device.validate";
import child_process from "child_process";

const getAll = async (req: Request, res: Response) => {
    // console.log('req.params',JSON.stringify(req.params));
    // console.log('req.body',JSON.stringify(req.body));
    // console.log('req.query',JSON.stringify(req.query));

    const params = {
        keyword: req.query.keyword,
        pageSize: parseInt(req.query.pageSize),
        pageIndex: parseInt(req.query.pageIndex),
    };
    // const validate = await Joi.validate(params, settingDeviceValidate.settingDeviceSearchSchema).error;
    // if (validate) {
    //     return HandleErrorTemplate(res, 400, validate.message);
    // }

    try {
        const result = await SettingDeviceService.getAll();
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const get = async (req: Request, res: Response) => {

    const doc: any = req.query;
    const validate = await Joi.validate(doc, settingDeviceValidate.settingDeviceGetSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await SettingDeviceService.get(doc.id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const add = async (req: Request, res: Response) => {

    const doc: any = req.body;
    const validate = await Joi.validate(doc, settingDeviceValidate.settingDeviceAddSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await SettingDeviceService.add(doc)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const update = async (req: Request, res: Response) => {

    const doc: any = req.body;
    const validate = await Joi.validate(doc, settingDeviceValidate.settingDeviceUpdateSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await SettingDeviceService.update(doc)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const remove = async (req: Request, res: Response) => {

    const doc: any = req.query;
    const validate = await Joi.validate(doc, settingDeviceValidate.settingDeviceRemoveSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await SettingDeviceService.remove(doc.id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const restart = async (req: Request, res: Response) => {

    child_process.exec("pm2 restart station-system -la", (error, stdout, stderr) => {
        if (error) {
            console.log(`error: ${error.message}`);
            return HandleErrorTemplate(res, 500, error);
        }
        if (stderr) {
            console.log(`stderr: ${stderr}`);
            return ResponseTemplate(res, 200, true);
        }
        console.log(`stdout: ${stdout}`);
        return ResponseTemplate(res, 200, true);
    });
}

export const SettingDeviceController = {
    getAll: getAll,
    get: get,
    add: add,
    update: update,
    remove: remove,
    restart: restart,
}