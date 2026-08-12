import mongoose from "mongoose";
import { UserModel } from "../model/user.model";
import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";
import { environment } from "../constant/environment";

const userDB = UserModel;
const invalidPasswordHash = bcryptjs.hashSync('invalid-login-password', 8);

const signIn = async (doc: any, user: any) => {
    const result = await bcryptjs.compare(user.password, doc && doc.password || invalidPasswordHash);
    if (!doc || !result) {
        return {
            status: 401,
            message: 'signIn fail',
            token: null,
        };
    }

    const token = await jwt.sign({
        id: doc._id,
        email: doc.email,
        username: doc.username,
        permission: doc.permission || 'user',
        mustChangePassword: doc.mustChangePassword === true,
        authVersion: Number(doc.authVersion || 0),
    }, environment.JWT_SECRET, { expiresIn: environment.JWT_EXPIRES_IN });

    return {
        status: 200,
        message: 'signIn success',
        token: token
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
        mustChangePassword: false,
        authVersion: 0,
    });

    const resultSave = await userModel.save();

    const token = await jwt.sign({
        id: resultSave._id,
        email: doc.email,
        permission: doc.permission || 'user',
    }, environment.JWT_SECRET, { expiresIn: environment.JWT_EXPIRES_IN });

    return {
        status: 201,
        message: 'signup success',
        token: token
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
    const decoded:any = jwt.verify(normalizedToken, environment.JWT_SECRET);
    const currentUser:any = await UserModel.findById(decoded.id)
        .select({ username: 1, email: 1, permission: 1, mustChangePassword: 1, authVersion: 1 })
        .lean()
        .exec();
    if (!currentUser) throw new Error('Authenticated user no longer exists');
    if (Number(decoded.authVersion || 0) !== Number(currentUser.authVersion || 0)) {
        throw new Error('Authenticated session is no longer valid');
    }
    return {
        ...decoded,
        username: currentUser.username,
        email: currentUser.email,
        permission: currentUser.permission || 'user',
        mustChangePassword: currentUser.mustChangePassword === true,
        authVersion: Number(currentUser.authVersion || 0),
    };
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
    checkUsername: checkUsername,
    checkEmail: checkEmail,
    getUserByUsername: getUserByUsername,
    getUserByEmail: getUserByEmail,
    verifyIdToken: verifyIdToken,
    decodeToken: decodeToken,
    getUserByToken: getUserByToken,
    basicAuth: basicAuth,
}
