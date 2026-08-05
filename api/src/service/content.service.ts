import mongoose from "mongoose";
import { partitionDocument, partitionResult } from "../common/partition-response";
import { Content, ContentModel } from "../model/conten.model";

const ContentDB = ContentModel;

const getAll = async (keyword='',type:any,pageSize=10,pageIndex=1)=>{

    const partition = await partitionDocument(pageSize,pageIndex);
    console.log('keyword',keyword);
    console.log('partition',JSON.stringify(partition));

    let docTotal = await ContentDB.countDocuments();
    console.log('docTotal',docTotal);

    const docResultTotal = await ContentDB
    .where('type',type)
    .find({'title': { $regex: '.*' + keyword + '.*' } }).countDocuments();
    console.log('docResultTotal',docResultTotal);

    const data = await ContentDB
    .where('type',type)
    .find({'title': { $regex: '.*' + keyword + '.*' } })
    .skip(partition.start)
    .limit(partition.pageSize);
    console.log('data',data);
    
    
    const result = await partitionResult(docTotal,docResultTotal,partition.pageSize,data);

    return result;

}

const get = async (id:any)=>{
    const snapshot = await ContentDB.findById(id);
    return snapshot;
}

const add = async (doc:Content)=>{
    const contentModel = new ContentModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await contentModel.save();
    return result;
}

const update = async (doc:Content)=>{
    const id:any = doc.id 
    delete doc.id
    const value = doc
    const result = await ContentDB.update({_id:id},{$set:value}).exec()
    return result;
}

const remove = async (id:any)=>{
    const result = await ContentDB.remove({_id:id}).exec();
    return result;
}


export const ContentService = {
    getAll:getAll,
    add:add,
    get:get,
    update:update,
    remove:remove,
}