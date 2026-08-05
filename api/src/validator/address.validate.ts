import Joi from 'joi';

const SearchSchema = {
    keyword: Joi.any().allow(),
    // type: Joi.any().required(),
    pageSize: Joi.number().required(),
    pageIndex: Joi.number().required(),
}

const AddSchema = {
    title: Joi.string().required(),
    subTitle: Joi.string().allow(""),
    description: Joi.string().allow(""),
    contact: Joi.array().allow(null, [])
}

const UpdateSchema = {
    id: Joi.string().required(),
    title: Joi.string().required(),
    subTitle: Joi.string().allow(""),
    description: Joi.string().allow(""),
    contact: Joi.array().allow(null,[])
}

const GetSchema = {
    id: Joi.string().required()
}

const RemoveSchema = {
    id: Joi.string().required()
}

export const AddressSchema = {
    SearchSchema: SearchSchema,
    AddSchema: AddSchema,
    UpdateSchema: UpdateSchema,
    GetSchema: GetSchema,
    RemoveSchema: RemoveSchema,
}