import mongoose from "mongoose";
import { SettingDeviceModel } from "../model/setting-device.model";

const modelDB = SettingDeviceModel;

const getAll = async () => modelDB.find({}).sort({ lane: 1 }).exec();

const get = async (id: any) => {
    const snapshot = await modelDB.findById(id);
    return snapshot;
}

const add = async (doc: any) => {
    const model = new modelDB({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await model.save();
    return result;
}

const update = async (doc: any) => {
    const id: any = doc.id
    delete doc.id
    const value = doc
    const result = await modelDB.update({ _id: id }, { $set: value }).exec()
    return result;
}

const remove = async (id: any) => {
    const result = await modelDB.remove({ _id: id }).exec();
    return result;
}


export const SettingDeviceService = {
    getAll: getAll,
    add: add,
    get: get,
    update: update,
    remove: remove,
}
