import mongoose from "mongoose";

export interface Content {
    id?:string,
    title:string,
    description:string,
    image:string,
    type:string,
}

export const ContentSchema = new mongoose.Schema({
    id:mongoose.Schema.Types.ObjectId,
    title:{type:String,required:true},
    description:{type:String},
    image:{type:String},
    type:{type:String,required:true},
})

export const ContentModel = mongoose.model('Content',ContentSchema);