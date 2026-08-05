import mongoose from "mongoose";

export interface Slide {
    id?:string,
    picture:string,
    title:string,
    text:string,
}

export const SlideSchema = new mongoose.Schema({
    id:mongoose.Schema.Types.ObjectId,
    picture:{type:String,required:true},
    title:{type:String,required:true},
    text:{type:String},
})

export const SlideModel = mongoose.model('Slide',SlideSchema);