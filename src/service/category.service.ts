import mongoose from "mongoose";
import { partitionDocument, partitionResult } from "../common/partition-response";
import { Category, CategoryModel } from "../model/category.model";

const categoryDB = CategoryModel;

const getAll = async (keyword='',pageSize=10,pageIndex=1)=>{

    const partition = await partitionDocument(pageSize,pageIndex);
    console.log('keyword',keyword);
    console.log('partition',JSON.stringify(partition));

    let docTotal = await categoryDB.countDocuments();
    console.log('docTotal',docTotal);

    const docResultTotal = await categoryDB
    .find({nameCategory: { $regex: '.*' + keyword + '.*' } }).countDocuments();
    console.log('docResultTotal',docResultTotal);

    const data = await categoryDB
    .find({nameCategory: { $regex: '.*' + keyword + '.*' } })
    .skip(partition.start)
    .limit(partition.pageSize);
    console.log('data',data);
    
    
    const result = await partitionResult(docTotal,docResultTotal,partition.pageSize,data);

    return result;

}

const get = async (id:any)=>{
    const snapshot = await categoryDB.findById(id);
    return snapshot;
}

const add = async (doc:Category)=>{
    const categoryModel = new CategoryModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await categoryModel.save();
    return result;
}

const update = async (doc:Category)=>{
    const id:any = doc.id 
    delete doc.id
    const value = doc
    const result = await categoryDB.update({_id:id},{$set:value}).exec()
    return result;
}

const remove = async (id:any)=>{
    const result = await categoryDB.remove({_id:id}).exec();
    return result;
}


export const CategoryService = {
    getAll:getAll,
    add:add,
    get:get,
    update:update,
    remove:remove,
}