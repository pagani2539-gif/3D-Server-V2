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

const summarizeAsyncError = (error: any) => ({
    message: error && error.message ? error.message : String(error),
    code: error && error.code,
    status: error && error.response && error.response.status,
});

const logBackgroundTaskError = (stage: string, config: Sensor3DConfig, sensor: any, error: any) => {
    const transit = sensor && sensor.transit_begin && sensor.transit_begin[0] && sensor.transit_begin[0].$;
    console.log('[3d-processing]', JSON.stringify({
        timestamp: new Date().toISOString(),
        stage: stage,
        id: transit && transit.id,
        lane: transit && transit.lane,
        sensorServer: config.sensorServer,
        error: summarizeAsyncError(error),
    }));
};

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
                    Sensor3DService.startLPR(config, sensor)
                        .catch((error) => logBackgroundTaskError('lpr_capture_failed', config, sensor, error));
                    Sensor3DService.addPathPCD(sensor)
                        .catch((error) => logBackgroundTaskError('pcd_path_failed', config, sensor, error));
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
                            .catch((error) => logBackgroundTaskError('pcd_processing_failed', config, sensor, error));
                    }
                    // console.log('sensor_end:',sensor.transit_end)
                }
            }

        } catch (error) {
            console.log('data-err', error);
        }
    })

}

export const Stream3DFeature = {
    connect3D: connect3D
}
