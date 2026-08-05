import express from "express";
const routes = express.Router();

import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";
import { StatusController } from "../controller/status.controller";
import { ParkingRowController } from "../controller/parking-row.controller";
import { ParkingBoxController } from "../controller/parking-box.controller";

routes.get('/status/all', MiddleWhere.checkAuth, StatusController.getAll);
routes.get('/status', MiddleWhere.checkAuth, StatusController.get);
routes.get('/getby-parking', MiddleWhere.checkAuth, StatusController.getByParkingId);
routes.post('/status', MiddleWhere.checkAuth, StatusController.add);
routes.put('/status', MiddleWhere.checkAuth, StatusController.update);
routes.put('/connect', MiddleWhere.checkAuth, StatusController.connect);

routes.get('/parking-row', MiddleWhere.checkAuth, ParkingRowController.get);
routes.post('/parking-row', MiddleWhere.checkAuth, ParkingRowController.add);
routes.put('/parking-row', MiddleWhere.checkAuth, ParkingRowController.update);
routes.delete('/parking-row', MiddleWhere.checkAuth, ParkingRowController.remove);

routes.post('/parking-box', MiddleWhere.checkAuth, ParkingBoxController.add);
routes.put('/parking-box', MiddleWhere.checkAuth, ParkingBoxController.update);
routes.delete('/parking-box', MiddleWhere.checkAuth, ParkingBoxController.remove);
routes.get('/parking-box/get-all', MiddleWhere.checkAuth,ParkingBoxController.getAll)

export const SettingRouter = routes;