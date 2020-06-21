import express from "express";
const routes = express.Router();

import { Report3DController } from "../controller/report3d.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.post('/transaction', MiddleWhere.checkAuth, Report3DController.getTransaction);
routes.post('/transaction-temp', MiddleWhere.checkAuth, Report3DController.postTransactionTemp);
routes.post('/transaction-type', MiddleWhere.checkAuth, Report3DController.getTransactionByType);
routes.post('/transaction-summary', MiddleWhere.checkAuth, Report3DController.getTransactionSummary);

export const Report3DRouter = routes;