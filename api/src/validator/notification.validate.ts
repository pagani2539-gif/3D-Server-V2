import Joi from 'joi';

const topicSchema = {
    topic: Joi.string().required(),
    title: Joi.string().required(),
    icon: Joi.string().allow(""),
    body: Joi.string().required(),
}

const deviceSchema = {
    token: Joi.string().required(),
    title: Joi.string().required(),
    icon: Joi.string().allow(""),
    body: Joi.string().required(),
}

export const NotificationSchema = {
    topicSchema:topicSchema,
    deviceSchema:deviceSchema,
}