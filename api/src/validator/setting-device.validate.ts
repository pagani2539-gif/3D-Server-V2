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
    overviewEnabled:Joi.boolean().allow(null),
    overviewCameraServer:Joi.string().allow(null,""),
    overviewSnapshotDelayMs:Joi.number().min(0).max(10000).allow(null),
    pcdServer:Joi.string().required(),
    class_id:Joi.array().allow(null,[]),
    detailed_class_code:Joi.array().allow(null,[]),
    expected_direction:Joi.string().allow(null,""),
}

const settingDeviceUpdateSchema = {
    id:Joi.string().required(),
    lane:Joi.number().required(),
    sensorServer:Joi.string().required(),
    sensorPort:Joi.number().required(),
    cameraServer:Joi.string().required(),
    overviewEnabled:Joi.boolean().allow(null),
    overviewCameraServer:Joi.string().allow(null,""),
    overviewSnapshotDelayMs:Joi.number().min(0).max(10000).allow(null),
    pcdServer:Joi.string().required(),
    class_id:Joi.array().allow(null,[]),
    detailed_class_code:Joi.array().allow(null,[]),
    expected_direction:Joi.string().allow(null,""),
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
