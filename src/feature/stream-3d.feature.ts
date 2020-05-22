import io from "socket.io-client";
import moment from "moment";
import { parseStringPromise } from "xml2js";
import { sensor3dConfigDev, sensor3dConfigLocal, sensor3dConfig } from "../config/sensor-3d";
import { Sensor3DConfig } from "../model/sensor3d-config.model";
// Service
import { Sensor3DService } from "../service/sensor3d.service";

const connect3D = () => {
    sensor3dConfig.forEach(sensor=>{
        sensor3D(sensor);
    })
}

const sensor3D = (config:Sensor3DConfig) => {
    let socket = io(config.sensorServer);

    socket.on('connect', () => {
        console.log('sensor3D', socket.connected);
        console.log('connect');
    });
    socket.on('data', async (data: any) => {
        try {            
            // console.log('data', data);
            let result = await parseStringPromise(data);
            let sensor = result.sensor;
            if(sensor.transit_begin){
                Sensor3DService.addLPR(config,sensor)
                // console.log('sensor_begin:',sensor.transit_begin)
            }else{
                Sensor3DService.addPCD(config,sensor)
                // console.log('sensor_end:',sensor.transit_end)
            }
        } catch (error) {
            console.log('data-err', error);
        }
    });
    socket.on('disconnect', () => {
        console.log('disconnect');
    });

}

export const Stream3DFeature = {
    connect3D: connect3D
}
