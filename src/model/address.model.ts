import mongoose from "mongoose";

export interface Address {
    id?: string,
    title: string,
    subTitle: string,
    description: string,
    contact: any[]
}

export const AddressSchema = new mongoose.Schema({
    id: mongoose.Schema.Types.ObjectId,
    title: {type:String,required:true},
    subTitle: {type:String},
    description: {type:String},
    contact: {type:Array},
})

export const AddressModel = mongoose.model('Address', AddressSchema);