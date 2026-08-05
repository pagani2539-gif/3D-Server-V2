import mongoose from "mongoose";

export interface User {
    _id?: string,
    email: string,
    username: string,
    password: string,
    permission: string,
    tokens: any[],
}

export const UserSchema = new mongoose.Schema({
    id: mongoose.Schema.Types.ObjectId,
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
    },
    username: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
    },
    password: {
        type: String,
        required: true,
        minLength: 7
    },
    permission: {
        type: String,
        required: true,
        minLength: 7
    },
    tokens: [{
        token: {
            type: String,
            required: true
        }
    }]
})

export const UserModel = mongoose.model('user', UserSchema);
