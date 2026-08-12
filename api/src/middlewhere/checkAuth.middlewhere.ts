// import { UsersService } from "../service/user.service";
// import { Request, Response, NextFunction } from "express";
import { AuthenticationService } from "../service/authentication.service";

const checkBasicAuth = (req: any, res: any, next: any) => {

    const headers = req.headers;
    // console.log('headers',headers);
    const authorization = headers.authorization || '';
    // console.log('authorization',authorization);
    const auth = authorization;

    try {
        if (auth) {
            const resut = AuthenticationService.basicAuth(auth)
            if (resut) {
                next();
            } else {
                return res.status(401).json({ message: 'Authentication failed' });
            }

        } else {
            return res.status(401).json({ message: 'Authentication failed' });
        }
    } catch (error) {
        return res.status(401).json({ message: 'Authentication failed' });
    }
}

const checkToken = async (req: any, res: any, next: any) => {

    const headers = req.headers;
    // console.log('headers',headers);
    const authorization = headers.authorization || '';
    // console.log('authorization',authorization);
    const token = authorization;


    try {
        const decoded = await AuthenticationService.verifyIdToken(token);
        req.userData = decoded;
        const isPasswordChangeRoute = req.baseUrl === '/user' && req.path === '/change-password';
        if (decoded && (decoded as any).mustChangePassword === true && !isPasswordChangeRoute) {
            return res.status(403).json({
                message: 'Password change required',
                code: 'PASSWORD_CHANGE_REQUIRED',
            });
        }
        next();
    } catch (error) {
        return res.status(401).json({ message: 'Authentication failed' });
    }
}

const checkAdmin = (req: any, res: any, next: any) => {
    const permission = String(req.userData && req.userData.permission || '').trim().toLowerCase();
    if (['admin', 'administrator', 'superadmin'].indexOf(permission) >= 0) {
        return next();
    }
    return res.status(403).json({ message: 'Administrator permission required' });
}

export const MiddleWhere = {
    // Keep the legacy middleware name so active route definitions and URLs do
    // not change, but enforce the same verified Bearer token as new routes.
    checkAuth: checkToken,
    checkBasicAuth: checkBasicAuth,
    checkToken: checkToken,
    checkAdmin: checkAdmin,
};
