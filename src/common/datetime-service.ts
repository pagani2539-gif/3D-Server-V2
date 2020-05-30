import moment from "moment-timezone";

const stringISOtoDate = (value: string) => {
    // console.log('input', value);
    let reslut = moment.tz(value,'YYYY-MM-DD HH:mm:ss.SSS','Asia/Bangkok').toDate()
    // console.log('output', reslut);
    return reslut;
}

const getDateNow = () => {
    let value = new Date();
    let reslut = moment.tz(value.toISOString(),'YYYY-MM-DD HH:mm:ss.SSS','Asia/Bangkok').toDate()
    // console.log('getDateNow', reslut);
    return reslut;
}

const buildStringToDate = (doc: any) => {
    const startDate = moment.tz(doc.startDate, 'DD-MM-YYYY HH:mm', 'Asia/Bangkok');
    const stopDate = moment.tz(doc.stopDate, 'DD-MM-YYYY HH:mm', 'Asia/Bangkok');
    return { startDate: startDate, stopDate: stopDate };
}

export const DateTimeService = {
    stringISOtoDate: stringISOtoDate,
    getDateNow: getDateNow,
    buildStringToDate: buildStringToDate,
}