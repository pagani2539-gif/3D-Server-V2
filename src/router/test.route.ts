import express from "express";
const routes = express.Router();

import { TestController } from "../controller/test.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/sendHtml',MiddleWhere.checkAuth,TestController.sendHtml);
routes.get('/sensor-data',MiddleWhere.checkAuth,TestController.getSensorData);
routes.post('/set-sensordata',MiddleWhere.checkAuth,TestController.setSensorData);
routes.get('/pdf',MiddleWhere.checkAuth,TestController.genPDF);
routes.get('/pcd',MiddleWhere.checkAuth,TestController.processLineByLine);

export const TestRouter = routes;