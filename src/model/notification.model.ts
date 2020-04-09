import mongoose from "mongoose";

export interface Notification {
    id?: string,
    title: string,
    icon: string,
    body: any,
}

export const NotificationSchema = new mongoose.Schema({
    id: mongoose.Schema.Types.ObjectId,
    title: {type:String,required:true},
    icon: {type:String},
    body: {type:Object},
})

export const NotificationModel = mongoose.model('Notification', NotificationSchema);