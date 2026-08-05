import express from "express";
const routes = express.Router();

import { SensorController } from "../controller/sensor.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/sensor', MiddleWhere.checkAuth, SensorController.getAll);
routes.post('/sensor', MiddleWhere.checkAuth, SensorController.saveSensor);

export const SensorRouter = routes;