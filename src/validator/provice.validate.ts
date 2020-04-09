import Joi from 'joi';

const SearchSchema = {
    keyword:Joi.any().allow(),
    type:Joi.any().required(),
    pageSize:Joi.number().required(),
    pageIndex:Joi.number().required(),
}

const AddSchema = {
    id:Joi.string().required(),
    code:Joi.string().required(),
    name_in_thai:Joi.string().required(),
    name_in_english:Joi.string().required(),
}

const UpdateSchema = {
    _id:Joi.string().required(),
    id:Joi.string().required(),
    code:Joi.string().required(),
    name_in_thai:Joi.string().required(),
    name_in_english:Joi.string().required(),
}

const GetSchema = {
    id:Joi.string().required()
}

const RemoveSchema = {
    id:Joi.string().required()
}

export const ProviceSchema = {
    SearchSchema:SearchSchema,
    AddSchema:AddSchema,
    UpdateSchema:UpdateSchema,
    GetSchema:GetSchema,
    RemoveSchema:RemoveSchema,
}