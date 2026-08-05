import mongoose from "mongoose";

export interface UploadFile {
    id?:string,
    contentType:string,
    file:any
}

export const FileSchema = new mongoose.Schema({
    id:mongoose.Schema.Types.ObjectId,
    contentType:{type:String,required:true},
    file:{type:Buffer,required:true},
})

export const FileModel = mongoose.model('file',FileSchema);