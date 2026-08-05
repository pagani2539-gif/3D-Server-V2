import Joi from 'joi';

const SearchSchema = {
    name:Joi.string().allow("",null)
}

const GetSchema = {
    _id: Joi.any().required()
}

const AddSchema = {
    code:Joi.string().required(),
    status:Joi.boolean().allow(null),
    name:Joi.string().required(),
    ip:Joi.string().allow(null,""),
    proviceCode: Joi.string().allow(null,""),
    empty: Joi.number().allow(null,0),
    parking: Joi.number().allow(null,0),
    reserve: Joi.number().allow(null,0),
    disconnect: Joi.number().allow(null,0),
}

const UpdateSchema = {
    _id: Joi.string().required(),
    code:Joi.string().required(),
    status:Joi.boolean().allow(null),
    name:Joi.string().required(),
    ip:Joi.string().allow(null,""),
    proviceCode: Joi.string().allow(null,""),
    empty: Joi.number().allow(null,0),
    parking: Joi.number().allow(null,0),
    reserve: Joi.number().allow(null,0),
    disconnect: Joi.number().allow(null,0),
}

const RemoveSchema = {
    _id: Joi.any().required()
}

export const ParkingStatsSchema = {
    SearchSchema: SearchSchema,
    GetSchema: GetSchema,
    AddSchema: AddSchema,
    UpdateSchema: UpdateSchema,
    RemoveSchema: RemoveSchema
}
