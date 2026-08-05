import { Sensor3DConfig } from "../model/sensor3d-config.model";

export const sensor3dConfig: Sensor3DConfig[] = [
    {
        lane: 1,
        sensorServer: '192.168.204.61', // เซ็นเซอร์ตรวจจับเมื่อวัตถุผ่าน
        sensorPort:12876,
        cameraServer: 'http://192.168.204.63/capture', // ดาวน์โหลดรูปภาพวัตถุที่ผ่านกล้อง
        pcdServer: 'http://192.168.204.61/file_pcd_download.php', // ดาวน์โหลดไฟล์ pcd (Modal 3D)
        class_id:['4','5','6','7','8']
    },
    {
        lane: 2,
        sensorServer: '192.168.204.62',
        sensorPort:12876,
        cameraServer: 'http://192.168.204.64/capture',
        pcdServer: 'http://192.168.204.62/file_pcd_download.php',
        class_id:['4','5','6','7','8']
    }
];

export const sensor3dConfigDev: Sensor3DConfig[] = [
    {
        lane: 1,
        sensorServer: 'http://localhost:9090',
        sensorPort:12876,
        cameraServer: 'http://localhost:9090/test/capture',
        pcdServer: 'http://localhost:9090/test/file_pcd_download',
        class_id:['4','5','6','7','8']
    }
];

export const sensor3dConfigLocal: Sensor3DConfig[] = [
    {
        lane: 1,
        sensorServer: 'http://localhost:9090',
        sensorPort:12876,
        cameraServer: 'http://localhost:9090/test/capture',
        pcdServer: 'http://localhost:9090/test/file_pcd_download',
        class_id:['4','5','6','7','8']
    }
];

export const ocrServer = 'http://localhost:5000/plateDetect'; // แปลงภาพเป็น ตัวอักษร
