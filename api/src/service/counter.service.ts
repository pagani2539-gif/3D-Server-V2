import mongoose from "mongoose";
import { partitionDocument, partitionResult } from "../common/partition-response";
import { Counter, CounterModel } from "../model/counter.model";
import moment from 'moment'

const getAll = async (keyword = '', pageSize = 10, pageIndex = 1) => {

    const partition = await partitionDocument(pageSize, pageIndex);
    console.log('keyword', keyword);
    console.log('partition', JSON.stringify(partition));

    let docTotal = await CounterModel.countDocuments();
    console.log('docTotal', docTotal);

    const docResultTotal = await CounterModel
        // .where('type',type)
        .find(
            { 'sensorID': { $regex: '.*' + keyword + '.*' } }
        ).countDocuments();
    console.log('docResultTotal', docResultTotal);

    const data = await CounterModel
        // .where('type',type)
        .find(
            { 'sensorID': { $regex: '.*' + keyword + '.*' } }
        )
        .skip(docResultTotal-partition.pageSize)
        // .sort({ date: -1 })
        .limit(partition.pageSize);
    console.log('data', data);


    const result = await partitionResult(docTotal, docResultTotal, partition.pageSize, data);

    return result;

}


const counter = async (_direction:any) => {    
    const condition = { stamp: { $gte: moment().set('hour',0).set('minute',0).toDate(), $lte: moment().set('hour',23).set('minute',59).toDate() }, direction: _direction };
    const snapshot = await CounterModel.find(condition).countDocuments();
    return snapshot;
}

const get = async (id: any) => {
    const snapshot = await CounterModel.findById(id);
    return snapshot;
}

const add = async (doc: any) => {
    const model = new CounterModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await model.save();
    return result;
}

const update = async (doc: Counter) => {
    const id: any = doc.id
    delete doc.id
    const value = doc
    const result = await CounterModel.update({ _id: id }, { $set: value }).exec()
    return result;
}

const remove = async (id: any) => {
    const result = await CounterModel.remove({ _id: id }).exec();
    return result;
}


export const CounterService = {
    getAll: getAll,
    add: add,
    get: get,
    update: update,
    remove: remove,
    counter: counter,
}