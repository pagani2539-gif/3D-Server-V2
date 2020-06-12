import express from "express";
const routes = express.Router();

import { TestController } from "../controller/test.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/sendHtml',MiddleWhere.checkAuth,TestController.sendHtml);
routes.get('/sensor-data',MiddleWhere.checkAuth,TestController.getSensorData);
routes.post('/set-sensordata',MiddleWhere.checkAuth,TestController.setSensorData);
routes.get('/pdf',MiddleWhere.checkAuth,TestController.genPDF);
routes.get('/pcd',MiddleWhere.checkAuth,TestController.processLineByLine);
routes.get('/capture',MiddleWhere.checkAuth,TestController.capture);
routes.get('/file_pcd_download',MiddleWhere.checkAuth,TestController.file_pcd_download);
routes.get('/transit',MiddleWhere.checkAuth,TestController.transit);
routes.get('/removeTemp',MiddleWhere.checkAuth,TestController.removeTemp);

export const TestRouter = routes;