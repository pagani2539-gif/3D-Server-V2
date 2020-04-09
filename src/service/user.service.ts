
import mongoose from "mongoose";
import { UserModel } from "../model/user.model";
import { partitionResult, partitionDocument } from "../common/partition-response";
import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";

const getAll = async (keyword = '', pageSize = 10, pageIndex = 1) => {

    const partition = await partitionDocument(pageSize, pageIndex);
    console.log('keyword', keyword);
    console.log('partition', JSON.stringify(partition));

    let docTotal = await UserModel.countDocuments();
    console.log('docTotal', docTotal);

    let docResultTotal = await UserModel
    .find({ email: { $regex: '.*' + keyword + '.*' } })
    .countDocuments();
    console.log('docResultTotal', docResultTotal);

    const data = await UserModel
        .find({ email: { $regex: '.*' + keyword + '.*' } })
        .skip(partition.start)
        .limit(partition.pageSize);
    console.log('data', data);



    const result = await partitionResult(docTotal, docResultTotal, partition.pageSize, data);

    return result;
}

const get = async (id: any) => {
    const result = await UserModel.findById(id)
    return result;
}

const add = async (doc: any) => {
    const _password = await bcryptjs.hash(doc.password, 8);

    const userModel = new UserModel({
        _id: new mongoose.Types.ObjectId(),
        email: doc.email,
        permission: doc.permission,
        password: _password,
    });

    const resultSave = await userModel.save();

    const token = await jwt.sign({
        id: resultSave._id,
        email: doc.email,
    }, 'secret', { expiresIn: "1d" });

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
    }, 'secret', { expiresIn: "1d" });

    return {
        status: 201,
        message: 'update success',
        token: token
    };
}

const changePassword = async (doc:any) => {
    console.log('doc',doc);
    const user:any = await UserModel.findOne({_id:doc.id});
    console.log('user',user);    
    
    const compare = await bcryptjs.compare(doc.password,user.password);
    console.log('compare',compare);
    
    if(compare){
        const _password = await bcryptjs.hash(doc.newPassword, 8);
        console.log('_password', _password);
        const updateUser = await UserModel.update({_id:user._id},{password: _password});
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