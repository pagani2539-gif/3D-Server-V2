import express from "express";
const routes = express.Router();

import { ContentController } from "../controller/content.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/getAll',MiddleWhere.checkAuth,ContentController.getAll);
routes.get('/get',MiddleWhere.checkAuth,ContentController.get);

routes.put('/add',MiddleWhere.checkToken,ContentController.add);
routes.post('/update',MiddleWhere.checkToken,ContentController.update);
routes.delete('/remove',MiddleWhere.checkToken,ContentController.remove);


export const ContentRouter = routes;