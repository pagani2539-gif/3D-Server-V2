import express from "express";
const routes = express.Router();

import { ProductController } from "../controller/product.controller";
import { MiddleWhere } from "../middlewhere/checkAuth.middlewhere";

routes.get('/getall',MiddleWhere.checkAuth,ProductController.getAll);
routes.get('/get',MiddleWhere.checkAuth,ProductController.get);
routes.put('/add',MiddleWhere.checkToken,ProductController.add);
routes.post('/update',MiddleWhere.checkToken,ProductController.update);
routes.delete('/remove',MiddleWhere.checkToken,ProductController.remove);


export const ProductRouter = routes;