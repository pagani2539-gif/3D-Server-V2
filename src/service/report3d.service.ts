import * as handlebars from "handlebars";
import * as pdf from "html-pdf";
import fs from "fs";

import { Report3D } from "../model/report3d.model"
import { Transaction3DModel } from "../model/transaction-3d.model";
import { UploadFlieService } from "./upload-file.server";

import moment from "moment-timezone";
import { DateTimeService } from "../common/datetime-service";
import { Buffer } from "buffer";
import { CarType } from "../constant/car-type";

const getTransaction = async (doc: Report3D) => {
    const objectDate = DateTimeService.buildStringToDate(doc);
    const condition = (doc.lane)
        ? { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() }, lane: doc.lane }
        : { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() } }
    // const condition = { lane: doc.lane };
    // console.log('condition', condition);

    const query = await Transaction3DModel.find(condition).sort({ 'timestamp': -1 });
    return query;
}

const countTransactionByType = async (doc: Report3D, type: string) => {
    const objectDate = DateTimeService.buildStringToDate(doc);
    const condition = (doc.lane)
        ? { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() }, typeCar: type, lane: doc.lane }
        : { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() }, typeCar: type }
    // const condition = { lane: doc.lane };
    // console.log('condition', condition);

    const query = await Transaction3DModel.find(condition).countDocuments();
    return query;
}

const getCountTransactionByType = async (doc: any) => {    
    let data = CarType;
    let transaction: any[] = [];
    for (const type of data) {
        let count = await countTransactionByType(doc, type.class_id.toString())
        //    console.log(type,count);

        transaction.push({
            type: type.class_id.toString(),
            count: count,
            name:type.type_name_th
        })

    }

    // console.log('transaction', transaction);


    return transaction;
}

const getTransactionSummary = async (doc: Report3D) => {
    const listDate = DateTimeService.generateListDate(doc.startDate,doc.stopDate);
    console.log('listDate',listDate);

    let transaction: any[] = [];
    for (const iterator of listDate) {
        let count = await getCountTransactionByType(iterator)
        transaction.push({
            ...iterator,
            count: count,
        })
    }

    return transaction;
}

const countTransaction = async (doc: any) => {
    const objectDate = DateTimeService.buildStringToDate(doc);
    const condition = (doc.lane)
        ? { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() }, lane: doc.lane }
        : { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() } }
    // const condition = { lane: doc.lane };
    // console.log('condition', condition);

    const query = await Transaction3DModel.find(condition).countDocuments();
    return query;
}


const getCountTransaction24Hr = async () => {
    let data = []
    let transaction: any[] = [];
    for (let index = 0; index < 24; index++) {
        data.push(
            {
                startDate: moment().set('hour', index).set('minute', 0).format('DD-MM-YYYY HH:mm').toString(),
                stopDate: moment().set('hour', +index + 1).set('minute', 0).format('DD-MM-YYYY HH:mm').toString()
            },
        )
    }

    for (const doc of data) {

        let count = await countTransaction(doc);
        transaction.push([
            moment(doc.stopDate, 'DD-MM-YYYY HH:mm').toDate().getTime(),
            count
        ])
    }

    // console.log('transaction', transaction);


    return transaction;
}

const getTransactionAll = async (doc: any, limit: number) => {
    const objectDate = DateTimeService.buildStringToDate(doc);
    const condition = { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() } };
    // const condition = { lane: doc.lane };
    // console.log('condition', condition);

    const query = await Transaction3DModel.find(condition).sort({ 'timestamp': -1 }).limit(limit);
    return query;
}

const postTransactionTemp = async (doc: Report3D) => {
    const objectDate = DateTimeService.buildStringToDate(doc);

    const condition = (doc.lane)
        ? { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() }, lane: doc.lane }
        : { timestamp: { $gte: objectDate.startDate.toDate(), $lte: objectDate.stopDate.toDate() } }

    const allTransaction = await Transaction3DModel.find(condition).countDocuments();
    const transactionAll: any = await Transaction3DModel.find(condition).sort({ 'timestamp': -1 });
    
    let i = 0;
    let tableRow: any[] = [];
    for (const transaction of transactionAll) {
        let lpr;
        lpr = await readfile(transaction.pathImage);
        let img = lpr.toString('base64');
        tableRow[i] = {
            no: i + 1,
            pathPCD: transaction.pathPCD,
            pathImage: img,
            license_plate: transaction.license_plate,
            province: transaction.province,
            typeCar: CarType[transaction.typeCar].type_name_th,
            date: moment(transaction.stamp).add(543, 'year').format('DD-MM-YYYY').toString(),
            time: moment(transaction.stamp).add(17,'hour').format('HH:mm:ss').toString(),
            station: transaction.station,
            lane: transaction.lane,
            width: transaction.width/100,
            long: transaction.long/100,
            hight: transaction.hight/100,
        }
        
        i++;
    }

    let tableHead = {
        title: 'Report 3D',
        startDate: objectDate.startDate.add(543, 'year').format('DD/MM/YYYY HH:mm').toString(),
        stopDate: objectDate.stopDate.add(543, 'year').format('DD/MM/YYYY HH:mm').toString(),
        allTransaction: allTransaction
    }

    const logo = fs.readFileSync('src/asset/image/logo.jpg');
    const img = logo.toString('base64');

    const tableData = await groubTable(7, tableHead, tableRow, img);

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

const readfile = async (path:any)=>{
    try {
        let lpr = await fs.readFileSync(path);
        return lpr;
    } catch (error) {
        return new Buffer([])        
    }
}

export const Report3DService = {
    getTransaction: getTransaction,
    getTransactionAll: getTransactionAll,
    postTransactionTemp: postTransactionTemp,
    getCountTransactionByType: getCountTransactionByType,
    getCountTransaction24Hr: getCountTransaction24Hr,
    getTransactionSummary: getTransactionSummary,
}