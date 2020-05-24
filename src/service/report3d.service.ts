import * as handlebars from "handlebars";
import * as pdf from "html-pdf";
import fs from "fs";

import { Report3D } from "../model/report3d.model"
import { Transaction3DModel } from "../model/transaction-3d.model";
import { UploadFlieService } from "./upload-file.server";
import { ParkingTransactionModel } from "../model/parking-transaction.model";
import { ParkingBoxModel } from "../model/parking-box.model";

var moment = require('moment-timezone');

const getTransaction = async (doc: Report3D) => {
    const objectDate = buildStringToDate(doc);
    const condition = (doc.lane)
        ? { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() }, lane: doc.lane }
        : { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() } }
    // const condition = { lane: doc.lane };
    console.log('condition', condition);

    const query = await Transaction3DModel.find(condition).sort({ 'timestamp': -1 });
    return query;
}

const getTransactionAll = async (doc: any,limit:number) => {
    const objectDate = buildStringToDate(doc);
    const condition = { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() } };
    // const condition = { lane: doc.lane };
    console.log('condition', condition);

    const query = await Transaction3DModel.find(condition).sort({ 'timestamp': -1 }).limit(limit);
    return query;
}

const postTransactionTemp = async (doc: Report3D) => {
    const objectDate = buildStringToDate(doc);
    const condition = { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() }, lane: doc.lane };

    const allTransaction = await Transaction3DModel.find(condition).countDocuments();
    const transactionAll: any = await Transaction3DModel.find(condition).sort({ 'timestamp': -1 });

    let i = 0;
    let tableRow: any = transactionAll.map(async (transaction: any, i: number) => {
        const lpr = await fs.readFileSync(transaction.pathImage);
        const img = lpr.toString('base64');
        return {
            no: i + 1,
            pathPCD: transaction.pathPCD,
            pathImage: img,
            license_plate: transaction.license_plate,
            province: transaction.province,
            typeCar: transaction.typeCar,
            date: moment(transaction.stamp).add(543, 'year').format('DD-MM-YYYY').toString(),
            time: moment(transaction.stamp).format('HH:mm:ss').toString(),
            station: transaction.station,
            lane: transaction.lane,
            width: transaction.width,
            long: transaction.long,
            hight: transaction.hight,
        }
    });

    let tableHead = {
        title: 'Report 3D',
        startDate: objectDate.startDate.add(543, 'year').format('DD/MM/YYYY HH:mm').toString(),
        stopDate: objectDate.stopDate.add(543, 'year').format('DD/MM/YYYY HH:mm').toString(),
        allTransaction: allTransaction
    }

    const logo = fs.readFileSync('src/asset/image/logo.jpg');
    const img = logo.toString('base64');

    const tableData = await groubTable(15, tableHead, tableRow, img);

    const dataPdf = {
        data: tableData
    }

    const templateHtml = fs.readFileSync('src/asset/pdf-template/transaction.html', 'utf8');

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

const buildStringToDate = (doc: Report3D) => {
    const startDate = moment.tz(doc.startDate, 'DD-MM-YYYY HH:mm', 'Asia/Bangkok');
    const stopDate = moment.tz(doc.stopDate, 'DD-MM-YYYY HH:mm', 'Asia/Bangkok');
    return { startDate: startDate, stopDate: stopDate };
}

export const Report3DService = {
    getTransaction: getTransaction,
    getTransactionAll: getTransactionAll,
    postTransactionTemp: postTransactionTemp,
}