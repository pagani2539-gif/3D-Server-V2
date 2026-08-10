import express from "express";
const routes = express.Router();

import { UserController } from "../controller/user.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/getall',MiddleWhere.checkToken,MiddleWhere.checkAdmin,UserController.getAll);
routes.get('/get',MiddleWhere.checkToken,MiddleWhere.checkAdmin,UserController.get);
routes.put('/add',MiddleWhere.checkToken,MiddleWhere.checkAdmin,UserController.add);
routes.post('/change-password',MiddleWhere.checkToken,UserController.changePassword);
routes.delete('/remove',MiddleWhere.checkToken,MiddleWhere.checkAdmin,UserController.remove);


export const UserRouter = routes;
