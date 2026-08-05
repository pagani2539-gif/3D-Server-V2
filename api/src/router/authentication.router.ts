import express from "express";
const routes = express.Router();

import { AuthenticationController } from "../controller/authentication.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.post('/signUp',MiddleWhere.checkBasicAuth,AuthenticationController.signUp);
// Login is authenticated by the submitted username/password. The static
// Basic Auth gate remains on account creation and password reset.
routes.post('/signIn',AuthenticationController.signIn);
routes.post('/reset-password',MiddleWhere.checkBasicAuth,AuthenticationController.resetPassword);

export const AuthenticationRouter = routes;
