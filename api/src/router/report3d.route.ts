import express from "express";
const routes = express.Router();

import { Report3DController } from "../controller/report3d.controller";
import { Report3DQueryController } from "../controller/report3d-query.controller";
import { StatisticsOverviewController } from "../controller/statistics-overview.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.post('/transaction', MiddleWhere.checkAuth, Report3DController.getTransaction);
routes.post('/transaction-temp', MiddleWhere.checkAuth, Report3DController.postTransactionTemp);
routes.post('/transaction-type', MiddleWhere.checkAuth, Report3DController.getTransactionByType);
routes.post('/transaction-summary', MiddleWhere.checkAuth, Report3DController.getTransactionSummary);
routes.post('/summary', MiddleWhere.checkAuth, Report3DQueryController.getSummary);
routes.post('/transactions/search', MiddleWhere.checkAuth, Report3DQueryController.getTransactions);
routes.post('/vehicle-class-summary', MiddleWhere.checkAuth, Report3DQueryController.getVehicleClassSummary);
routes.post('/measurement-statistics', MiddleWhere.checkAuth, Report3DQueryController.getMeasurementStatistics);
routes.post('/measurement-transactions/search', MiddleWhere.checkAuth, Report3DQueryController.getMeasurementTransactions);
routes.post('/statistics-overview', MiddleWhere.checkAuth, StatisticsOverviewController.getStatisticsOverview);

export const Report3DRouter = routes;
