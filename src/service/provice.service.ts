import mongoose from "mongoose";
import { partitionDocument, partitionResult } from "../common/partition-response";
import { Provice, ProviceModel } from "../model/provice.model";
import fs from "fs";

const getAll = async () => {
    const result = await ProviceModel.find({}).sort({name:1})
    // const count = await ProviceModel.countDocuments()
    // console.log('result',count);
    return result;

}


const get = async (id: any) => {
    const snapshot = await ProviceModel.findById(id);
    return snapshot;
}



const importByFile = async () => {
    const file = fs.readFileSync('src/asset/json/provice.json', 'utf8');
    let json = JSON.parse(file)
    let provices:any[] = json.provices
    // console.log('provices',provices);
    const count = await ProviceModel.countDocuments()
    if(!count){
        console.log('set provices');
        provices.forEach(val=>{
            add(val)
        })
    }else{
        console.log('set provices already');
    }
}

const add = async (doc: any) => {
    const model = new ProviceModel({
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
    const result = await ProviceModel.update({ _id: id }, { $set: value }).exec()
    return result;
}

const remove = async (id: any) => {
    const result = await ProviceModel.remove({ _id: id }).exec();
    return result;
}


export const ProviceService = {
    getAll: getAll,
    add: add,
    get: get,
    update: update,
    remove: remove,
    importByFile: importByFile,
}