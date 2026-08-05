import Joi from 'joi';

const SearchSchema = {
    keyword:Joi.any().allow(),
    // type:Joi.any().required(),
    pageSize:Joi.number().required(),
    pageIndex:Joi.number().required(),
}

const AddSchema = {
    name:Joi.string().required(),
    email:Joi.string().required(),
    subject:Joi.string().required(),
    message:Joi.string().required(),
}

const UpdateSchema = {
    id:Joi.string().required(),
    name:Joi.string().required(),
    email:Joi.string().required(),
    subject:Joi.string().required(),
    message:Joi.string().required(),
}

const GetSchema = {
    id:Joi.string().required()
}

const RemoveSchema = {
    id:Joi.string().required()
}

export const ContactSchema = {
    SearchSchema:SearchSchema,
    AddSchema:AddSchema,
    UpdateSchema:UpdateSchema,
    GetSchema:GetSchema,
    RemoveSchema:RemoveSchema,
}