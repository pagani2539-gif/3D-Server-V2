import Joi from 'joi';

const SearchSchema = {
    keyword:Joi.any().allow(),
    type:Joi.any().required(),
    pageSize:Joi.number().required(),
    pageIndex:Joi.number().required(),
}

const AddSchema = {
    title:Joi.string().required(),
    description:Joi.string().allow(""),
    image:Joi.string().allow(""),
    type:Joi.string().required(),
}

const UpdateSchema = {
    id:Joi.string().required(),
    title:Joi.string().required(),
    description:Joi.string().allow(""),
    image:Joi.string().allow(""),
    type:Joi.string().required(),
}

const GetSchema = {
    id:Joi.string().required()
}

const RemoveSchema = {
    id:Joi.string().required()
}

export const ContentSchema = {
    SearchSchema:SearchSchema,
    AddSchema:AddSchema,
    UpdateSchema:UpdateSchema,
    GetSchema:GetSchema,
    RemoveSchema:RemoveSchema,
}