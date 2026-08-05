import mongoose from "mongoose";
import { Category } from "./category.model";

export interface Product {
    id?:string,
    name:string,
    decription:string,
    image:string,
    category:Category[],
    price:number,
    count:number,
}

export const ProductSchema = new mongoose.Schema({
    id:mongoose.Schema.Types.ObjectId,
    name:{type:String},
    decription:{type:String},
    image:{type:String},
    category:{type:Array},
    price:{type:Number},
    count:{type:Number},
})

export const ProductModel = mongoose.model('Product',ProductSchema);