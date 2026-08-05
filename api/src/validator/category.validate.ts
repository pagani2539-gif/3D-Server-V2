import Joi from 'joi';

const SearchSchema = {
    keyword:Joi.any().allow(),
    pageSize:Joi.number().required(),
    pageIndex:Joi.number().required(),
}

const AddSchema = {
    nameCategory:Joi.string().required(),
    decriptionCategory:Joi.string().allow(""),
    subCategory:Joi.array().allow(),
}

const UpdateSchema = {
    id:Joi.string().required(),
    nameCategory:Joi.string().required(),
    decriptionCategory:Joi.string().allow(),
    subCategory:Joi.array().allow(),
}

const GetSchema = {
    id:Joi.string().required()
}

const RemoveSchema = {
    id:Joi.string().required()
}

export const CategorySchema = {
    SearchSchema:SearchSchema,
    AddSchema:AddSchema,
    UpdateSchema:UpdateSchema,
    GetSchema:GetSchema,
    RemoveSchema:RemoveSchema,
}