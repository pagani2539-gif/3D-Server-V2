import Joi from 'joi';

const SearchSchema = {
    parkingID: Joi.string().required()
}

const AddSchema = {
    parkingID: Joi.string().required(),
    name: Joi.string().required()
}

const UpdateSchema = {
    _id: Joi.string().required(),
    parkingID: Joi.string().required(),
    name: Joi.string().required()
}

const RemoveSchema = {
    _id: Joi.any().required()
}

export const ParkingRowSchema = {
    SearchSchema: SearchSchema,
    AddSchema: AddSchema,
    UpdateSchema: UpdateSchema,
    RemoveSchema: RemoveSchema
}