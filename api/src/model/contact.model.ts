import mongoose from "mongoose";

export interface Contact {
    id?:string,
    name:string,
    email:string,
    subject:string,
    message:string,
}

export const ContactSchema = new mongoose.Schema({
    id:mongoose.Schema.Types.ObjectId,
    name:{type:String},
    email:{type:String},
    subject:{type:String},
    message:{type:String},
})

export const ContactModel = mongoose.model('Contacts',ContactSchema);