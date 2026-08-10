import express from "express";
import { ReportFileController } from "../controller/report-file.controller";
import { MiddleWhere } from "../middlewhere/checkAuth.middlewhere";

const routes = express.Router();
routes.get('/download-file', MiddleWhere.checkToken, ReportFileController.download);

export const ReportFileRouter = routes;
