import mongoose from "mongoose";
import { partitionDocument, partitionResult } from "../common/partition-response";
import { Chat, ChatModel } from "../model/chat.model";

const ChatDB = ChatModel;

const getAll = async (keyword = '', pageSize = 10, pageIndex = 1) => {

    const partition = await partitionDocument(pageSize, pageIndex);
    console.log('keyword', keyword);
    console.log('partition', JSON.stringify(partition));

    let docTotal = await ChatDB.countDocuments();
    console.log('docTotal', docTotal);

    const docResultTotal = await ChatDB
        // .where('type',type)
        .find(
            { 'name': { $regex: '.*' + keyword + '.*' } }
        ).countDocuments();
    console.log('docResultTotal', docResultTotal);

    const data = await ChatDB
        // .where('type',type)
        .find(
            { 'name': { $regex: '.*' + keyword + '.*' } }
        )
        .skip(docResultTotal-partition.pageSize)
        // .sort({ date: -1 })
        .limit(partition.pageSize);
    console.log('data', data);


    const result = await partitionResult(docTotal, docResultTotal, partition.pageSize, data);

    return result;

}

const get = async (id: any) => {
    const snapshot = await ChatDB.findById(id);
    return snapshot;
}

const add = async (doc: Chat) => {
    const model = new ChatModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await model.save();
    return result;
}

const update = async (doc: Chat) => {
    const id: any = doc.id
    delete doc.id
    const value = doc
    const result = await ChatDB.update({ _id: id }, { $set: value }).exec()
    return result;
}

const remove = async (id: any) => {
    const result = await ChatDB.remove({ _id: id }).exec();
    return result;
}


export const ChatService = {
    getAll: getAll,
    add: add,
    get: get,
    update: update,
    remove: remove,
}