import mongoose from "mongoose";

import { ParkingLED, ParkingLEDModel } from "../model/parking-broadled.model";
import { ParkingSetting } from "../constant/parking-setting";
import { BroadLedFeature } from "../feature/broadled.feature";
import { ParkingBoxService } from "./parking-box.service";
import { ParkingRowService } from "./parking-row.service";

const getAll = async (name: string) => {
    const result = await ParkingLEDModel.find({ 'name': name })
    return result;
}

const get = async (id: any) => {
    const result = await ParkingLEDModel.findById(id)
    return result;
}

const add = async (doc: ParkingLED) => {
    const model = new ParkingLEDModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await model.save();
    return result;
}

const update = async (doc: ParkingLED) => {
    const result = await ParkingLEDModel.updateOne({ _id: doc._id }, { $set: doc }).exec();
    return result;
}

const remove = async (_id: any) => {
    const result = await ParkingLEDModel.remove({ _id: _id }).exec();
    return result;
}


const setLED = async (id: any) => {
    const result = await get(id)
    const defulat: ParkingLED = { baudRate: 9600, idBroad: '02', port: 'COM1', parkingID: '', chanelLED: [0, 0, 0, 0, 0, 0] }
    const ledResult: ParkingLED = (result) ? result.toObject() : defulat
    console.log('ledResult', ledResult)

    BroadLedFeature.sendData(ledResult)
}

const updateBoardLED = (parkingID: any) => {
    return new Promise<any>((resolve, reject) => {
        // fixed data limit = 5
        const limit = 5;
        ParkingRowService.getWithLimitByParkingID(parkingID, limit).then((_parkingRowList) => {
            if (_parkingRowList == null) {
                console.log('loadParkingRowData', null);
                reject()
            } else {
                console.log('loadParkingRowData success');
                ParkingLEDModel.where('parkingID', parkingID).exec().then((_parkingLED) => {
                    let parkingLED: any = null;
                    if (_parkingLED) {
                        console.log('loadParkingLEDData success');
                        parkingLED = _parkingLED[0].toObject()
                    } else {
                        console.log('loadParkingLEDData', null);
                        reject()
                    }
                    let chanelLED = [0, 0, 0, 0, 0, 0];
                    // Start at 1,index 0 is sum all empty. Size 6
                    let i = 1;
                    let sumEmpty = 0;
                    for (let parkingRowData of _parkingRowList) {
                        chanelLED[i] = parkingRowData.toObject().empty;
                        sumEmpty = sumEmpty + (parkingRowData.toObject().empty | 0);
                        i++;
                    }
                    parkingLED.chanelLED = dynamicLED(_parkingRowList,sumEmpty);
                    update(parkingLED).then(() => {
                        resolve();
                    }).catch(error => {
                        reject(error);
                    });
                }).catch(error => {
                    reject(error);
                });
            }
        }).catch(error => {
            reject(error);
        });
    });
}

const resetLED = async (parkingID: any) => {
    const result = await ParkingLEDModel.findOneAndUpdate({ parkingID: parkingID }, { chanelLED: [0, 0, 0, 0, 0, 0] })
    return result;
}

const dynamicLED = (_parkingRowList:mongoose.Document[],sumEmpty:number) => {
    let numRow = _parkingRowList.length
    let chanelLED = [0, 0, 0, 0, 0, 0]
    let dynamic = chanelLED.map((chanel,i)=>{
        let res = (_parkingRowList[i])?_parkingRowList[i].toObject().empty:0
        return res
    })

    dynamic[numRow] = sumEmpty
    return dynamic;

}

export const ParkingLEDService = {
    getAll: getAll,
    get: get,
    add: add,
    update: update,
    remove: remove,
    setLED: setLED,
    resetLED: resetLED,
    updateBoardLED: updateBoardLED
}