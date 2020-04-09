import socket_io  from "socket.io";
var io = socket_io(9080);
import { ChatService } from "../service/chat.service";
import { AuthenticationService } from "../service/authentication.service";
import { NotificationService } from "../service/notification.service";


// Model
import { SensorModel } from "../model/sensor.model";
import { ParkingBoxModel } from "../model/parking-box.model";
import { ParkingRowModel } from "../model/parking-row.model";
import { ParkingModel } from "../model/parking-stats.model";
import { ParkingLEDModel } from "../model/parking-broadled.model";
import { CounterModel } from "../model/counter.model";

// STAP 1
io.on('connection', () => {
  console.log('connected socket');
})

// STAP 2
const SensorStream = SensorModel.watch();
SensorStream.on('change', (sensorState) => {
  console.log("sensor change", sensorState)
  // ให้ทำ Sevice ตาม Function PKS-11
})

// STEP 3
const ParkingBoxStream = ParkingBoxModel.watch()
ParkingBoxStream.on('change', (boxState) => {
  console.log("box change", boxState)
  // ให้ทำ Sevice ตาม Function PKS-12
  // ให้ทำ Sevice ตาม Function PKS-14
})



// STEP 4
const ParkingRowStream = ParkingRowModel.watch()
ParkingRowStream.on('change', (rowState) => {
  console.log("row change", rowState)
  // ให้ทำ Sevice ตาม Function PKS-13
  // ให้ทำ Sevice ตาม Function PKS-16 เพื่อนำข้อมูลมา emit
  io.emit('parking', rowState)
})



// STEP 5
const ParkingStream = ParkingModel.watch()
ParkingStream.on('change', (parkingState) => {
  console.log("parking change", parkingState)
  // ให้ทำ Sevice ตาม Function PKS-15
  // ให้ทำ Sevice ตาม Function PKS-17 เพื่อนำข้อมูลมา emit
  io.emit('parkingStats', parkingState)
})



// STEP 6
const ParkingLEDStream = ParkingLEDModel.watch()
ParkingLEDStream.on('change', (ledState) => {
  console.log("change", ledState)
  // มี service แล้ว
})

// STEP 7
const CounterStream = CounterModel.watch()
CounterStream.on('change', (counterState) => {
  console.log("Counter change", counterState)
  // มี service แล้ว
})

io.on('connection', ()=> {
  console.log('connected socket ');
});

export const socketSteam = io;