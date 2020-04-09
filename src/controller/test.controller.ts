import { Response, Request } from "express";
import { ResponseTemplate, HandleErrorTemplate } from '../common/server-respons'
import fs from "fs";
import { ResetPasswordTemplate } from "../asset/mail-template/reset-password";
import { HttpService } from "../common/http-service";
import { SensorService } from "../service/sensor.service";
import { SensorData } from "../model/sensor.model";
import moment from "moment";
import { PdfkitFeature } from "../feature/pdfkit.feature";

const sensorData:Buffer = fs.readFileSync('src/asset/json/sensorData.json')

const sendHtml = async (req: Request, res: Response) => {
    try {
        const data = { title: 'hello',message:'ResetPasswordTemplate' }
        // const html = fs.readFileSync('src/asset/mail-template/reset-password.html');
        // return res.status(200).render('',obj,(err, html)=>{res.send(html)})
        return res.status(200).send(ResetPasswordTemplate(data));
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const genPDF = async (req: Request, res: Response) => {
    try {
        // const data = { title: 'hello',message:'ResetPasswordTemplate' }
        // const html = fs.readFileSync('src/asset/mail-template/reset-password.html');
        // return res.status(200).render('',obj,(err, html)=>{res.send(html)})
        const result = await PdfkitFeature.example()
        return res.status(200).send(result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const startJob = async (req: Request, res: Response) => {
    try {
        let data:SensorData = JSON.parse( sensorData.toString() )
        data = {
            ...data,
            lastUpdate:moment().format('YYYY-MM-DD HH:mm:ss')
        }
        // console.log('sensorData',data.data[0]);
        
        // await SensorService.add(data.data[0]);
        await SensorService.setSensorData(data);

        const result = await SensorService.getAll();
        // console.log('result',result);
        // let result = await CronJsob.startJob();
        return res.status(200).json(result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const getSensorData = async (req: Request, res: Response) => {
    console.log('params',req.query);
    let url = req.query.url;
    let username = req.query.username;
    let password = req.query.password;
    
    try {
        
        let auth =Buffer.from(username+":"+password).toString('base64')
        let header = {"Authorization":"Basic "+auth}
        let data = await HttpService.get(url,{},header);
        console.log('sensorData',data);
        let result = await SensorService.setSensorData(data);
        return res.status(200).json(result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const setSensorData = async (req: Request, res: Response) => {
    try {
        let data:SensorData = req.body;
        data = {
            ...data,
            lastUpdate:moment().format('YYYY-MM-DD HH:mm:ss')
        }
        // console.log('sensorData',data.data[0]);
        
        // await SensorService.add(data.data[0]);
        await SensorService.setSensorData(data);

        const result = await SensorService.getAll();
        // console.log('result',result);
        // let result = await CronJsob.startJob();
        return res.status(200).json(result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

export const TestController = {
    sendHtml: sendHtml,
    startJob: startJob,
    getSensorData: getSensorData,
    setSensorData: setSensorData,
    genPDF: genPDF,
}

