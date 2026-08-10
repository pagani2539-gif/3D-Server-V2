import express from "express";
import { SettingDeviceController } from "../controller/setting-device.controller";
const routes = express.Router();
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/getAll',MiddleWhere.checkToken,SettingDeviceController.getAll);
routes.get('/get',MiddleWhere.checkToken,SettingDeviceController.get);
routes.put('/add',MiddleWhere.checkToken,MiddleWhere.checkAdmin,SettingDeviceController.add);
routes.post('/update',MiddleWhere.checkToken,MiddleWhere.checkAdmin,SettingDeviceController.update);
routes.delete('/remove',MiddleWhere.checkToken,MiddleWhere.checkAdmin,SettingDeviceController.remove);
routes.get('/restart',MiddleWhere.checkToken,MiddleWhere.checkAdmin,SettingDeviceController.restart);
routes.get('/runtime',MiddleWhere.checkToken,SettingDeviceController.runtime);


export const SettingDeviceRouter = routes;
