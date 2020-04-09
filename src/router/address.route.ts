import express from "express";
const routes = express.Router();

import { AddressController } from "../controller/address.controller";
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/getAll',MiddleWhere.checkAuth,AddressController.getAll);
routes.get('/get',MiddleWhere.checkAuth,AddressController.get);

routes.put('/add',MiddleWhere.checkToken,AddressController.add);
routes.post('/update',MiddleWhere.checkToken,AddressController.update);
routes.delete('/remove',MiddleWhere.checkToken,AddressController.remove);

export const AddressRouter = routes;