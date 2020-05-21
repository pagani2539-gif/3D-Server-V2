import { Sensor3DConfig } from "../model/sensor3d-config.model";

export const sensor3dConfig: Sensor3DConfig[] = [
    {
        lane: 1,
        sensorServer: 'http://192.168.204.61:12876', // เซ็นเซอร์ตรวจจับเมื่อวัตถุผ่าน
        cameraServer: 'http://192.168.204.63/capture', // ดาวน์โหลดรูปภาพวัตถุที่ผ่านกล้อง
        pcdServer: 'http://192.168.204.61:12876/file_pcd_download', // ดาวน์โหลดไฟล์ pcd (Modal 3D)
        ocrServer: 'http:/host:5000/plateDetect' // แปลงภาพเ็น ตัวอักษร
    },
    {
        lane: 2,
        sensorServer: 'http://192.168.204.62:12876',
        cameraServer: 'http://192.168.204.64/capture',
        pcdServer: 'http://192.168.204.62:12876/file_pcd_download',
        ocrServer: 'http:/host:5000/plateDetect'
    }
];

export const sensor3dConfigDev: Sensor3DConfig[] = [
    {
        lane: 1,
        sensorServer: 'http://119.59.113.155:9091',
        cameraServer: 'http://119.59.113.155:9091/test/capture',
        pcdServer: 'http://119.59.113.155:9091/test/file_pcd_download',
        ocrServer: 'http://0c441765.ngrok.io/plateDetect'
    }
];

export const sensor3dConfigLocal: Sensor3DConfig[] = [
    {
        lane: 1,
        sensorServer: 'http://localhost:9090',
        cameraServer: 'http://localhost:9090/test/capture',
        pcdServer: 'http://localhost:9090/test/file_pcd_download',
        ocrServer: 'http://0c441765.ngrok.io/plateDetect'
    }
];