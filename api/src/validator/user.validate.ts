import Joi from 'joi';

export const SearchSchema = {
    keyword:Joi.any().allow(),
    pageSize:Joi.number().required(),
    pageIndex:Joi.number().required(),
}

export const userAddSchema = {
    email: Joi.string().email().required(),
    username: Joi.string().min(3).required(),
    password: Joi.string().min(3).required(),
    permission: Joi.string().required(),
}

export const signUpSchema = {
    email: Joi.string().email().required(),
    username: Joi.string().min(3).required(),
    password: Joi.string().min(3).required(),
    permission: Joi.string().required(),
}

export const signInSchema = {
    username: Joi.string().min(3).required(),
    password: Joi.string().min(3).required(),
}

export const userUpdateSchema = {
    id: Joi.string().required(),
    email: Joi.string().email().allow(null),
    username: Joi.string().min(6).allow(null),
    password: Joi.string().min(8).allow(null),
    permission: Joi.string().allow(null),
}

export const userGetSchema = {
    id: Joi.string().required()
}

export const userRemoveSchema = {
    id: Joi.string().required()
}