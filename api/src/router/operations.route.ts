import express from 'express';
import { OperationsController } from '../controller/operations.controller';
import { MiddleWhere } from '../middlewhere/checkAuth.middlewhere';

const routes = express.Router();
routes.get('/overview', MiddleWhere.checkToken, OperationsController.getOverview);
routes.get('/sensor-analytics', MiddleWhere.checkToken, OperationsController.getSensorAnalytics);

export const OperationsRouter = routes;
