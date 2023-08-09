import io from "socket.io-client";
import net, { SocketConstructorOpts } from "net";
import moment from "moment";
import { parseStringPromise } from "xml2js";
import { Sensor3DConfig } from "../model/sensor3d-config.model";
// Service
import { Sensor3DService } from "../service/sensor3d.service";
import { SettingDeviceService } from "../service/setting-device.service";

const connect3D = async () => {
    const deviceList = await SettingDeviceService.getAll()
    // console.log('deviceList',deviceList);
    
    deviceList.forEach((sensor:any) => {
        sensor3D(sensor);
    })
}
function sleep(ms:number) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
const reconnect3D =async (config: Sensor3DConfig) => {
    await sleep(2000)
    console.log('reconnect3D',new Date());
    sensor3D(config);
}

const sensor3D = (config: Sensor3DConfig) => {
    var client = new net.Socket();
    client.connect(config.sensorPort, config.sensorServer, () => {
        console.log('Connected 3DScan lane =>', config.lane);
    }).setKeepAlive(true,5000);
    client.on('close',   ()=>{
        console.log('Close 3DScan Error lane =>', config.lane);
        client.unref();
        client.destroy();
        reconnect3D(config)
    });
    client.on('error', (error) => {
        console.log('Connected 3DScan Error lane =>', config.lane, error);
        client.unref();
        client.destroy();
        // reconnect3D(config)
    })

    client.on('data', async (data: any) => {
        try {
            let result = await parseStringPromise(data);
            let sensor = result.sensor;
            if (sensor.transit_begin) {
                console.log('transit_begin',sensor.transit_begin[0].$.time_iso);
                if(Array.isArray(sensor.transit_begin)){
                    Sensor3DService.addLPR(config, sensor)
                    Sensor3DService.addPathPCD(sensor)
                }
            } 

            if (sensor.transit_end) {
                // console.log('transit_end');
                if(Array.isArray(sensor.transit_end)){
                    let class_id = sensor.transit_end[0].$.class_id !== undefined ?sensor.transit_end[0].$.class_id:'0'
                    let checkClass = config.class_id.some(val=>val==class_id)
                    if(checkClass){
                        Sensor3DService.addPCD(config, sensor)
                    }
                    // console.log('sensor_end:',sensor.transit_end)
                }
            }

        } catch (error) {
            console.log('data-err', error);
        }
    })

    // client.on('data', async (data: any) => {
    //     try {
    //         let result = await parseStringPromise(data);
    //         let sensor = result.sensor;
    //         if (sensor.transit_begin) {
    //             console.log('transit_begin', data);
    //             Sensor3DService.addLPR(config, sensor)
    //             // console.log('sensor_begin:',sensor.transit_begin)
    //         } else {
    //             console.log('transit_end', data);
    //             Sensor3DService.addPCD(config, sensor)
    //             // console.log('sensor_end:',sensor.transit_end)
    //         }
    //     } catch (error) {
    //         console.log('data-err', error);
    //     }
    // })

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
    //             console.log('sensor_end:',sensor.transit_end)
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
