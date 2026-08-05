import express from 'express';
import { OverviewSnapshotController } from '../controller/overview-snapshot.controller';
import { MiddleWhere } from '../middlewhere/checkAuth.middlewhere';

const routes = express.Router();
routes.get('/latest', MiddleWhere.checkToken, OverviewSnapshotController.latest);
routes.get('/capabilities', MiddleWhere.checkToken, OverviewSnapshotController.capabilities);

export const OverviewSnapshotRouter = routes;
