
import mongoose from "mongoose";
import { UserModel } from "../model/user.model";
import { partitionResult, partitionDocument } from "../common/partition-response";
import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";
import { environment } from "../constant/environment";

const getAll = async (keyword = '', pageSize = 10, pageIndex = 1) => {

    const partition = await partitionDocument(pageSize, pageIndex);
    let docTotal = await UserModel.countDocuments();

    let docResultTotal = await UserModel
    .find({ email: { $regex: '.*' + keyword + '.*' } })
    .countDocuments();
    const data = await UserModel
    .find({ email: { $regex: '.*' + keyword + '.*' } })
    .select({ password: 0, tokens: 0 })
    .skip(partition.start)
    .limit(partition.pageSize);



    const result = await partitionResult(docTotal, docResultTotal, partition.pageSize, data);

    return result;
}

const get = async (id: any) => {
    const result = await UserModel.findById(id).select({ password: 0, tokens: 0 })
    return result;
}

const add = async (doc: any) => {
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
    }, environment.JWT_SECRET, { expiresIn: "1d" });

    return {
        status: 201,
        message: 'signup success',
        token: token
    };
}

const update = async (doc: any) => {

    const resultSave = await UserModel.update(doc._id, doc);

    const token = await jwt.sign({
        id: resultSave._id,
        email: resultSave.email,
        permission: resultSave.permission,
    }, environment.JWT_SECRET, { expiresIn: "1d" });

    return {
        status: 201,
        message: 'update success',
        token: token
    };
}

const changePassword = async (doc:any) => {
    const user:any = await UserModel.findOne({_id:doc.id});
    if (!user) {
        return { status: 404, message: 'user not found' };
    }

    const forcedChange = doc.mustChangePassword === true && user.mustChangePassword === true;
    const currentPasswordMatches = forcedChange
        ? true
        : await bcryptjs.compare(doc.password, user.password);
    const newPasswordMatchesCurrent = await bcryptjs.compare(doc.newPassword, user.password);

    if (forcedChange && newPasswordMatchesCurrent) {
        return { status: 400, message: 'new password must be different from temporary password' };
    }

    if(currentPasswordMatches){
        const _password = await bcryptjs.hash(doc.newPassword, 8);
        await UserModel.updateOne({_id:user._id},{
            $set: { password: _password, mustChangePassword: false },
            $inc: { authVersion: 1 }
        }).exec();
        return {
            status: 200,
            message: 'change password success',
        }
    }else{
        return {
            status: 500,
            message: 'change password fail',
        }
    }
}

const remove = async (id: any) => {
    const result = await UserModel.remove({ _id: id }).exec();
    return result;
}


export const UsersService = {

    getAll: getAll,
    get: get,
    add: add,
    update: update,
    changePassword: changePassword,
    remove: remove,
}
