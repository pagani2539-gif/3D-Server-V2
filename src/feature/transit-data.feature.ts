import io from "socket.io";
import moment from "moment";
import fs from "fs";

// Model
import { TransitModel } from "../model/sensor3d-config.model";
import { Transaction3DModel } from "../model/transaction-3d.model";
import { Report3DService } from "../service/report3d.service";

const SensorStream = (server: any) => {
    const socketIo = io(server);



    // STAP 1
    socketIo.on('connection', (socket) => {
        console.log('connected socket');
        
        socket.join('summary-type', async (chanel) => {
            console.log('Transaction3DStream', chanel);
            const condition = { startDate: moment().format('DD-MM-YYYY HH:mm'), stopDate: moment().format('DD-MM-YYYY HH:mm') };
            // ให้ทำ Sevice ตาม Function S3D-06 แล้ว emit ไปยัง summary-type
            socketIo.emit('summary-type', {});
        })

        socket.join('station', async (chanel) => {
            console.log('Transaction3DStream', chanel);
            const condition = { startDate: moment().format('DD-MM-YYYY HH:mm'), stopDate: moment().format('DD-MM-YYYY HH:mm') };
            // ให้ทำ Sevice ตาม Function S3D-07 แล้ว emit ไปยัง station
            const result = await Report3DService.getTransactionAll(condition,15);
            socketIo.emit('station', result);
        })

        socket.join('graph', async (chanel) => {
            console.log('Transaction3DStream', chanel);
            const condition = { startDate: moment().format('DD-MM-YYYY HH:mm'), stopDate: moment().format('DD-MM-YYYY HH:mm') };
            // ให้ทำ Sevice ตาม Function S3D-08 แล้ว emit ไปยัง graph        
            socketIo.emit('graph', {});
        })
    })

    // STEP 2
    const TransitStream = TransitModel.watch();
    TransitStream.on('change', (data) => {
        // console.log('TransitStream',data);
        if (data.fullDocument.transit) {
            console.log('TransitStream', data.fullDocument.transit);
            const file: Buffer = fs.readFileSync('src/asset/xml/begin.xml')
            socketIo.emit('data', file);
        } else {
            console.log('TransitStream', data.fullDocument.transit);
            const file: Buffer = fs.readFileSync('src/asset/xml/end.xml')
            socketIo.emit('data', file);
        }
    })

    // STEP 3
    const Transaction3DStream = Transaction3DModel.watch();
    Transaction3DStream.on('change', async (data) => {
        console.log('Transaction3DStream', data);
        const condition = { startDate: moment().format('DD-MM-YYYY HH:mm'), stopDate: moment().format('DD-MM-YYYY HH:mm') };

        // ให้ทำ Sevice ตาม Function S3D-06 แล้ว emit ไปยัง summary-type
        socketIo.emit('summary-type', {});

        // ให้ทำ Sevice ตาม Function S3D-07 แล้ว emit ไปยัง station
        const result = await Report3DService.getTransactionAll(condition,15);
        socketIo.emit('station', result);

        // ให้ทำ Sevice ตาม Function S3D-08 แล้ว emit ไปยัง graph        
        socketIo.emit('graph', {});
    })
}

export const StreamTransitFeature = {
    SensorStream: SensorStream
}