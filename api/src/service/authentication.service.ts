import mongoose from "mongoose";
import { UserModel } from "../model/user.model";
import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";
import { MailService } from "./mail.service";
import { environment } from "../constant/environment";

const userDB = UserModel;

const signIn = async (doc: any, user: any) => {

    const result = await bcryptjs.compare(user.password, doc.password);
    const token = await jwt.sign({
        id: doc._id,
        email: doc.email,
        username: doc.username,
        permission: doc.permission || 'user',
    }, environment.JWT_SECRET, { expiresIn: "30d" });

    return (result) ? {
        status: 200,
        message: 'signIn success',
        token: token
    } : {
            status: 401,
            message: 'signIn fail',
            token: null
        };
}

const signUp = async (doc: any) => {

    const _password = await bcryptjs.hash(doc.password, 8);

    const userModel = new UserModel({
        _id: new mongoose.Types.ObjectId(),
        email: doc.email,
        username: doc.username,
        permission: doc.permission,
        password: _password,
    });

    const resultSave = await userModel.save();

    const token = await jwt.sign({
        id: resultSave._id,
        email: doc.email,
        permission: doc.permission || 'user',
    }, environment.JWT_SECRET, { expiresIn: "30d" });

    return {
        status: 201,
        message: 'signup success',
        token: token
    };

}

const resetPassword = async (_email: any) => {
    const user: any = await userDB.findOne({ email: _email,username:_email });
    const newPassword = Math.random().toString(36).replace('0.', '');
    const _password = await bcryptjs.hash(newPassword, 8);
    await UserModel.update({ _id: user._id }, { password: _password });
    await MailService.sendMail(user.email, 'reset password', `<b>Your Password ${newPassword} </b>`);

    return {
        status: 200,
        message: 'reset password success',
    };

}

const checkEmail = async (_email: any) => {
    const result = await userDB.findOne({ email: _email });
    return result;
}

const checkUsername = async (_username: any) => {
    const result = await userDB.findOne({ username: _username });
    return result;
}

const getUserByUsername = async (_username: any) => {
    const result = await userDB.findOne({ username: _username });
    return result;
}

const getUserByEmail = async (_email: any) => {
    const result = await userDB.findOne({ email: _email });
    return result;
}

const verifyIdToken = async (token: any) => {
    const normalizedToken = String(token || '').replace(/^Bearer\s+/i, '').trim();
    if (!normalizedToken) throw new Error('Missing bearer token');
    return jwt.verify(normalizedToken, environment.JWT_SECRET);
}

const decodeToken = async (token: any) => {
    return jwt.decode(token);
}

const getToken = async (req: any) => {
    const headers = req.headers;
    const authorization = headers.authorization || '';
    const token = authorization;
    return token;
}

const getUserByToken = async (req: any) => {
    const token = await getToken(req);
    const userData = await decodeToken(token);
    return (userData)?userData:null;
}

const basicAuth = (auth:string) => {
    if (!environment.BASIC_AUTH_USER || !environment.BASIC_AUTH_PASSWORD) {
        return false;
    }
    let client = auth.replace("Basic ","");
    let servser = Buffer.from(`${environment.BASIC_AUTH_USER}:${environment.BASIC_AUTH_PASSWORD}`).toString('base64')
    
    return (servser === client)?true:false
}

export const AuthenticationService = {
    signIn: signIn,
    signUp: signUp,
    resetPassword: resetPassword,
    checkUsername: checkUsername,
    checkEmail: checkEmail,
    getUserByUsername: getUserByUsername,
    getUserByEmail: getUserByEmail,
    verifyIdToken: verifyIdToken,
    decodeToken: decodeToken,
    getUserByToken: getUserByToken,
    basicAuth: basicAuth,
}
