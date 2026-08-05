import express from "express";
const routes = express.Router();

import { UserController } from "../controller/user.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/getall',MiddleWhere.checkToken,UserController.getAll);
routes.get('/get',MiddleWhere.checkToken,UserController.get);
routes.put('/add',MiddleWhere.checkToken,UserController.add);
routes.post('/change-password',MiddleWhere.checkToken,UserController.changePassword);
routes.delete('/remove',MiddleWhere.checkToken,UserController.remove);


export const UserRouter = routes;