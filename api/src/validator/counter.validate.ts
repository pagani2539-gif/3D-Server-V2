import Joi from 'joi';

const save = {
    sensorID: Joi.string().allow('',null),
    vehicle_type: Joi.string().required(),
    direction: Joi.string().required(),
}

export const CounterSchema = {
    save:save,
}