import express from "express";
const routes = express.Router();

import { CategoryController } from "../controller/category.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/getAll',MiddleWhere.checkAuth,CategoryController.getAll);
routes.get('/get',MiddleWhere.checkAuth,CategoryController.get);

routes.put('/add',MiddleWhere.checkToken,CategoryController.add);
routes.post('/update',MiddleWhere.checkToken,CategoryController.update);
routes.delete('/remove',MiddleWhere.checkToken,CategoryController.remove);


export const CategoryRouter = routes;