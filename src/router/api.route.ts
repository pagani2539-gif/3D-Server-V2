import express from "express";
const routes = express.Router();

import { Report3DController } from "../controller/report3d.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.post('/vehicle/getPerVehicleByDateTime', MiddleWhere.checkAuth, Report3DController.getTransaction);
// routes.post('/transaction-temp', MiddleWhere.checkAuth, Report3DController.postTransactionTemp);
// routes.post('/transaction-type', MiddleWhere.checkAuth, Report3DController.getTransactionByType);
routes.post('/vehicle/getVehicleAndHourByDateTime', MiddleWhere.checkAuth, Report3DController.getTransactionAndHourByDateTime);
routes.post('/vehicle/getVehicleAndDaysByDateTime', MiddleWhere.checkAuth, Report3DController.getTransactionAndDaysByDateTime);
routes.post('/vehicle/getVehicleAndMonthsByDateTime', MiddleWhere.checkAuth, Report3DController.getTransactionAndMonthsByDateTime);
routes.post('/vehicle/getVehicleAndYearByDateTime', MiddleWhere.checkAuth, Report3DController.getTransactionAndYearByDateTime);

export const APIRouter = routes;