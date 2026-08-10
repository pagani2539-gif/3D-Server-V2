import * as handlebars from "handlebars";
import * as pdf from "html-pdf";
import { RuntimePaths } from "../config/runtime-paths";
import fs from "fs";

import { Report3D } from "../model/report3d.model"
import { Transaction3DModel } from "../model/transaction-3d.model";
import { ReportFileService } from "./report-file.service";
import { ReportPdfHeader, ReportPdfPresenter } from "./report-pdf.presenter";

import moment from "moment-timezone";
import { DateTimeService } from "../common/datetime-service";
import { Buffer } from "buffer";
import { CarType } from "../constant/car-type";

const getTransaction = async (doc: Report3D) => {
    const objectDate = DateTimeService.buildStringToDate(doc);
    const start = objectDate.startDate.toDate();
    const stop = objectDate.stopDate.clone().endOf('minute').toDate();
    const condition = (doc.lane)
        ? { timestamp: { $gte: start, $lte: stop }, lane: doc.lane }
        : { timestamp: { $gte: start, $lte: stop } }
    // const condition = { lane: doc.lane };
    console.log('condition', condition);

    const pipeline = [
        { $match: condition }, // Your filtering condition goes here
        { $sort: { 'timestamp': -1 } } // Sorting by timestamp in ascending order
      ];
      const query = await Transaction3DModel.aggregate(pipeline).allowDiskUse(true);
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
            name: type.type_name_th
        })

    }

    // console.log('transaction', transaction);


    return transaction;
}

