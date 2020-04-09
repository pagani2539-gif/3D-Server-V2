import mongoose from "mongoose";

export interface Chat {
    id?: string,
    uid?: string,
    name: string,
    message: string,
}

export const ChatSchema = new mongoose.Schema({
    id: mongoose.Schema.Types.ObjectId,
    uid: {
        type: String
    },
    name: {
        type: String,
        required: true,
    },
    message: {
        type: String,
        required: true,
    },
})

export const ChatModel = mongoose.model('Chat', ChatSchema);
