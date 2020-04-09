import express from "express";
const routes = express.Router();

import { AuthenticationController } from "../controller/authentication.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.post('/signUp',MiddleWhere.checkBasicAuth,AuthenticationController.signUp);
routes.post('/signIn',MiddleWhere.checkBasicAuth,AuthenticationController.signIn);
routes.post('/reset-password',MiddleWhere.checkBasicAuth,AuthenticationController.resetPassword);

export const AuthenticationRouter = routes;