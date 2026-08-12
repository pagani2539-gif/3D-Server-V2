import io from "socket.io";
import moment from "moment";
import fs from "fs";

// Model
import { TransitModel } from "../model/sensor3d-config.model";
import { Transaction3DModel } from "../model/transaction-3d.model";
import { Report3DService } from "../service/report3d.service";
import { RuntimePaths } from "../config/runtime-paths";
import { AuthenticationService } from "../service/authentication.service";
import { HttpSecurity } from "../config/http-security";

let socketIo: any;

const attachSocket = (server: any) => {
    if (socketIo) return socketIo;
    socketIo = io(server, {
        allowRequest: (req: any, callback: (error: string | null, success: boolean) => void) => {
            callback(null, HttpSecurity.isOriginAllowed(req && req.headers && req.headers.origin));
        },
    } as any);

    socketIo.use((socket: any, next: any) => {
        const queryToken = socket.handshake && socket.handshake.query && socket.handshake.query.token;
        const headerToken = socket.handshake && socket.handshake.headers && socket.handshake.headers.authorization;
        AuthenticationService.verifyIdToken(queryToken || headerToken)
            .then((userData: any) => {
                if (userData && userData.mustChangePassword === true) {
                    return next(new Error('Password change required'));
                }
                socket.userData = userData;
                next();
            })
            .catch(() => next(new Error('Authentication failed')));
    });



    // STAP 1
    socketIo.on('connection', (socket: any) => {
        console.log('connected socket');

        socket.join('summary-type', async (chanel: any) => {
            console.log('Transaction3DStream', chanel);
            const condition = {
                startDate: moment().set('hour', 0).set('minute', 0).format('DD-MM-YYYY HH:mm').toString(),
                stopDate: moment().set('hour', 23).set('minute', 59).format('DD-MM-YYYY HH:mm').toString()
            };
            // ให้ทำ Sevice ตาม Function S3D-06 แล้ว emit ไปยัง summary-type
            const result = await Report3DService.getCountTransactionByType(condition);
            socketIo.emit('summary-type', result);
        })

        socket.join('station', async (chanel: any) => {
            console.log('Transaction3DStream', chanel);
            const condition = {
                startDate: moment().set('hour', 0).set('minute', 0).format('DD-MM-YYYY HH:mm').toString(),
                stopDate: moment().set('hour', 23).set('minute', 59).format('DD-MM-YYYY HH:mm').toString()
            };
            // ให้ทำ Sevice ตาม Function S3D-07 แล้ว emit ไปยัง station
            const result = await Report3DService.getTransactionAll(condition, 15);
            socketIo.emit('station', result);
        })

        socket.join('graph', async (chanel: any) => {
            console.log('Transaction3DStream', chanel);
            // ให้ทำ Sevice ตาม Function S3D-08 แล้ว emit ไปยัง graph   
            const result_08 = await Report3DService.getCountTransaction24Hr();
            socketIo.emit('graph', result_08);
        })
    })
    return socketIo;
}

const SensorStream = (server: any) => {
    attachSocket(server);

    // STEP 2
    const TransitStream = TransitModel.watch();
    TransitStream.on('change', (data) => {
        // console.log('TransitStream',data);
        if (data.fullDocument.transit) {
            // console.log('TransitStream', data.fullDocument.transit);
            const file: Buffer = fs.readFileSync(RuntimePaths.assetPath('xml', 'begin.xml'))
            socketIo.emit('data', file);
        } else {
            // console.log('TransitStream', data.fullDocument.transit);
            const file: Buffer = fs.readFileSync(RuntimePaths.assetPath('xml', 'end.xml'))
            socketIo.emit('data', file);
        }
    })

    // STEP 3
    const Transaction3DStream = Transaction3DModel.watch();
    Transaction3DStream.on('change', async (data) => {
        // console.log('Transaction3DStream', data.fullDocument);
        const condition = {
            startDate: moment().set('hour', 0).set('minute', 0).format('DD-MM-YYYY HH:mm').toString(),
            stopDate: moment().set('hour', 23).set('minute', 59).format('DD-MM-YYYY HH:mm').toString()
        };

        // ให้ทำ Sevice ตาม Function S3D-06 แล้ว emit ไปยัง summary-type
        const result_06 = await Report3DService.getCountTransactionByType(condition);
        socketIo.emit('summary-type', result_06);

        // ให้ทำ Sevice ตาม Function S3D-07 แล้ว emit ไปยัง station
        const result_07 = await Report3DService.getTransactionAll(condition, 30);
        socketIo.emit('station', result_07);

        // ให้ทำ Sevice ตาม Function S3D-08 แล้ว emit ไปยัง graph
        const result_08 = await Report3DService.getCountTransaction24Hr();
        socketIo.emit('graph', result_08);

        if(data.operationType == 'insert'){
            console.log('[transaction-stream]', JSON.stringify({
                timestamp: new Date().toISOString(),
                stage: 'insert_received',
                transactionId: data.fullDocument && data.fullDocument._id,
                id: data.fullDocument && data.fullDocument.id,
                lane: data.fullDocument && data.fullDocument.lane
            }));
        }
    })
}

export const StreamTransitFeature = {
    SensorStream: SensorStream,
    attachSocket: attachSocket,
}
