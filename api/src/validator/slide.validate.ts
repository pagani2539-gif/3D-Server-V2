import Joi from 'joi';

export const slideSearchSchema = {
    keyword:Joi.any().allow(),
    pageSize:Joi.number().required(),
    pageIndex:Joi.number().required(),
}

export const slideAddSchema = {
    picture:Joi.string().required(),
    title:Joi.string().required(),
    text:Joi.string().required(),
}

export const slideUpdateSchema = {
    id:Joi.string().required(),
    picture:Joi.string().required(),
    title:Joi.string().required(),
    text:Joi.string().required(),
}

export const slideGetSchema = {
    id:Joi.string().required()
}

export const slideRemoveSchema = {
    id:Joi.string().required()
}