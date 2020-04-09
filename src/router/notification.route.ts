import express from "express";
const routes = express.Router();

import { NotificationController } from "../controller/notification.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.post('/topic',MiddleWhere.checkToken,NotificationController.sendToTopic);
routes.post('/device',MiddleWhere.checkToken,NotificationController.sendToDevice);

export const NotificationRouter = routes;