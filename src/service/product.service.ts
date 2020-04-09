import mongoose from "mongoose";
import { partitionDocument, partitionResult } from "../common/partition-response";
import { ProductModel } from "../model/product.model";

const getAll = async (keyword='',pageSize=10,pageIndex=1)=>{
    const partition = await partitionDocument(pageSize,pageIndex);
    console.log('keyword',keyword);
    console.log('partition',JSON.stringify(partition));

    let docTotal = await ProductModel.countDocuments();
    console.log('docTotal',docTotal);

    let docResultTotal = await ProductModel
    .find({name: { $regex: '.*' + keyword + '.*' } }).countDocuments();
    console.log('docResultTotal',docResultTotal);

    const data = await ProductModel
    .find({name: { $regex: '.*' + keyword + '.*' } })
    .skip(partition.start)
    .limit(partition.pageSize);

    console.log('data',data);
    
    
    
    const result = await partitionResult(docTotal,docResultTotal,partition.pageSize,data);

    return result;
}

const get = async (id:any)=>{
    const snapshot = await ProductModel.findById(id);
    return snapshot;
} 

const add = async (doc:any)=>{
    const productModel = new ProductModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await productModel.save();
    return result;
}

const update = async (doc:any)=>{
    const id:any = doc.id 
    delete doc.id
    const value = doc
    const result = await ProductModel.update({_id:id},{$set:value}).exec()
    return result;
}

const remove = async (id:any)=>{
    const result = await ProductModel.remove({_id:id}).exec();
    return result;
}

export const ProductService = {
    getAll:getAll,
    add:add,
    get:get,
    update:update,
    remove:remove,
}