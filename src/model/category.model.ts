import mongoose from "mongoose";

export interface Category {
    id?:string,
    nameCategory:string,
    decriptionCategory:string,
    subCategory:Category[],
}

export const CategorySchema = new mongoose.Schema({
    id:mongoose.Schema.Types.ObjectId,
    nameCategory:{type:String,required:true},
    decriptionCategory:{type:String},
    subCategory:{type:Array},
})

export const CategoryModel = mongoose.model('Category',CategorySchema);