import express from "express";
import { SettingDeviceController } from "../controller/setting-device.controller";
const routes = express.Router();
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/getAll',MiddleWhere.checkToken,SettingDeviceController.getAll);
routes.get('/get',MiddleWhere.checkToken,SettingDeviceController.get);
routes.put('/add',MiddleWhere.checkToken,SettingDeviceController.add);
routes.post('/update',MiddleWhere.checkToken,SettingDeviceController.update);
routes.delete('/remove',MiddleWhere.checkToken,SettingDeviceController.remove);
routes.get('/restart',MiddleWhere.checkToken,SettingDeviceController.restart);


export const SettingDeviceRouter = routes;