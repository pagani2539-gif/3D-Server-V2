import express from "express";
const routes = express.Router();

import { SlideController } from "../controller/slide.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/getAll',MiddleWhere.checkToken,SlideController.getAll);
routes.get('/get',MiddleWhere.checkAuth,SlideController.get);

routes.put('/add',MiddleWhere.checkToken,SlideController.add);
routes.post('/update',MiddleWhere.checkToken,SlideController.update);
routes.delete('/remove',MiddleWhere.checkToken,SlideController.remove);


export const SlideRouter = routes;