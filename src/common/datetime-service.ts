import moment from "moment-timezone";

const stringISOtoDate = (value: string) => {
    // console.log('input', value);
    let reslut = moment(value,'YYYY-MM-DD HH:mm:ss.SSS',).tz('Asia/Bangkok').add('hour',7).toDate()
    // console.log('output', reslut);
    return reslut;
}

const getDateNow = () => {
    let reslut = moment.tz('Asia/Bangkok').add('hour',7).toDate()
    // console.log('getDateNow', reslut);
    return reslut;
}

const buildStringToDate = (doc: any) => {
    const startDate = moment.tz(doc.startDate, 'DD-MM-YYYY HH:mm', 'Asia/Bangkok').add('hour',7);
    const stopDate = moment.tz(doc.stopDate, 'DD-MM-YYYY HH:mm', 'Asia/Bangkok').add('hour',7);
    return { startDate: startDate, stopDate: stopDate };
}

export const DateTimeService = {
    stringISOtoDate: stringISOtoDate,
    getDateNow: getDateNow,
    buildStringToDate: buildStringToDate,
}