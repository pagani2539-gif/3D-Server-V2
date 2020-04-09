import Joi from 'joi';

const AddSchema = {
    rowID: Joi.string().required(),
    name: Joi.string().required(),
    sensorID: Joi.number().required(),
    status: Joi.string().required().valid("empty", "parking", "reserve", "disconnect")
}

const UpdateSchema = {
    _id: Joi.string().required(),
    rowID: Joi.string().required(),
    name: Joi.string().required(),
    sensorID: Joi.number().required(),
    status: Joi.string().required().valid("empty", "parking", "reserve", "disconnect"),
    length: Joi.number().allow(0,null),
}

const RemoveSchema = {
    _id: Joi.any().required()
}

export const ParkingBoxSchema = {
    AddSchema: AddSchema,
    UpdateSchema: UpdateSchema,
    RemoveSchema: RemoveSchema
}