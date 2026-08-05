import mongoose from "mongoose";
import { FileModel } from "../model/upload-file.model";
import { partitionDocument, partitionResult } from "../common/partition-response";

const add = async (doc: any) => {
    let fileModel = new FileModel({
        _id: new mongoose.Types.ObjectId(),
        contentType: doc.contentType,
        file: doc.file,
    })

    const result = await fileModel.save();

    return {_id:result._id};
}

const get = async (id:any) =>{
    const result = await FileModel.findOne({_id:id});

    return (result)?result:null;
}

const getAll = async (keyword = '', pageSize = 10, pageIndex = 1) => {

    const partition = await partitionDocument(pageSize,pageIndex);
    console.log('keyword',keyword);
    console.log('partition',JSON.stringify(partition));

    let docTotal = await FileModel.countDocuments();
    console.log('docTotal',docTotal);

    const docResultTotal = await FileModel
    .find({contentType: { $regex: '.*' + keyword + '.*' } })
    .countDocuments();
    console.log('docResultTotal',docResultTotal);

    const data = await FileModel
    .find({contentType: { $regex: '.*' + keyword + '.*' } })
    .select('_id contentType')
    .skip(partition.start)
    .limit(partition.pageSize);
    console.log('data',data);
    
    
    const result = await partitionResult(docTotal,docResultTotal,partition.pageSize,data);

    return result;
}


export const UploadFlieService = {
    add: add,
    get: get,
    getAll: getAll,
}