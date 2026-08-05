import express from "express";
import { SettingThirdPartyController } from "../controller/setting-third-party.controller";
const routes = express.Router();
import { MiddleWhere }  from "../middlewhere/checkAuth.middlewhere";

routes.get('/getAll',MiddleWhere.checkToken,SettingThirdPartyController.getAll);
routes.get('/getByType',MiddleWhere.checkToken,SettingThirdPartyController.getByType);
routes.get('/get',MiddleWhere.checkToken,SettingThirdPartyController.get);
routes.put('/add',MiddleWhere.checkToken,SettingThirdPartyController.add);
routes.post('/update',MiddleWhere.checkToken,SettingThirdPartyController.update);
routes.delete('/remove',MiddleWhere.checkToken,SettingThirdPartyController.remove);


export const SettingThirdPartyRouter = routes;