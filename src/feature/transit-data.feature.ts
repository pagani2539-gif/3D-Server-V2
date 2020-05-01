import io from "socket.io";
import moment from "moment";
import fs from "fs";

// Model
import { TransitModel } from "../model/sensor3d-config.model";

const SensorStream = (server: any) => {
    const socketIo = io(server);



    // STAP 1
    socketIo.on('connection', () => {
        console.log('connected socket');
    })

    // STEP 2
    const TransitStream = TransitModel.watch();
    TransitStream.on('change', (data) => {
        // console.log('TransitStream',data);
        if(data.fullDocument.transit){   
            console.log('TransitStream',data.fullDocument.transit);   
            const file: Buffer = fs.readFileSync('src/asset/xml/begin.xml')      
            socketIo.emit('data', file);
        }else{
            console.log('TransitStream',data.fullDocument.transit);         
            const file: Buffer = fs.readFileSync('src/asset/xml/end.xml')      
            socketIo.emit('data', file);
        }        
    })
}

export const StreamTransitFeature = {
    SensorStream: SensorStream
}