import { Response, Request } from "express";

import { UsersService } from '../service/user.service'
import Joi from "joi";

import { User } from '../model/user.model'
import { userAddSchema, SearchSchema } from '../validator/user.validate'
import { HandleErrorTemplate, ResponseTemplate } from "../common/server-respons";
import { AuthenticationService } from "../service/authentication.service";

const add = async (req:Request,res:Response)=>{
    const user:User = req.body;
    const validate = await Joi.validate(user,userAddSchema).error;
    if(validate){
        return res.status(400).json({"message":validate.message});
    }

    const checkUsername = await AuthenticationService.checkUsername(user.username);
    if (checkUsername) {
        return HandleErrorTemplate(res, 409, 'Username SignUp Arleady');
    }

    const checkEmail = await AuthenticationService.checkEmail(user.email);
    if (checkEmail) {
        return HandleErrorTemplate(res, 409, 'Email SignUp Arleady');
    }

    try {
        const result = await UsersService.add(user);
        return res.status(200).json(result);        
    } catch (error) {
        return res.status(400).json(error);
    }
}


const getAll = async (req:Request,res:Response)=>{

    const params = {
        keyword: req.query.keyword,
        pageSize: parseInt(req.query.pageSize),
        pageIndex: parseInt(req.query.pageIndex),
    };
    const validate = await Joi.validate(params, SearchSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await UsersService.getAll(params.keyword, params.pageSize, params.pageIndex);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const get = async (req:Request,res:Response)=>{
    const id = req.params.id || req.query.id;
    try {
        const result = await UsersService.get(id);
        return res.status(200).json(result);        
    } catch (error) {
        return res.status(400).json(error);
    }
}

const changePassword = async (req:Request,res:Response)=>{
    const userData:any = (req as any).userData;
    if(!userData){
        return res.status(400).json({"message":'token fail'});
    }


    
    let user:any = req.body;
    const mustChangePassword = userData.mustChangePassword === true;
    user = {
        ...user,
        id:userData.id,
        mustChangePassword,
    }

    const changePasswordSchema:any = {
        id: Joi.string().required(),
        mustChangePassword: Joi.boolean().required(),
        password: mustChangePassword ? Joi.string().allow('').optional() : Joi.string().min(8).required(),
        newPassword: Joi.string().min(8).required(),
    };
    const validate = await Joi.validate(user,changePasswordSchema).error;
    if(validate){
        return res.status(400).json({"message":validate.message});
    }

    try {
        const result = await UsersService.changePassword(user);
        return res.status(200).json(result);        
    } catch (error) {
        return res.status(400).json(error);
    }
}

const remove = async (req:Request,res:Response)=>{
    const id = req.params.id || req.query.id;
    try {
        const result = await UsersService.remove(id);
        return res.status(200).json(result);        
    } catch (error) {
        return res.status(400).json(error);
    }
}

export const UserController = {
    add:add,
    get:get,
    getAll:getAll,
    changePassword:changePassword,
    remove:remove,
}
