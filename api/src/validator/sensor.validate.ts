import Joi from 'joi';

const SensorList = Joi.object().keys({
    status: Joi.string().required(),
    ID: Joi.number().required(),
    disconnectedStatus: Joi.number().required()
})
 
const Sensor = Joi.array().items(SensorList)

export const SensorValidate = {
    Sensor: Sensor
}