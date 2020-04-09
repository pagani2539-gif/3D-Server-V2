import { Response, Request } from "express";
import Joi from "joi";
import { ResponseTemplate, HandleErrorTemplate } from '../common/server-respons'
import { ContactSchema } from '../validator/contact.validate'
import { ContactService } from '../service/contact.service'
import { Contact } from '../model/contact.model'
import { ContactTemplate } from "../asset/mail-template/contact";
import { MailService } from "../service/mail.service";

const getAll = async (req: Request, res: Response) => {

    const params = {
        keyword: req.query.keyword,
        // type: req.query.type,
        pageSize: parseInt(req.query.pageSize),
        pageIndex: parseInt(req.query.pageIndex),
    };
    const validate = await Joi.validate(params, ContactSchema.SearchSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await ContactService.getAll(params.keyword, params.pageSize, params.pageIndex);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const get = async (req: Request, res: Response) => {

    const params = {
        id: req.query.id,
    };
    const validate = await Joi.validate(params, ContactSchema.GetSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    // console.log('validate', validate);
    // console.log('slide', doc);

    try {
        const result = await ContactService.get(params.id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const add = async (req: Request, res: Response) => {

    console.log('add', req.body);
    const doc: Contact = req.body;
    const validate = await Joi.validate(doc, ContactSchema.AddSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    // console.log('validate', validate);
    // console.log('slide', doc);

    try {
        const result = await ContactService.add(doc)
        const html = await ContactTemplate(doc);
        const sendMail = await MailService.sendMail('anusondd@gmail.com', doc.subject, html);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const update = async (req: Request, res: Response) => {

    const doc: Contact = req.body;
    const validate = await Joi.validate(doc, ContactSchema.UpdateSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await ContactService.update(doc)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const remove = async (req: Request, res: Response) => {

    const doc: Contact = req.body;
    const validate = await Joi.validate(doc, ContactSchema.RemoveSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    console.log('validate', validate);
    console.log('doc', doc);

    try {
        const result = await ContactService.remove(doc.id)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const ContactController = {
    getAll: getAll,
    get: get,
    add: add,
    update: update,
    remove: remove,
}