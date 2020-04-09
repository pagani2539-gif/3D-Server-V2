import express from "express";
const routes = express.Router();

import { ParkingController } from "../controller/parking.controller";
import { MiddleWhere } from "../middlewhere/checkAuth.middlewhere";

routes.get('/get-all', ParkingController.getAll);
routes.get('/get', ParkingController.get);
routes.get('/get-first', ParkingController.getFirst);

routes.put('/add', ParkingController.add);
routes.post('/update', ParkingController.update);
routes.delete('/remove', ParkingController.remove);

export const ParkingRouter = routes;