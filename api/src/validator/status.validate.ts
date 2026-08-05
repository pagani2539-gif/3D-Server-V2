import Joi from 'joi';

const SearchSchema = {
    id: Joi.string().required()
}

const AddSchema = {
    urlSensor: Joi.string().required(),
    username: Joi.string().required(),
    password: Joi.string().required(),
    timeRound: Joi.number().required(),
    switchTask: Joi.boolean().required(),
    parkingID: Joi.string().required()
}

const UpdateSchema = {
    _id: Joi.string().required(),
    urlSensor: Joi.string().required(),
    username: Joi.string().required(),
    password: Joi.string().required(),
    timeRound: Joi.number().required(),
    switchTask: Joi.boolean().required(),
    parkingID: Joi.string().required()
}

export const StatusSchema = {
    SearchSchema: SearchSchema,
    AddSchema: AddSchema,
    UpdateSchema: UpdateSchema,
}