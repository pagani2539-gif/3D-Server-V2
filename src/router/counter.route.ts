import express from "express";
const routes = express.Router();

import { CounterController } from "../controller/counter.controller";
import { MiddleWhere } from "../middlewhere/checkAuth.middlewhere";

// routes.get('/get-all', CounterController.getAll);
// routes.get('/get', CounterController.get);
// routes.get('/get-first', CounterController.getFirst);

routes.put('/add', CounterController.add);
// routes.post('/update', CounterController.update);
// routes.delete('/remove', CounterController.remove);

export const CounterRouter = routes;