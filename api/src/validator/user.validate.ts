import Joi from 'joi';

export const SearchSchema = {
    keyword:Joi.any().allow(),
    pageSize:Joi.number().required(),
    pageIndex:Joi.number().required(),
}

export const userAddSchema = {
    email: Joi.string().email().required(),
    username: Joi.string().min(3).required(),
    password: Joi.string().min(8).required(),
    permission: Joi.string().required(),
}

export const signUpSchema = {
    email: Joi.string().email().required(),
    username: Joi.string().min(3).required(),
    password: Joi.string().min(8).required(),
    permission: Joi.string().required(),
}

export const signInSchema = {
    username: Joi.string().min(3).required(),
    password: Joi.string().min(8).required(),
}
