import express from "express";
const routes = express.Router();

import { AuthenticationController } from "../controller/authentication.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";
import { LoginRateLimitService } from "../service/login-rate-limit.service";

routes.post('/signUp',MiddleWhere.checkBasicAuth,AuthenticationController.signUp);
// Login is authenticated by the submitted username/password. The static
// Basic Auth gate remains on account creation.
routes.post('/signIn',LoginRateLimitService.check,AuthenticationController.signIn);

export const AuthenticationRouter = routes;
