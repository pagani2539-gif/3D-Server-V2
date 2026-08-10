import express from "express";
import { StationConfigController } from "../controller/station-config.controller";
import { MiddleWhere } from "../middlewhere/checkAuth.middlewhere";

const routes = express.Router();

routes.get('/', MiddleWhere.checkToken, StationConfigController.get);
routes.put('/', MiddleWhere.checkToken, MiddleWhere.checkAdmin, StationConfigController.update);

export const StationConfigRouter = routes;
