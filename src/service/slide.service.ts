import mongoose from "mongoose";
import { Slide, SlideModel } from '../model/slide.model'
import { partitionDocument, partitionResult } from '../common/partition-response'

const slideDB = SlideModel;

const getAll = async (keyword='',pageSize=10,pageIndex=1)=>{

    const partition = await partitionDocument(pageSize,pageIndex);
    console.log('keyword',keyword);
    console.log('partition',JSON.stringify(partition));

    const condition = await slideDB;
    const query = await condition.find({title:keyword,text:keyword})
    .skip(partition.start)
    .limit(partition.pageSize);
    const snapshot = await query;
    
    const result = await partitionResult(slideDB,query,partition.pageSize,snapshot);

    return result;

}

const get = async (id:any)=>{
    const snapshot = await slideDB.findById(id);
    return snapshot;
}

const add = async (doc:Slide)=>{
    const slideModel = new SlideModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await slideModel.save();
    return result;
}

const update = async (doc:Slide)=>{
    const id:any = doc.id 
    delete doc.id
    const value = doc
    const result = await slideDB.update({_id:id},{$set:value}).exec()
    return result;
}

const remove = async (id:any)=>{
    const result = await slideDB.remove({_id:id}).exec();
    return result;
}


export const SildeService = {
    getAll:getAll,
    add:add,
    get:get,
    update:update,
    remove:remove,
}