import SerialPort from "serialport";
import { ParkingLED } from "../model/parking-broadled.model";

const sendData = async (parkingLED: ParkingLED) => {
    
    const port = new SerialPort(`${parkingLED.port}`,
        { autoOpen: false, baudRate: parkingLED.baudRate, dataBits: 8, stopBits: 1, }
    );

    const code = await converDatatoLED(parkingLED.idBroad,parkingLED.chanelLED)

    console.log('code', code);
    let buf = Buffer.alloc(12, `${code}`, 'hex');
    console.log('Buf', buf);

    if (port.isOpen) {
        console.log('SerialPort isOpen')
        port.write(buf, (err) => {
            if (err) {
                console.log('Error on write: ', err.message)
                return 'Error on write';
            }
            console.log('message written')
            port.close()
            return 'message written';
        })
    } else {
        console.log('SerialPort isClose')
        port.open((err) => {
            if (err) {
                console.log('Error on open: ', err)
                return 'Error on open';
            }
            console.log('SerialPort open')
            // return 'SerialPort open';
            port.write(buf, (err) => {
                if (err) {
                    console.log('Error on write: ', err.message)
                    return 'Error on write';
                }
                console.log('message written')
                port.close()
                return 'message written';
            })
        })
    }
    return true;
}

const converDatatoLED = (ID:string,scoreList:number[])=>{
    
    // let code = "";
    // scoreList.forEach(val=>{
    //     code = code+''+numberTo32Bit(val)
    // })

    // return `${ID}31${code}0D0A`;
    return `${ID}${numberTo32Bit(scoreList[0])}${numberTo32Bit(scoreList[1])}${numberTo32Bit(scoreList[2])}${numberTo32Bit(scoreList[3])}0D0A`;
}

const numberTo32Bit = (number:number)=>{
    let count:number = (number)?number:0

    if(count<10){
        return `303${count}`
    }else if(count>=10&&count<100){
        let str = count.toString()
        return `3${str.charAt(0)}3${str.charAt(1)}`
    }else{
        return `3030`
    }
}

// 02 31---> 30 38 31 30 31 38 37 38 <---0d 0a
// เลขที่จะนำขึ้นป้าย จะแบ่งออกเป็น 2 ชุด ต่อหนึ่งแถว
// 30 38 -- 31 30 -- 31 38 -- 37 38  จะได้ทั้งหมด 4 แถว
// จะส่งเลขอะไรก็เปลี่ยนเลขหลังสุด 
// 30---> 0
// 31---> 1
// 39---> 9

export const BroadLedFeature = {
    sendData: sendData,
}