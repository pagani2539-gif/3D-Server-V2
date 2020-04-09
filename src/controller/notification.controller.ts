import { Response, Request } from "express";
import Joi from "joi";
import { ResponseTemplate, HandleErrorTemplate } from '../common/server-respons'
import { NotificationSchema } from '../validator/notification.validate'
import { NotificationService } from '../service/notification.service'

const sendToTopic = async (req: Request, res: Response) => {

    console.log('sendToTopic', req.body);
    const doc: any = req.body;
    const validate = await Joi.validate(doc, NotificationSchema.topicSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        let { data } = await NotificationService.sendToTopic(doc.topic,doc);
        console.log('result',data);
        
        return ResponseTemplate(res, 200, data);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const sendToDevice = async (req: Request, res: Response) => {

    console.log('sendToDevice', req.body);
    const doc: any = req.body;
    const validate = await Joi.validate(doc, NotificationSchema.deviceSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await NotificationService.sendToDevice(doc.token,doc)
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const NotificationController = {
    sendToTopic:sendToTopic,
    sendToDevice:sendToDevice,
}