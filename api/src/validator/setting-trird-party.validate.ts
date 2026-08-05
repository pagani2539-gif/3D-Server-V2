import Joi from 'joi';

const SearchSchema = {
    keyword:Joi.any().allow(),
    pageSize:Joi.number().required(),
    pageIndex:Joi.number().required(),
}

const AddSchema = {
    type:Joi.string().required(),
    name:Joi.string().required(),
    url:Joi.string().required(),
    username:Joi.string().allow(null,""),
    password:Joi.string().allow(null,""),
}

const UpdateSchema = {
    id:Joi.string().required(),
    type:Joi.string().required(),
    name:Joi.string().required(),
    url:Joi.string().required(),
    username:Joi.string().allow(null,""),
    password:Joi.string().allow(null,""),
}

const GetSchema = {
    id:Joi.string().required()
}

const RemoveSchema = {
    id:Joi.string().required()
}

export const SettingThirdPartyValidate = {
    SearchSchema:SearchSchema,
    AddSchema:AddSchema,
    UpdateSchema:UpdateSchema,
    GetSchema:GetSchema,
    RemoveSchema:RemoveSchema,
}