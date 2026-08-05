import express from "express";
const routes = express.Router();
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";
import { Sensor3DController } from "../controller/sensor3d.controller";

routes.get('/lpr', MiddleWhere.checkAuth, Sensor3DController.lpr);
routes.get('/pcd', MiddleWhere.checkAuth, Sensor3DController.pcd);

export const Sensor3DRouter = routes;