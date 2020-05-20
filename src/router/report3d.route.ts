import express from "express";
const routes = express.Router();

import { Report3DController } from "../controller/report3d.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/transaction', MiddleWhere.checkAuth, Report3DController.getTransaction);
routes.get('/transaction-temp', MiddleWhere.checkAuth, Report3DController.getTransaction);

export const Report3DRouter = routes;