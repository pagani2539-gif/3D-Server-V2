import mongoose from "mongoose";
import { partitionDocument, partitionResult } from '../common/partition-response'
import { SettingThirdPartyModel } from "../model/setting-third-party.model";

const modelDB = SettingThirdPartyModel;

const getAll = async (keyword = '', pageSize = 10, pageIndex = 1) => {

    const partition = await partitionDocument(pageSize,pageIndex);
    console.log('keyword',keyword);
    console.log('partition',JSON.stringify(partition));

    let docTotal = await modelDB.countDocuments();
    console.log('docTotal',docTotal);

    let condition = {name: { $regex: '.*' + keyword + '.*' } }

    let docResultTotal = await modelDB
    .find({}).countDocuments();
    console.log('docResultTotal',docResultTotal);

    const data = await modelDB
    .find({})
    .skip(partition.start)
    .limit(partition.pageSize);

    // console.log('data',data);
    
    
    
    const result = await partitionResult(docTotal,docResultTotal,partition.pageSize,data);

    return data;

}

const getByType = async (_type:any) => {

    const data = await modelDB.find({type:_type})
    return data;

}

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


export const SettingThirdPartyService = {
    getAll: getAll,
    add: add,
    get: get,
    getByType: getByType,
    update: update,
    remove: remove,
}