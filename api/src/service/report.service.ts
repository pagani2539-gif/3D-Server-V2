import * as handlebars from "handlebars";
import * as pdf from "html-pdf";
import { RuntimePaths } from "../config/runtime-paths";
import fs from "fs";

import { Report, ReportByDate } from "../model/report.model"
import { UploadFlieService } from "./upload-file.server";
import { ParkingTransactionModel } from "../model/parking-transaction.model";
import { ParkingBoxModel } from "../model/parking-box.model";

var moment = require('moment-timezone');

const getTransaction = async (doc: Report) => {
    const objectDate = buildStringToDate(doc);
    const condition = { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() }, status: 'parking' };
    const query = await ParkingTransactionModel.find(condition).sort({ 'timestamp': -1 });
    return query;
}

const getCountTransaction = async (doc: ReportByDate) => {
    const result = []
    for (const data of doc.dateList) {
        const objectDate = buildStringToDate(data);
        const condition = { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() }, status: 'parking' };
        const count = await ParkingTransactionModel.find(condition).countDocuments();
        result.push({ count: count, data: data });
    }

    return result;
}

const getCountTransactionByStatus = async (start:Date,end:Date,status:string) => {
    const condition = { timestamp: { $gte: start, $lte: end }, status: status };
    const result = await ParkingTransactionModel.find(condition).countDocuments();

    return result;
}

const postTransaction = async (doc: Report) => {
    const objectDate = buildStringToDate(doc);
    const condition = { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() }, status: 'parking' };
    
    const total = await ParkingTransactionModel.find(condition).countDocuments()
    
    const parkingBoxModelAll: any = await ParkingBoxModel.find({}).sort({ 'timestamp': -1 });
    let result: any = [];
    for (const parkingBox of parkingBoxModelAll) {
        Object.assign(condition, { parkingBoxName: parkingBox.name });
        let lastDataDocument = await ParkingTransactionModel.findOne({ parkingBoxName: parkingBox.name }).sort({ 'timestamp': -1 });
        let count = await ParkingTransactionModel.find(condition).countDocuments()
        result.push({
            ...parkingBox.toObject(),
            count:count,
            lastData: lastDataDocument
        });
    }

    return {
        total:total,
        boxList:result
    };
}

const postTransactionTemp = async (doc: Report) => {
    const objectDate = buildStringToDate(doc);
    const condition = { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() }, status: 'parking' };
    
    const allTransaction = await ParkingTransactionModel.find(condition).countDocuments();
    const parkingBoxModelAll: any = await ParkingBoxModel.find({}).sort({ 'timestamp': -1 });
    let parkingBoxDataAll: any = [];
    let i = 0;
    for (const parkingBox of parkingBoxModelAll) {
        Object.assign(condition, { parkingBoxName: parkingBox.name });

        const lastDataDocument = await ParkingTransactionModel.findOne({ parkingBoxName: parkingBox.name }).sort({ 'timestamp': -1 });
        let lastData = (lastDataDocument) ? lastDataDocument.toObject() : null;

        if (!lastData) {
            lastData = {
                timestamp: new Date(),
                status: ''
            };
        }

        parkingBoxDataAll[i] = {
            no: i + 1,
            sensorID: parkingBox.sensorID,
            parkingBoxName: parkingBox.name,
            timestamp: moment(lastData.timestamp).add(543, 'year').format('DD-MM-YYYY HH:mm').toString(),
            timeIn: (lastData.status == 'parking') ? moment(lastData.timestamp).add(543, 'year').format('DD-MM-YYYY HH:mm').toString() : '-',
            timeOut: (lastData.status == 'empty') ? moment(lastData.timestamp).add(543, 'year').format('DD-MM-YYYY HH:mm').toString() : '-',
            timeDis: (lastData.status == 'disconnect') ? moment(lastData.timestamp).add(543, 'year').format('DD-MM-YYYY HH:mm').toString() : '-',
            count: await ParkingTransactionModel.find(condition).countDocuments()
        }
        i++;
    }

    let tableHead = {
        title: 'Report Parking',
        startDate: objectDate.startDate.add(543, 'year').format('DD/MM/YYYY HH:mm').toString(),
        stopDate: objectDate.stopDate.add(543, 'year').format('DD/MM/YYYY HH:mm').toString(),
        allTransaction: allTransaction
    }

    const logo = fs.readFileSync(RuntimePaths.assetPath('image', 'logo.jpg'));
    const img = logo.toString('base64');

    parkingBoxDataAll = await groubTable(15, tableHead, parkingBoxDataAll, img);

    const dataPdf = {
        data: parkingBoxDataAll
    }

    const templateHtml = fs.readFileSync(RuntimePaths.assetPath('pdf-template', 'transaction.html'), 'utf8');

    const template = handlebars.compile(templateHtml);
    const html = template(dataPdf);
    const options = { format: 'A4' };
    const PDF = await createPDF(html, options);
    const hashId = await UploadFlieService.add({ contentType: 'application/pdf', file: PDF });
    return hashId._id;
}

const createPDF = (html: any, options: any) => new Promise(((resolve, reject) => {
    pdf.create(html, options).toBuffer((err, buffer) => {
        if (err !== null) { reject(err); }
        else { resolve(buffer); }
    });
}));

const groubTable = (pageSize: number, tableHead: any, data: any[], img: string) => {
    let result: any[] = [];
    let page = Math.ceil(data.length / pageSize);

    for (let index = 0; index < page; index++) {
        let start = index * pageSize;
        let end = +start + pageSize;
        result[index] = {
            logo: img,
            title: tableHead.title,
            startDate: tableHead.startDate,
            stopDate: tableHead.stopDate,
            allTransaction: tableHead.allTransaction,
            table: data.slice(start, end)
        }
    }

    return result;
}

const buildStringToDate = (doc: Report) => {
    const startDate = moment.tz(doc.startDate, 'DD-MM-YYYY HH:mm', 'Asia/Bangkok');
    const stopDate = moment.tz(doc.stopDate, 'DD-MM-YYYY HH:mm', 'Asia/Bangkok');
    return { startDate: startDate, stopDate: stopDate };
}

export const ReportService = {
    getTransaction: getTransaction,
    getCountTransaction: getCountTransaction,
    postTransaction: postTransaction,
    postTransactionTemp: postTransactionTemp,
    getCountTransactionByStatus: getCountTransactionByStatus,
}
