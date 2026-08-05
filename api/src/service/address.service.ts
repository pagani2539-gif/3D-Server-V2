import mongoose from "mongoose";
import { partitionDocument, partitionResult } from "../common/partition-response";
import { Address, AddressModel } from "../model/address.model";

const AddressDB = AddressModel;

const getAll = async (keyword='',pageSize=10,pageIndex=1)=>{

    const partition = await partitionDocument(pageSize,pageIndex);
    console.log('keyword',keyword);
    console.log('partition',JSON.stringify(partition));

    let docTotal = await AddressDB.countDocuments();
    console.log('docTotal',docTotal);

    const docResultTotal = await AddressDB
    // .where('type',type)
    .find({'title': { $regex: '.*' + keyword + '.*' },'description':{ $regex: '.*' + keyword + '.*' } }).countDocuments();
    console.log('docResultTotal',docResultTotal);

    const data = await AddressDB
    // .where('type',type)
    .find({'title': { $regex: '.*' + keyword + '.*' },'description':{ $regex: '.*' + keyword + '.*' } })
    .skip(partition.start)
    .limit(partition.pageSize);
    console.log('data',data);
    
    
    const result = await partitionResult(docTotal,docResultTotal,partition.pageSize,data);

    return result;

}

const get = async (id:any)=>{
    const snapshot = await AddressDB.findById(id);
    return snapshot;
}

const add = async (doc:Address)=>{
    const addressModel = new AddressModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await addressModel.save();
    return result;
}

const update = async (doc:Address)=>{
    const id:any = doc.id 
    delete doc.id
    const value = doc
    const result = await AddressDB.update({_id:id},{$set:value}).exec()
    return result;
}

const remove = async (id:any)=>{
    const result = await AddressDB.remove({_id:id}).exec();
    return result;
}


export const AddressService = {
    getAll:getAll,
    add:add,
    get:get,
    update:update,
    remove:remove,
}