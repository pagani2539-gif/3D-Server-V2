import express from "express";
const routes = express.Router();
// import { MiddleWhere } from "../middlewhere/checkAuth.middlewhere";
import { UploadFileController } from "../controller/upload-file.controller";


import multer from "multer";
import { RuntimePaths } from "../config/runtime-paths";
// var storage = multer.memoryStorage()

const storage = multer.diskStorage({
    destination: function (_req, _file, cb) {
        cb(null, RuntimePaths.uploadTempRoot)
    },
    filename: function (_req, file, cb) {
        cb(null, file.fieldname + '-' + Date.now())
    }
})

const upload = multer({ storage: storage });


routes.post('/upload-imags',upload.single('file'),UploadFileController.uploadImags);
routes.get('/download-imags',UploadFileController.downloadImags);
routes.get('/download-imags-bySize',UploadFileController.downloadImagsBySize);
routes.get('/download-imags-All',UploadFileController.getAll);
routes.get('/download-file',UploadFileController.downloadFile);


export const UploadFileRouter = routes;
