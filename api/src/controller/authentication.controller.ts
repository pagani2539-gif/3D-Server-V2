import { Response, Request } from "express";
import { AuthenticationService } from '../service/authentication.service'
import Joi from "joi";
import { signUpSchema, signInSchema } from "../validator/user.validate";
import { HandleErrorTemplate, ResponseTemplate } from "../common/server-respons";
import { LoginRateLimitService } from "../service/login-rate-limit.service";

const signUp = async (req: Request, res: Response) => {
    // console.log('param',req.params);
    // console.log('query',req.query);
    
    const user: any = req.body;
    const validate = await Joi.validate(user, signUpSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }
    // console.log('2');
    const checkUsername = await AuthenticationService.checkUsername(user.username);
    if (checkUsername) {
        return HandleErrorTemplate(res, 409, 'Username SignUp Arleady');
    }
    // console.log('3');
    const checkEmail = await AuthenticationService.checkEmail(user.email);
    if (checkEmail) {
        return HandleErrorTemplate(res, 409, 'Email SignUp Arleady');
    }

    try {
        // console.log('4');
        const result = await AuthenticationService.signUp(user);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }


}

const signIn = async (req: Request, res: Response) => {
    // console.log('param',req.params);
    // console.log('query',req.query);

    const user: any = req.body;
    const validate = await Joi.validate(user, signInSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const userData = await AuthenticationService.getUserByUsername(user.username);
        const result = await AuthenticationService.signIn(userData, user);
        if (result.status === 200) LoginRateLimitService.clear(req);
        else LoginRateLimitService.recordFailure(req);
        return ResponseTemplate(res, result.status, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }


}

export const AuthenticationController = {
    signUp: signUp,
    signIn: signIn,
}
