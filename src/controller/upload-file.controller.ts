import { Response, Request } from "express";
import fs from "fs";
import Joi from "joi";
import { UploadFlieService } from "../service/upload-file.server";
import { ResponseTemplate, HandleErrorTemplate } from "../common/server-respons";
import { SearchSchema } from "../validator/validate";
import Jimp from "jimp";


const uploadImags = async (req: Request, res: Response) => {
    const file = req.file;
    console.log('filse', file);
    
    if (file == null) {
        return HandleErrorTemplate(res, 400, 'ไม่พบไฟล์');
    }

    var img = fs.readFileSync(req.file.path);
    var encode_image = img.toString('base64');
    // Define a JSONobject for the image attributes for saving to database
    var finalImg = {
        contentType: req.file.mimetype,
        file: new Buffer(encode_image, 'base64')
    };


    try {
        const result = await UploadFlieService.add(finalImg);
        console.log(`http://localhost:8080/file/download-imags?id=${result._id}`);
        return ResponseTemplate(res, 200, {_id:result._id,path:`file/download-imags?id=${result._id}`});
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }

}

const downloadImags = async (req: Request, res: Response) => {

    const id = req.query.id;
    // const w = (req.query.w)?parseInt(req.query.w):256;
    // const h = (req.query.h)?parseInt(req.query.h):Jimp.AUTO;

    console.log('params', req.query);


    try {
        const result: any = await UploadFlieService.get(id);

        if (!result) {
            return HandleErrorTemplate(res, 400, 'ไม่พบข้อมูล');
        }

        // console.log('result',result);
        let type = result.contentType;
        console.log('contentType', type);
        let file = new Buffer(result.file);
        // console.log('buffer', file);
        // const image = await Jimp.read(file);

        // const newImage = await image.resize(w, h, Jimp.RESIZE_BEZIER).getBufferAsync(Jimp.MIME_JPEG);

        // console.log('newImage',newImage);
        

        let base64 = file.toString('base64');
        // console.log('base64',base64);
        console.log(`http://localhost:8080/file/download-imags?id=${result._id}`);
        let fileBase64 = `data:${type};base64,${base64}`;
        
        res.writeHead(200, {
            'Content-Type': type,
            'Content-Length': file.length
        });
        res.end(file);

    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }

}

const downloadImagsBySize = async (req: Request, res: Response) => {

    const id = req.query.id;
    const w = (req.query.w)?parseInt(req.query.w):256;
    const h = (req.query.h)?parseInt(req.query.h):Jimp.AUTO;

    console.log('params', req.query);


    try {
        const result: any = await UploadFlieService.get(id);

        if (!result) {
            return HandleErrorTemplate(res, 400, 'ไม่พบข้อมูล');
        }

        // console.log('result',result);
        let type = result.contentType;
        console.log('contentType', type);
        let file = new Buffer(result.file);
        // console.log('buffer', file);
        const image = await Jimp.read(file);

        const newImage = await image.resize(w, h, Jimp.RESIZE_BEZIER).getBufferAsync(Jimp.MIME_JPEG);

        // console.log('newImage',newImage);
        

        let base64 = file.toString('base64');
        // console.log('base64',base64);
        console.log(`http://localhost:8080/file/download-imags?id=${result._id}`);
        let fileBase64 = `data:${type};base64,${base64}`;
        
        res.writeHead(200, {
            'Content-Type': type,
            'Content-Length': newImage.length
        });
        res.end(newImage);

    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }

}

const getAll = async (req:Request,res:Response)=>{

    const params = {
        keyword: req.query.keyword,
        pageSize: parseInt(req.query.pageSize),
        pageIndex: parseInt(req.query.pageIndex),
    };
    const validate = await Joi.validate(params, SearchSchema).error;
    if (validate) {
        return HandleErrorTemplate(res, 400, validate.message);
    }

    try {
        const result = await UploadFlieService.getAll(params.keyword, params.pageSize, params.pageIndex);
        return ResponseTemplate(res, 200, result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const downloadFile = async (req: Request, res: Response) => {

    const id = req.query.id;
    // const w = (req.query.w)?parseInt(req.query.w):256;
    // const h = (req.query.h)?parseInt(req.query.h):Jimp.AUTO;

    console.log('params', req.query);


    try {
        const result: any = await UploadFlieService.get(id);

        if (!result) {
            return HandleErrorTemplate(res, 400, 'ไม่พบข้อมูล');
        }

        console.log('result',result);
        let type = result.contentType;
        console.log('contentType', type);
        let file = new Buffer(result.file);
        // let file = Buffer.alloc(result.file.length,result.file,'utf8');
        
        res.writeHead(200, {
            'Content-Type': type,
            'Content-Length': file.length
        });
        res.end(file);

    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }

}



export const UploadFileController = {
    uploadImags: uploadImags,
    downloadImags: downloadImags,
    downloadImagsBySize: downloadImagsBySize,
    downloadFile: downloadFile,
    getAll: getAll,
}