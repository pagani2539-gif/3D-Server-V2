import { Sensor3DConfig } from "../model/sensor3d-config.model";

export const sensor3dConfig: Sensor3DConfig[] = [
    {
        lane: 1,
        sensorServer: '192.168.204.61', // เซ็นเซอร์ตรวจจับเมื่อวัตถุผ่าน
        sensorPort:12876,
        cameraServer: 'http://192.168.204.63/capture', // ดาวน์โหลดรูปภาพวัตถุที่ผ่านกล้อง
        pcdServer: 'http://192.168.204.61/file_pcd_download.php', // ดาวน์โหลดไฟล์ pcd (Modal 3D)
    },
    {
        lane: 2,
        sensorServer: '192.168.204.62',
        sensorPort:12876,
        cameraServer: 'http://192.168.204.64/capture',
        pcdServer: 'http://192.168.204.62/file_pcd_download.php',
    }
];

export const sensor3dConfigDev: Sensor3DConfig[] = [
    {
        lane: 1,
        sensorServer: 'http://119.59.113.155:9091',
        sensorPort:12876,
        cameraServer: 'https://aiforthai.in.th/files/lpr-ex.jpg',
        pcdServer: 'http://119.59.113.155:9091/test/file_pcd_download',
    }
];

export const sensor3dConfigLocal: Sensor3DConfig[] = [
    {
        lane: 1,
        sensorServer: 'http://localhost:9090',
        sensorPort:12876,
        cameraServer: 'https://aiforthai.in.th/files/lpr-ex.jpg',
        pcdServer: 'http://localhost:9090/test/file_pcd_download',
    }
];

export const ocrServer = 'http://0ff8ec90.ngrok.io/plateDetect'; // แปลงภาพเ็น ตัวอักษร
