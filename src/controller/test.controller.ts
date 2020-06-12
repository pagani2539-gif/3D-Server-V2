import { Response, Request } from "express";
import moment from "moment";
import fs from "fs";
import readline from "readline";
import mongoose from "mongoose";

import { ResponseTemplate, HandleErrorTemplate } from '../common/server-respons'
import { ResetPasswordTemplate } from "../asset/mail-template/reset-password";
import { HttpService } from "../common/http-service";
import { SensorService } from "../service/sensor.service";
import { SensorData } from "../model/sensor.model";
import { PdfkitFeature } from "../feature/pdfkit.feature";
import { TransitModel } from "../model/sensor3d-config.model";

const sensorData: Buffer = fs.readFileSync('src/asset/json/sensorData.json')

const sendHtml = async (req: Request, res: Response) => {
    try {
        const data = { title: 'hello', message: 'ResetPasswordTemplate' }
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
        let data: SensorData = JSON.parse(sensorData.toString())
        data = {
            ...data,
            lastUpdate: moment().format('YYYY-MM-DD HH:mm:ss')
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
    console.log('params', req.query);
    let url = req.query.url;
    let username = req.query.username;
    let password = req.query.password;

    try {

        let auth = Buffer.from(username + ":" + password).toString('base64')
        let header = { "Authorization": "Basic " + auth }
        let data = await HttpService.get(url, {}, header);
        console.log('sensorData', data);
        let result = await SensorService.setSensorData(data);
        return res.status(200).json(result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const setSensorData = async (req: Request, res: Response) => {
    try {
        let data: SensorData = req.body;
        data = {
            ...data,
            lastUpdate: moment().format('YYYY-MM-DD HH:mm:ss')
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

const toRadians = (angle:number) => {
    return angle * (Math.PI / 180);
}

const processLineByLine = async (req: Request, res: Response) => {
    console.log('params', req.query);
    let name = req.query.name;

    const fileStream = fs.createReadStream(`src/asset/pcd/${name}.pcd`);

    const rl = readline.createInterface({
        input: fileStream,
        crlfDelay: Infinity
    });
    // Note: we use the crlfDelay option to recognize all instances of CR LF
    // ('\r\n') in input.txt as a single line break.
    let array = [];
    let i = 0;
    for await (const line of rl) {
        // Each line in input.txt will be successively available here as `line`.
        console.log(`Line from file: ${line}`);
        array[i] = line;
        i++;
    }

    let header = array.splice(0, 16);
    let value = array.splice(17, array.length);

    let data = value.map(val => {
        let line = val.split(' ').map(v => { return parseFloat(v) });
        // return {
        //     x:line[0],
        //     y:line[1],
        //     z:line[2],
        //     color:line[3],
        // }
        let x = -(Math.cos(toRadians(150.0)) * Math.abs(line[0]) * 15.0 -
            Math.cos(toRadians(150.0)) * Math.abs(line[1]) * 30.0);
        let y = -(-Math.abs(line[0]) * 15.0 -
            Math.sin(toRadians(20.0)) * Math.abs(line[1]) * 30.0 -
            Math.abs(line[2]) * 30.0);
        return [
            x,
            y,
            line[2],
        ]

    })

    return res.status(200).json({ header: header, data: data });
}

const capture = async (req: Request, res: Response) => {
    try {
        const file: Buffer = fs.readFileSync('src/asset/image/22/2d778090-3d17-11ea-a1e0-47bcceb58b67.jpg')
        res.writeHead(200, {
            'Content-Type': 'image/jpeg',
            'Content-Length': file.length
        });
        res.end(file);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const file_pcd_download = async (req: Request, res: Response) => {
    console.log('params', req.query);
    let name = await req.query.id;

    try {
        const file = fs.readFileSync(`src/asset/pcd/${name}.pcd`);
        res.writeHead(200, {
            'Content-Type': 'text/html',
            'Content-Length': file.length
        });
        res.end(file);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const transit = async (req: Request, res: Response) => {
    console.log('params', req.query);
    let status = await req.query.status;

    try {
        const model = new TransitModel({
            _id: new mongoose.Types.ObjectId(),
            transit:status
        });
        const result = await model.save();
        return res.status(200).json(result);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const removeTemp = async (req: Request, res: Response) => {
    let date = moment().add(-90,'day').toDate();
    console.log('removeTemp',date);

    const tempDirectory = [
        {path:`public/lpr/images/${date.getFullYear()}/${+date.getMonth() + 1}/${date.getDate()}/`},
        {path:`public/sensor/img/${date.getFullYear()}/${+date.getMonth() + 1}/${date.getDate()}/`},
        {path:`public/sensor/pcd/${date.getFullYear()}/${+date.getMonth() + 1}/${date.getDate()}/`},
    ]

    for (const iterator of tempDirectory) {
        removeDirectory(iterator.path)
    }

    return res.status(200).json(true);

}

const removeDirectory = async (path:string) => {
    try {
        await fs.rmdirSync(path);
        console.log('removeDirectory',path);
    } catch (error) {
        console.log("Con't removeDirectory",path);
    }
}

export const TestController = {
    sendHtml: sendHtml,
    startJob: startJob,
    getSensorData: getSensorData,
    setSensorData: setSensorData,
    genPDF: genPDF,
    processLineByLine: processLineByLine,
    capture: capture,
    file_pcd_download: file_pcd_download,
    transit: transit,
    removeTemp: removeTemp,
}

