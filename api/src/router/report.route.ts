import express from "express";
const routes = express.Router();

import { ReportController } from "../controller/report.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/transaction', MiddleWhere.checkAuth, ReportController.getTransaction);
routes.post('/transaction-count', MiddleWhere.checkAuth, ReportController.getCountTransaction);
routes.post('/transaction', MiddleWhere.checkAuth, ReportController.postTransaction);
routes.post('/transaction-temp', MiddleWhere.checkAuth, ReportController.postTransactionTemp);

export const ReportRouter = routes;