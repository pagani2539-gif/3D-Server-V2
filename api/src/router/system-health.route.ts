import express from 'express';
import { SystemHealthController } from '../controller/system-health.controller';
import { MiddleWhere } from '../middlewhere/checkAuth.middlewhere';

const routes = express.Router();
routes.get('/health', MiddleWhere.checkAuth, SystemHealthController.getHealth);

export const SystemHealthRouter = routes;
