import net from "net";
import { Sensor3DConfig } from "../model/sensor3d-config.model";
import { SensorEvent, parseSensorEvent } from "../common/sensor-event";
import { SensorXmlFramer } from "../common/sensor-xml-framer";
// Service
import { Sensor3DService } from "../service/sensor3d.service";
import { SettingDeviceService } from "../service/setting-device.service";
import { CameraSnapshotService } from "../service/camera-snapshot.service";
import { SensorOperationsService } from "../service/sensor-operations.service";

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
    // Sensor sockets are opened before recovery work so a restart minimizes
    // the interval in which live TCP events cannot be received.
    Sensor3DService.recoverPendingPCDJobs()
        .catch((error) => console.log('[3d-processing]', JSON.stringify({
            timestamp: new Date().toISOString(), stage: 'pcd_backfill_recovery_failed', error: summarizeAsyncError(error),
        })));
}
function sleep(ms:number) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
const reconnect3D =async (config: Sensor3DConfig, attempt: number) => {
    const delayMs = Math.min(30000, 2000 * Math.pow(2, Math.min(attempt, 4)));
    await sleep(delayMs)
    console.log('reconnect3D',new Date());
    sensor3D(config, attempt);
}

const summarizeAsyncError = (error: any) => ({
    message: error && error.message ? error.message : String(error),
    code: error && error.code,
    status: error && error.response && error.response.status,
});

const logBackgroundTaskError = (stage: string, config: Sensor3DConfig, sensor: any, error: any) => {
    const transit = sensor && (
        (sensor.transit_begin && sensor.transit_begin[0] && sensor.transit_begin[0].$)
        || (sensor.transit_end && sensor.transit_end[0] && sensor.transit_end[0].$)
        || (sensor.transit_discard && sensor.transit_discard[0] && sensor.transit_discard[0].$)
    );
    console.log('[3d-processing]', JSON.stringify({
        timestamp: new Date().toISOString(),
        stage: stage,
        id: transit && transit.id,
        lane: transit && transit.lane,
        sensorServer: config.sensorServer,
        error: summarizeAsyncError(error),
    }));
};

const handleSensorEvent = async (config: Sensor3DConfig, event: SensorEvent) => {
    SensorOperationsService.recordSensorEvent(config, event)
        .catch((error) => logBackgroundTaskError('sensor_telemetry_failed', config, event.sensor, error));
    const sensor = event.sensor;
    if (event.type === 'transit_begin') {
        console.log('transit_begin', event.attributes.time_iso || event.attributes.time_iso_ms);
        Sensor3DService.startLPR(config, sensor)
            .catch((error) => logBackgroundTaskError('lpr_capture_failed', config, sensor, error));
        Sensor3DService.addPathPCD(config, sensor)
            .catch((error) => logBackgroundTaskError('pcd_path_failed', config, sensor, error));
        return;
    }

    if (event.type === 'transit_discard') {
        Sensor3DService.discardTransit(config, sensor)
            .catch((error) => logBackgroundTaskError('transit_discard_failed', config, sensor, error));
        return;
    }

    if (event.type !== 'transit_end') return;
    const transitEnd = event.attributes;
    const classId = transitEnd.class_id !== undefined ? transitEnd.class_id : '0';
    const detailedClassCode = transitEnd.classification !== undefined ? transitEnd.classification : '';
    const acceptedClassIds = Array.isArray(config.class_id) ? config.class_id : [];
    const acceptedDetailedCodes = Array.isArray(config.detailed_class_code) ? config.detailed_class_code : [];
    const accepted = acceptedClassIds.some(value => value == classId)
        && (!acceptedDetailedCodes.length || acceptedDetailedCodes.some(value => value == detailedClassCode));
    if (accepted) {
        Sensor3DService.addPCD(config, sensor)
            .catch((error) => logBackgroundTaskError('pcd_processing_failed', config, sensor, error));
    }
};

const sensor3D = (config: Sensor3DConfig, reconnectAttempt = 0) => {
    var client = new net.Socket();
    const framer = new SensorXmlFramer();
    let processing = Promise.resolve();
    let connectedAt = 0;
    let reconnectScheduled = false;
    client.connect(config.sensorPort, config.sensorServer, () => {
        connectedAt = Date.now();
        console.log('Connected 3DScan lane =>', config.lane);
        SensorOperationsService.recordConnection(config, true)
            .catch((error) => logBackgroundTaskError('sensor_connection_telemetry_failed', config, undefined, error));
    }).setKeepAlive(true,5000);
    client.on('close',   ()=>{
        console.log('Close 3DScan Error lane =>', config.lane);
        client.unref();
        client.destroy();
        SensorOperationsService.recordConnection(config, false)
            .catch((error) => logBackgroundTaskError('sensor_connection_telemetry_failed', config, undefined, error));
        if (!reconnectScheduled) {
            reconnectScheduled = true;
            const nextAttempt = connectedAt && Date.now() - connectedAt >= 60000 ? 0 : reconnectAttempt + 1;
            reconnect3D(config, nextAttempt).catch((error) => logBackgroundTaskError('sensor_reconnect_failed', config, undefined, error));
        }
    });
    client.on('error', (error) => {
        console.log('Connected 3DScan Error lane =>', config.lane, error);
        client.unref();
        client.destroy();
        // reconnect3D(config)
    })

    client.on('data', (data: Buffer) => {
        const batch = framer.push(data);
        if (batch.discardedBytes || batch.overflowed) {
            console.log('[sensor-ingestion]', JSON.stringify({
                timestamp: new Date().toISOString(),
                stage: batch.overflowed ? 'buffer_overflow' : 'stream_resynchronized',
                lane: config.lane,
                sensorServer: config.sensorServer,
                discardedBytes: batch.discardedBytes,
            }));
            SensorOperationsService.recordParseIssue(config, batch.overflowed ? 'buffer_overflow' : 'stream_resynchronized', batch.discardedBytes)
                .catch((error) => logBackgroundTaskError('sensor_parse_telemetry_failed', config, undefined, error));
        }
        batch.frames.forEach((frame) => {
            processing = processing
                .then(() => parseSensorEvent(frame))
                .then((event) => handleSensorEvent(config, event))
                .catch((error) => logBackgroundTaskError('sensor_event_failed', config, undefined, error));
        });
    })

}

export const Stream3DFeature = {
    connect3D: connect3D
}
