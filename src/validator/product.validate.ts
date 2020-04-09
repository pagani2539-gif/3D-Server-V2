import Joi from 'joi';

export const SearchSchema = {
    keyword:Joi.any().allow(),
    pageSize:Joi.number().required(),
    pageIndex:Joi.number().required(),
}

export const AddSchema = {
    name:Joi.string().required(),
    decription:Joi.string().allow(""),
    image:Joi.string().allow(""),
    category:Joi.array().allow(),
    price:Joi.number().required(),
    count:Joi.number().required(),
}

export const UpdateSchema = {
    id:Joi.string().required(),
    name:Joi.string().required(),
    decription:Joi.string().allow(""),
    image:Joi.string().allow(""),
    category:Joi.array().allow(),
    price:Joi.number().required(),
    count:Joi.number().required(),
}

export const GetSchema = {
    id:Joi.string().required()
}

export const RemoveSchema = {
    id:Joi.string().required()
}

export const ProductValidate = {
    SearchSchema:SearchSchema,
    AddSchema:AddSchema,
    UpdateSchema:UpdateSchema,
    GetSchema:GetSchema,
    RemoveSchema:RemoveSchema,
}