const getTransactionSummary = async (doc: Report3D) => {
    const listDate = DateTimeService.generateListDate(doc.startDate, doc.stopDate);
    console.log('listDate', listDate);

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
const getTransactionAndHourByDatetime = async (doc: Report3D) => {


    let start = moment(doc.startDate, 'DD-MM-YYYY HH:mm').toDate()
    let end = moment(doc.stopDate, 'DD-MM-YYYY HH:mm').toDate()
    let transaction: any[] = await Transaction3DModel.aggregate([
        {
            $match: {
                stamp: { "$gte": start, "$lte": end, },
                typeCar: {
                    $in: ['4', '5', '6', '7', '8']
                }
            }
        },
        {
            $addFields: {
                hour: { $hour: { date: "$stamp", timezone: "Asia/Bangkok" } },
                hourRange: { $range: [0, 24, 1] },
            }
        },
        {
            $unwind: {
                path: "$hourRange",
            }
        },
        {
            $group: {

                _id: {
                    datetime: "$hourRange",
                },
                count: {
                    $sum: {
                        $cond: [
                            {
                                $and: [
                                    {
                                        $eq: ["$hourRange", "$hour"]
                                    },
                                ]
                            },
                            1, 0]
                    }
                }


            }

        },

        {
            $group: {
                _id: "$_id.datetime",
                total: { "$sum": "$count" },
            }
        },
        { $sort: { "_id": 1 } },
        {
            $project: {
                _id: 0,
                hour: '$_id',
                total: '$total',
            }
        },
        // { $sort: { "_id": 1 } },

    ])
    return transaction

}
const getTransactionAndDaysByDatetime = async (doc: Report3D) => {


    let start = moment(doc.startDate, 'DD-MM-YYYY HH:mm').toDate()
    let end = moment(doc.stopDate, 'DD-MM-YYYY HH:mm').toDate()
    let transaction: any[] = await Transaction3DModel.aggregate([
        {
            $match: {
                stamp: { "$gte": start, "$lte": end, },
                typeCar: {
                    $in: ['4', '5', '6', '7', '8']
                }
            }
        },
        {
            $addFields: {
                day: { $dayOfMonth: { date: "$stamp", timezone: "Asia/Bangkok" } },
                dayRange: { $range: [1, 32, 1] },
            }
        },
        {
            $unwind: {
                path: "$dayRange",
            }
        },
        {
            $group: {

                _id: {
                    datetime: "$dayRange",
                },
                count: {
                    $sum: {
                        $cond: [
                            {
                                $and: [
                                    {
                                        $eq: ["$dayRange", "$day"]
                                    },
                                ]
                            },
                            1, 0]
                    }
                }


            }

        },

        {
            $group: {
                _id: "$_id.datetime",
                total: { "$sum": "$count" },
            }
        },
        { $sort: { "_id": 1 } },
        {
            $project: {
                _id: 0,
                day: '$_id',
                total: '$total',
            }
        },
        // { $sort: { "_id": 1 } },

    ])
    return transaction

}
const getTransactionAndMonthsByDatetime = async (doc: Report3D) => {


    let start = moment(doc.startDate, 'DD-MM-YYYY HH:mm').toDate()
    let end = moment(doc.stopDate, 'DD-MM-YYYY HH:mm').toDate()
    let transaction: any[] = await Transaction3DModel.aggregate([
        {
            $match: {
                stamp: { "$gte": start, "$lte": end, },
                typeCar: {
                    $in: ['4', '5', '6', '7', '8']
                }
            }
        },
        {
            $addFields: {
                month: { $month: { date: "$stamp", timezone: "Asia/Bangkok" } },
                monthRange: { $range: [1, 13, 1] },
            }
        },
        {
            $unwind: {
                path: "$monthRange",
            }
        },
        {
            $group: {

                _id: {
                    datetime: "$monthRange",
                },
                count: {
                    $sum: {
                        $cond: [
                            {
                                $and: [
                                    {
                                        $eq: ["$monthRange", "$month"]
                                    },
                                ]
                            },
                            1, 0]
                    }
                }


            }

        },

        {
            $group: {
                _id: "$_id.datetime",
                total: { "$sum": "$count" },
            }
        },
        { $sort: { "_id": 1 } },
        {
            $project: {
                _id: 0,
                month: '$_id',
                total: '$total',
            }
        },
        // { $sort: { "_id": 1 } },

    ])
    return transaction

}
const getTransactionAndYearByDatetime = async (doc: Report3D) => {


    let start = moment(doc.startDate, 'DD-MM-YYYY HH:mm').toDate()
    let end = moment(doc.stopDate, 'DD-MM-YYYY HH:mm').toDate()
    let transaction: any[] = await Transaction3DModel.aggregate([
        {
            $match: {
                stamp: { "$gte": start, "$lte": end, },
                typeCar: {
                    $in: ['4', '5', '6', '7', '8']
                }
            }
        },
        {
            $addFields: {
                year: { $year: { date: "$stamp", timezone: "Asia/Bangkok" } },
            }
        },
      
        {
            $group: {

                _id: {
                    datetime: "$year",
                },
                count: {
                    $sum: {
                        $cond: [
                            {
                                $and: [
                                    {
                                        $eq: ["$year", "$year"]
                                    },
                                ]
                            },
                            1, 0]
                    }
                }


            }

        },

        {
            $group: {
                _id: "$_id.datetime",
                total: { "$sum": "$count" },
            }
        },
        { $sort: { "_id": 1 } },
        {
            $project: {
                _id: 0,
                year: '$_id',
                total: '$total',
            }
        },
        // { $sort: { "_id": 1 } },

    ])
    return transaction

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

    const transactionAll: any = await Transaction3DModel.find(condition).sort({ 'timestamp': -1 });

    let tableRow: any[] = [];
    for (let index = 0; index < transactionAll.length; index++) {
        tableRow[index] = await ReportPdfPresenter.presentReportPdfTransaction(
            transactionAll[index],
            index + 1,
            readfile,
        );
    }

    const formatReportDate = (value: moment.Moment) => {
        const buddhistYear = value.year() + 543;
        return `${value.format('DD/MM')}/${buddhistYear} ${value.format('HH:mm')}`;
    }
    const tableHead: ReportPdfHeader = {
        title: 'รายงานการตรวจวัดยานพาหนะด้วยระบบ 3D',
        startDate: formatReportDate(objectDate.startDate),
        stopDate: formatReportDate(objectDate.stopDate),
        allTransaction: transactionAll.length,
        generatedAt: formatReportDate(moment().tz('Asia/Bangkok')),
    };

    const logo = fs.readFileSync(RuntimePaths.assetPath('image', 'logo.jpg'));
    const img = logo.toString('base64');

    const dataPdf = ReportPdfPresenter.buildReportPdf(tableHead, tableRow, img, 4);

    const templateHtml = fs.readFileSync(RuntimePaths.assetPath('pdf-template', 'transaction.html'), 'utf8');

    const template = handlebars.compile(templateHtml);
    const html = template(dataPdf);
    const options = {
        format: 'A4',
        border: {
            top: '8mm',
            right: '8mm',
            bottom: '8mm',
            left: '8mm',
        },
    };
    const PDF = await createPDF(html, options);
    const hashId = await ReportFileService.add({ contentType: 'application/pdf', file: PDF });
    return hashId._id;
}

const createPDF = (html: any, options: any) => new Promise(((resolve, reject) => {
    pdf.create(html, options).toBuffer((err, buffer) => {
        if (err !== null) { reject(err); }
        else { resolve(buffer); }
    });
}));

const readfile = async (path: any) => {
    try {
        let lpr = await fs.readFileSync(RuntimePaths.resolveStoredPath(path));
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
    getTransactionAndHourByDatetime: getTransactionAndHourByDatetime,
    getTransactionAndDaysByDatetime: getTransactionAndDaysByDatetime,
    getTransactionAndMonthsByDatetime: getTransactionAndMonthsByDatetime,
    getTransactionAndYearByDatetime: getTransactionAndYearByDatetime,
}
