import net from "net";
import { parseStringPromise } from "xml2js";
import { Sensor3DConfig } from "../model/sensor3d-config.model";
// Service
import { Sensor3DService } from "../service/sensor3d.service";
import { SettingDeviceService } from "../service/setting-device.service";
import { CameraSnapshotService } from "../service/camera-snapshot.service";

const connect3D = async () => {
    const deviceList = await SettingDeviceService.getAll()
    // console.log('deviceList',deviceList);
    
    deviceList.forEach((sensor:any) => {
        const overviewEnabled = Boolean(sensor.overviewEnabled && sensor.overviewCameraServer);
        CameraSnapshotService.setLaneCapability(sensor.lane, overviewEnabled);
        if (overviewEnabled) {
            CameraSnapshotService.startLaneCapture(sensor.overviewCameraServer, sensor.lane);
        }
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
                    let transitEnd = sensor.transit_end[0].$;
                    let class_id = transitEnd.class_id !== undefined ? transitEnd.class_id : '0'
                    let detailedClassCode = transitEnd.classification !== undefined ? transitEnd.classification : '';
                    let acceptedClassIds = Array.isArray(config.class_id) ? config.class_id : [];
                    let acceptedDetailedCodes = Array.isArray(config.detailed_class_code) ? config.detailed_class_code : [];
                    let checkClass = acceptedClassIds.some(val=>val==class_id)
                        && (!acceptedDetailedCodes.length || acceptedDetailedCodes.some(val=>val==detailedClassCode));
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
