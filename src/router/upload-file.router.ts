import express from "express";
const routes = express.Router();
// import { MiddleWhere } from "../middlewhere/checkAuth.middlewhere";
import { UploadFileController } from "../controller/upload-file.controller";


import multer from "multer";
// var storage = multer.memoryStorage()

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, '/tmp/my-uploads')
    },
    filename: function (req, file, cb) {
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