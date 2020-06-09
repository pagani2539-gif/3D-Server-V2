import io from "socket.io-client";
import net, { SocketConstructorOpts } from "net";
import moment from "moment";
import { parseStringPromise } from "xml2js";
import { sensor3dConfigDev, sensor3dConfigLocal, sensor3dConfig } from "../config/sensor-3d";
import { Sensor3DConfig } from "../model/sensor3d-config.model";
// Service
import { Sensor3DService } from "../service/sensor3d.service";

const connect3D = () => {
    sensor3dConfig.forEach(sensor => {
        sensor3D(sensor);
    })
}

const reconnect3D = () => {
    console.log('reconnect3D');
    sensor3dConfig.forEach(sensor => {
        sensor3D(sensor);
    })
}

const sensor3D = (config: Sensor3DConfig) => {

    var client = new net.Socket();
    client.connect(config.sensorPort, config.sensorServer, () => {
        console.log('Connected 3DScan lane =>', config.lane);
        let timerId = setInterval(() => {
            if(!client.connecting){
                reconnect3D()
            }else{
                console.log('connecting3D');                
            }
        }, 2000);
    })
    client.on('error', (error) => {
        console.log('Connected 3DScan Error lane =>', config.lane, error);
        // client.connect(config.sensorPort, config.sensorServer, () => {
        //     console.log('Connected 3DScan lane =>', config.lane);
        // })
    })

    client.on('data', async (data: any) => {
        try {
            let result = await parseStringPromise(data);
            let sensor = result.sensor;
            if (sensor.transit_begin) {
                console.log('transit_begin', sensor);
                if(Array.isArray(sensor.transit_begin)){
                    Sensor3DService.addLPR(config, sensor)
                    // console.log('sensor_begin:',sensor.transit_begin)
                }
            } else {
                console.log('transit_end', sensor);
                if(Array.isArray(sensor.transit_end)){
                    Sensor3DService.addPCD(config, sensor)
                }
                // console.log('sensor_end:',sensor.transit_end)
            }
        } catch (error) {
            console.log('data-err', error);
        }
    })

    // let socket = io(config.sensorServer);

    // socket.on('connect', () => {
    //     console.log('sensor3D', socket.connected);
    //     console.log('connect');
    // });
    // socket.on('data', async (data: any) => {
    //     try {
    //         // console.log('data', data);
    //         let result = await parseStringPromise(data);
    //         let sensor = result.sensor;
    //         if (sensor.transit_begin) {
    //             Sensor3DService.addLPR(config, sensor)
    //             // console.log('sensor_begin:',sensor.transit_begin)
    //         } else {
    //             Sensor3DService.addPCD(config, sensor)
    //             // console.log('sensor_end:',sensor.transit_end)
    //         }
    //     } catch (error) {
    //         console.log('data-err', error);
    //     }
    // });
    // socket.on('disconnect', () => {
    //     console.log('disconnect');
    // });

}

export const Stream3DFeature = {
    connect3D: connect3D
}
