import express from "express";
const routes = express.Router();

import { ContactController } from "../controller/contact.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/getAll',MiddleWhere.checkAuth,ContactController.getAll);
routes.get('/get',MiddleWhere.checkAuth,ContactController.get);

routes.put('/add',MiddleWhere.checkToken,ContactController.add);
routes.post('/update',MiddleWhere.checkToken,ContactController.update);
routes.delete('/remove',MiddleWhere.checkToken,ContactController.remove);

export const ContactRouter = routes;