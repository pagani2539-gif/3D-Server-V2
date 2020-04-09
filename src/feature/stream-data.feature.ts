import io from "socket.io";
import moment from "moment";

// Model
import { SensorModel, SensorSchema } from "../model/sensor.model";
import { ParkingBoxModel } from "../model/parking-box.model";
import { ParkingRowModel } from "../model/parking-row.model";
import { ParkingModel, ParkStats } from "../model/parking-stats.model";
import { ParkingLEDModel } from "../model/parking-broadled.model";

// Service
import { ParkingLEDService } from "../service/parking-led.service";
import { SensorService } from "../service/sensor.service";
import { SockerService } from "../service/socker.service";
import { ParkingBoxService } from "../service/parking-box.service";
import { ParkingStatsService } from "../service/parking-stats.service";
import { ParkingRowService } from "../service/parking-row.service";
import { ParkingTransactionService } from "../service/parking-transaction.service";
import { CounterModel } from "../model/counter.model";
import { CounterService } from "../service/counter.service";
import { ReportService } from "../service/report.service";

const parkingStream = (server: any) => {
    const socketIo = io(server);



    // STAP 1
    socketIo.on('connection', () => {
        console.log('connected socket');
    })

    // STEP 2
    const SensorStream = SensorModel.watch();
    SensorStream.on('change', (sensorState) => {
        // ให้ทำ Sevice ตาม Function PKS-11
        console.log("SensorChangeStatus has changed. PKS-11")
        SensorService.sensorChangeStatus(sensorState.documentKey._id)
            .then(() => {
                console.log("SensorChangeStatus update success. PKS-11");
            }).catch((error) => {
                console.log("SensorChangeStatus error. PKS-11", error);
            });

    })

    // STEP 3
    const ParkingBoxStream = ParkingBoxModel.watch()
    ParkingBoxStream.on('change', (boxState) => {
        // ให้ทำ Sevice ตาม Function PKS-12
        console.log("ParkingBox has changed. PKS-12");
        if (boxState.operationType != 'delete') {

            ParkingBoxService.parkingBoxUpdateRow(boxState.documentKey._id)
                .then(() => {
                    console.log("ParkingBox update success. PKS-12");
                    // ให้ทำ Sevice ตาม Function PKS-14
                    console.log("ParkingTransacion update. PKS-14");
                    if (boxState.operationType != 'remove') {
                        ParkingTransactionService.saveTransaction(boxState.documentKey._id)
                            .then(() => {
                                console.log("ParkingTransacion update success. PKS-14");
                            }).catch((error) => {
                                console.log("ParkingTransacion update error. PKS-14", error);
                            });
                    }
                }).catch((error) => {
                    console.log("ParkingBox update error. PKS-12", error);
                });
        }

    })

    // STEP 4
    const ParkingRowStream = ParkingRowModel.watch()
    ParkingRowStream.on('change', async (rowState) => {
        // ให้ทำ Sevice ตาม Function PKS-13
        console.log("ParkingRow has changed", rowState);
        if (rowState.operationType != 'delete') {
            ParkingRowService.get(rowState.documentKey._id).then((_parkingRowData: any) => {
                let parkingRowData: any = null;
                if (_parkingRowData) {
                    console.log('loadParkingRowData success');
                    parkingRowData = _parkingRowData.toObject()
                } else {
                    console.log('loadParkingRowData', null);
                }
                console.log("parkingStat update. PKS-13");
                ParkingStatsService.parkingStatUpdate(parkingRowData.parkingID).then(async () => {
                    console.log("parkingStat update success. PKS-13");
                    // ให้ทำ Sevice ตาม Function PKS-16 เพื่อนำข้อมูลมา emit
                    const result = await SockerService.getParkingRow();
                    socketIo.emit('parking', result);
                }).catch((error) => {
                    console.log("parkingStat update error. PKS-13", error);
                })
            }).catch((error: any) => {
                console.log("ParkingBox update error. PKS-12", error);
            });
        } else {
            // clear box when remove Row
            console.log("clear box when remove Row", rowState.documentKey._id)
            ParkingBoxModel.deleteMany({ 'rowID': rowState.documentKey._id }).exec().then((res) => {
                ParkingStatsService.getFirst().then((parkingStats) => {
                    if (parkingStats) {
                        console.log("parkingStat getByCode", parkingStats.toJSON());
                        ParkingStatsService.parkingStatUpdate(parkingStats.toJSON()._id).then(async () => {
                            console.log("parkingStat update success. PKS-13");
                            // ให้ทำ Sevice ตาม Function PKS-16 เพื่อนำข้อมูลมา emit
                            const result = await SockerService.getParkingRow();
                            socketIo.emit('parking', result);
                        }).catch((error) => {
                            console.log("parkingStat update error. PKS-13", error);
                        })
                    } else {
                        console.log("parkingStat getByCode", parkingStats);
                    }
                }).catch(error => {
                    console.log("getByCode Error", error)
                })
            }).catch(error => {
                console.log("clear box when remove Row Error", error)
            })

        }

    });

    // STEP 5
    const ParkingStream = ParkingModel.watch()
    ParkingStream.on('change', async (parkingState) => {

        // ให้ทำ Sevice ตาม Function PKS-15
        console.log("parkingStat update. PKS-15");
        if (parkingState.operationType != 'delete') {

            let ParkingStats: any = await ParkingStatsService.get(parkingState.documentKey._id)

            if (ParkingStats.status) {
                // isOpentPark

                // updateCouter
                const countIn = await CounterService.counter('in');
                const countOut = await CounterService.counter('out');
                const usePark = await ReportService.getCountTransactionByStatus(moment().set('hour', 0).set('minute', 0).toDate(), moment().set('hour', 23).set('minute', 59).toDate(), 'parking');
                socketIo.emit('counter', { in: countIn, out: countOut, usePark: usePark });

                // updateBoardLED
                ParkingLEDService.updateBoardLED(parkingState.documentKey._id).then(async () => {
                    console.log("parkingLED update success. PKS-15");
                    // ให้ทำ Sevice ตาม Function PKS-17 เพื่อนำข้อมูลมา emit
                    const result = await SockerService.getParkingStats();
                    socketIo.emit('parkingStats', result);
                }).catch((error) => {
                    console.log("parkingLED update error. PKS-15", error);
                })
            } else {
                // isClosePark
                ParkingLEDService.resetLED(parkingState.documentKey._id).then(async () => {
                    console.log("resetLED success. PKS-15");
                    // ให้ทำ Sevice ตาม Function PKS-17 เพื่อนำข้อมูลมา emit
                    const result = await SockerService.getParkingStats();
                    socketIo.emit('parkingStats', result);
                }).catch((error) => {
                    console.log("resetLED error. PKS-15", error);
                })
            }

        }

    });

    // STEP 6
    const ParkingLEDStream = ParkingLEDModel.watch()
    ParkingLEDStream.on('change', async (ledState) => {
        console.log("led change", ledState.operationType)
        console.log("led change", ledState.documentKey)
        // มี service แล้ว
        // documentKey
        // operationType
        if (ledState.operationType == 'update') {
            ParkingLEDService.setLED(ledState.documentKey._id)
        }

    })

    // STEP 7
    const CounterStream = CounterModel.watch()
    CounterStream.on('change', async (counterState) => {
        console.log("Counter change", counterState)
        // ให้ทำ Sevice ตาม Function PKS-18
        // updateCouter
        const countIn = await CounterService.counter('in');
        const countOut = await CounterService.counter('out');
        const usePark = await ReportService.getCountTransactionByStatus(moment().set('hour', 0).set('minute', 0).toDate(), moment().set('hour', 23).set('minute', 59).toDate(), 'parking');
        socketIo.emit('counter', { in: countIn, out: countOut, usePark: usePark });

    })

    socketIo.on('connection', (socket) => {
        console.log('connected socket ');


        socket.join('parking', async (chanel) => {
            console.log("parking connected")
            // ให้ทำ Sevice ตาม Function PKS-16 เพื่อนำข้อมูลมา emit
            const result = await SockerService.getParkingRow();
            socketIo.emit('parking', result);
        })

        socket.join('parkingStats', async (chanel) => {
            console.log("parking connected")
            // ให้ทำ Sevice ตาม Function PKS-17 เพื่อนำข้อมูลมา emit
            const result = await SockerService.getParkingStats();
            socketIo.emit('parkingStats', result);
        })

        socket.join('counter', async (chanel) => {
            console.log("counter connected")
            // ให้ทำ Sevice ตาม Function PKS-18 เพื่อนำข้อมูลมา emit
            // updateCouter
            const countIn = await CounterService.counter('in');
            const countOut = await CounterService.counter('out');
            const usePark = await ReportService.getCountTransactionByStatus(moment().set('hour', 0).set('minute', 0).toDate(), moment().set('hour', 23).set('minute', 59).toDate(), 'parking');
            socketIo.emit('counter', { in: countIn, out: countOut, usePark: usePark });
        })

    });
}

export const StreamDataFeature = {
    parkingStream: parkingStream
}