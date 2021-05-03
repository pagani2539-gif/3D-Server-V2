import Joi from 'joi';

const settingDeviceSearchSchema = {
    keyword:Joi.any().allow(),
    pageSize:Joi.number().required(),
    pageIndex:Joi.number().required(),
}

const settingDeviceAddSchema = {
    lane:Joi.number().required(),
    sensorServer:Joi.string().required(),
    sensorPort:Joi.number().required(),
    cameraServer:Joi.string().required(),
    pcdServer:Joi.string().required(),
    class_id:Joi.array().allow(null,[]),
}

const settingDeviceUpdateSchema = {
    id:Joi.string().required(),
    lane:Joi.number().required(),
    sensorServer:Joi.string().required(),
    sensorPort:Joi.number().required(),
    cameraServer:Joi.string().required(),
    pcdServer:Joi.string().required(),
    class_id:Joi.array().allow(null,[]),
}

const settingDeviceGetSchema = {
    id:Joi.string().required()
}

const settingDeviceRemoveSchema = {
    id:Joi.string().required()
}

export const settingDeviceValidate = {
    settingDeviceSearchSchema:settingDeviceSearchSchema,
    settingDeviceAddSchema:settingDeviceAddSchema,
    settingDeviceUpdateSchema:settingDeviceUpdateSchema,
    settingDeviceGetSchema:settingDeviceGetSchema,
    settingDeviceRemoveSchema:settingDeviceRemoveSchema,
}