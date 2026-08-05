// import { UsersService } from "../service/user.service";
// import { Request, Response, NextFunction } from "express";
import { AuthenticationService } from "../service/authentication.service";

const checkAuth = (_req: any, res: any, next: any) => {
    try {
        next();
    } catch (error) {
        return res.status(401).json({ message: 'Auth failrd' });
    }
}

const checkBasicAuth = (req: any, res: any, next: any) => {

    const headers = req.headers;
    // console.log('headers',headers);
    const authorization = headers.authorization || '';
    // console.log('authorization',authorization);
    const auth = authorization;
    console.log('auth', auth);

    try {
        if (auth) {
            const resut = AuthenticationService.basicAuth(auth)
            if (resut) {
                next();
            } else {
                return res.status(401).json({ message: 'Auth failrd' });
            }

        } else {
            return res.status(401).json({ message: 'Auth failrd' });
        }
    } catch (error) {
        return res.status(401).json({ message: 'Auth failrd' });
    }
}

const checkToken = async (req: any, res: any, next: any) => {

    const headers = req.headers;
    // console.log('headers',headers);
    const authorization = headers.authorization || '';
    // console.log('authorization',authorization);
    const token = authorization;
    // console.log('token',token);


    try {
        const decoded = await AuthenticationService.verifyIdToken(token);
        req.userData = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ message: 'Auth failrd' });
    }
}

const checkAdmin = (req: any, res: any, next: any) => {
    const username = String(req.userData && req.userData.username || '').trim().toLowerCase();
    const permission = String(req.userData && req.userData.permission || '').trim().toLowerCase();
    if (username === 'admin' || ['admin', 'administrator', 'superadmin'].indexOf(permission) >= 0) {
        return next();
    }
    return res.status(403).json({ message: 'Administrator permission required' });
}

export const MiddleWhere = {
    checkAuth: checkAuth,
    checkBasicAuth: checkBasicAuth,
    checkToken: checkToken,
    checkAdmin: checkAdmin,
};
