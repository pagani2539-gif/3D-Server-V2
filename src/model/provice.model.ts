import mongoose from "mongoose";

export interface Provice {
    _id?:string,
    code:string,
    name_in_thai:string,
    name_in_english:string,
}


export const ProviceSchema = new mongoose.Schema({
    _id:mongoose.Schema.Types.ObjectId,
    code:{type:String,required:true},
    name_in_thai:{type:String,required:true},
    name_in_english:{type:String,default:""},
})

export const ProviceModel = mongoose.model('provices',ProviceSchema);