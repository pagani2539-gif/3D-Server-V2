import mongoose from "mongoose";
import { partitionDocument, partitionResult } from "../common/partition-response";
import { Contact, ContactModel } from "../model/contact.model";

const ContactDB = ContactModel;

const getAll = async (keyword='',pageSize=10,pageIndex=1)=>{

    const partition = await partitionDocument(pageSize,pageIndex);
    console.log('keyword',keyword);
    console.log('partition',JSON.stringify(partition));

    let docTotal = await ContactDB.countDocuments();
    console.log('docTotal',docTotal);

    const docResultTotal = await ContactDB
    // .where('type',type)
    .find({'name': { $regex: '.*' + keyword + '.*' },'subject':{ $regex: '.*' + keyword + '.*' } }).countDocuments();
    console.log('docResultTotal',docResultTotal);

    const data = await ContactDB
    // .where('type',type)
    .find({'name': { $regex: '.*' + keyword + '.*' },'subject':{ $regex: '.*' + keyword + '.*' } })
    .skip(partition.start)
    .limit(partition.pageSize);
    console.log('data',data);
    
    
    const result = await partitionResult(docTotal,docResultTotal,partition.pageSize,data);

    return result;

}

const get = async (id:any)=>{
    const snapshot = await ContactDB.findById(id);
    return snapshot;
}

const add = async (doc:Contact)=>{
    const contentModel = new ContactModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await contentModel.save();
    return result;
}

const update = async (doc:Contact)=>{
    const id:any = doc.id 
    delete doc.id
    const value = doc
    const result = await ContactDB.update({_id:id},{$set:value}).exec()
    return result;
}

const remove = async (id:any)=>{
    const result = await ContactDB.remove({_id:id}).exec();
    return result;
}


export const ContactService = {
    getAll:getAll,
    add:add,
    get:get,
    update:update,
    remove:remove,
}