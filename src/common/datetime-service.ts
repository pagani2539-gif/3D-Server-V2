import moment from "moment-timezone";

const stringISOtoDate = (value: string) => {
    // console.log('input', value);
    let reslut = moment.tz(value,'YYYY-MM-DD HH:mm:ss.SSS','Asia/Bangkok').toDate()
    // console.log('output', reslut);
    return reslut;
}

const getDateNow = () => {
    let value = new Date();
    let reslut = moment.tz(value.toISOString(),'YYYY-MM-DD HH:mm:ss.SSS','Asia/Bangkok').add(14,'hour').toDate()
    // console.log('getDateNow', reslut);
    return value;
}

const buildStringToDate = (doc: any) => {
    // const startDate = moment.tz(doc.startDate, 'DD-MM-YYYY HH:mm', 'Asia/Bangkok').add(7,'hour');
    // const stopDate = moment.tz(doc.stopDate, 'DD-MM-YYYY HH:mm', 'Asia/Bangkok').add(7,'hour');
    const startDate = moment.tz(doc.startDate, 'DD-MM-YYYY HH:mm', 'Asia/Bangkok')
    const stopDate = moment.tz(doc.stopDate, 'DD-MM-YYYY HH:mm', 'Asia/Bangkok')
    return { startDate: startDate, stopDate: stopDate };
}

const generateListDate = (start:string,end:string) =>{
    let a = moment(start,'DD-MM-YYYY HH:mm');
    let b = moment(end,'DD-MM-YYYY HH:mm');
    let diff = b.diff(a, 'days')+1;
    console.log('diff',diff);
    
    let listDate = [];
    for (let index = 0; index < diff; index++) {
        const startDate = moment(start,'DD-MM-YYYY HH:mm').add(index,'day').set('hour',0).set('minute',0).toDate();
        const stopDate = moment(startDate).set('hour',23).set('minute',59).toDate();

        listDate[index] = {startDate:startDate,stopDate:stopDate};        
    }

    return listDate;
}

export const DateTimeService = {
    stringISOtoDate: stringISOtoDate,
    getDateNow: getDateNow,
    buildStringToDate: buildStringToDate,
    generateListDate: generateListDate,
}