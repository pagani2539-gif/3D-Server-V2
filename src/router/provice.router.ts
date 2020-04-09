import express from "express";
const routes = express.Router();

import { ProviceController } from "../controller/provice.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/getall',MiddleWhere.checkAuth,ProviceController.getAll);
routes.get('/get',MiddleWhere.checkAuth,ProviceController.get);

routes.put('/add',MiddleWhere.checkToken,ProviceController.add);
routes.post('/update',MiddleWhere.checkToken,ProviceController.update);
routes.delete('/remove',MiddleWhere.checkToken,ProviceController.remove);


export const ProviceRouter = routes;