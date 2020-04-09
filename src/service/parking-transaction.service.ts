import mongoose from "mongoose";
import { ParkingTransactionModel, ParkingTransaction } from "../model/parking-transaction.model";
import { ParkingBoxService } from "./parking-box.service";

const get = async (id:any) => {
    const result = await ParkingTransactionModel.findById(id)
    return result;
}

const add = async (doc: ParkingTransaction) => {
    const model = new ParkingTransactionModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await model.save();
    return result;
}

const update = async (doc: ParkingTransaction) => {
    const result = await ParkingTransactionModel.updateOne({ _id: doc._id }, { $set: doc }).exec();
    return result;
}

const remove = async (_id: any) => {
    const result = await ParkingTransactionModel.remove({ _id: _id }).exec();
    return result;
}

const saveTransaction = (parkingBoxId: any) => {
    return new Promise<any>((resolve, reject) => {
        ParkingBoxService.get(parkingBoxId).then((_parkingBoxData: any) => {
            let parkingBoxData : any = null;
            if (_parkingBoxData) {
                console.log('loadParkingBoxData success');
                parkingBoxData = _parkingBoxData.toObject()
            } else {
                console.log('loadParkingBoxData', null);
                reject()
            }
            const saveData: ParkingTransaction = {
                sensorID: parkingBoxData.sensorID,
                parkingBoxName: parkingBoxData.name,
                status: parkingBoxData.status,
                timestamp: new Date,
            }
            add(saveData).then(() => {
                resolve();
            }).catch(error => {
                reject(error);
            });
        }).catch(error => {
            reject(error);
        });
    });
}

export const ParkingTransactionService = {
    get: get,
    add: add,
    update: update,
    remove: remove,
    saveTransaction: saveTransaction
}