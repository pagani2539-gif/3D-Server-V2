import mongoose from "mongoose";
import { Transaction3DModel, Transaction3D } from "../model/transaction-3d.model";
import { parseStringPromise } from "xml2js";

const get = async (id:any) => {
    const result = await Transaction3DModel.findById(id)
    return result;
}

const add = async (doc: Transaction3D) => {
    const model = new Transaction3DModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await model.save();
    return result;
}

const update = async (doc: Transaction3D) => {
    const result = await Transaction3DModel.updateOne({ _id: doc._id }, { $set: doc }).exec();
    return result;
}

const remove = async (_id: any) => {
    const result = await Transaction3DModel.remove({ _id: _id }).exec();
    return result;
}

const transit_begin = async (data: any) => {

    let result = await parseStringPromise(data);
    let sensor = result.sensor;
    

}

const transit_end = async (data: any) => {

    let result = await parseStringPromise(data);
    let sensor = result.sensor;
    

}


export const Transaction3DService = {
    get: get,
    add: add,
    update: update,
    remove: remove,
    transit_begin: transit_begin,
    transit_end: transit_end,
}