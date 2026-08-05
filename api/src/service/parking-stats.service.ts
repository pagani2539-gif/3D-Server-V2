import mongoose from "mongoose";

import { ParkStats, ParkingModel } from "../model/parking-stats.model";
import { ParkingSetting } from "../constant/parking-setting";
import { ParkingRowService } from "./parking-row.service";

const getAll = async (name:string) => {
    const result = await ParkingModel.find({'name':{ $regex: '.*' + name + '.*' }})
    return result;
}

const get = async (_id: any) => {
    const result = await ParkingModel.findOne({_id:_id})
    return result;
}

const getByCode = async () => {
    const result = await ParkingModel.findOne({code:ParkingSetting.code})
    return result;
}

const getFirst = async () => {
    const result = await ParkingModel.findOne()
    return result;
}

const add = async (doc: ParkStats) => {
    const model = new ParkingModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await model.save();
    return result;
}

const update = async (doc: ParkStats) => {
    const id = doc._id;
    const value: any = { ...doc };
    delete value._id;
    const result = await ParkingModel.updateOne({ _id: id }, { $set: value }).exec();
    return result;
}

const remove = async (_id: any) => {
    const result = await ParkingModel.remove({ _id: _id }).exec();
    return result;
}

const updateStatus = async (doc: ParkStats) => {
    doc = {
        ...doc,
        status:!doc.status
    }
    const result = await ParkingModel.updateOne({ _id: doc._id }, { $set: doc }).exec();
    return result;
}
// Function PKS-13
const parkingStatUpdate = (parkingID: any) => {
    return new Promise<any>((resolve, reject) => {
        ParkingModel.findById(parkingID).then( (_statData: any)=>{
            let statData : any = null;
            if (_statData) {
                console.log('loadParkingStatData success');
                statData = _statData.toObject()
            } else {
                console.log('loadParkingStatData', null);
                reject()
            }
            ParkingRowService.documentSumAllStatByID(statData._id).then((countData: any)=>{
                statData.empty = (countData.empty)?+countData.empty-1:countData.empty;
                statData.parking = countData.parking;
                statData.reserve = countData.reserve;
                statData.disconnect = countData.disconnect;
                const doc: ParkStats = {
                    _id : statData._id,
                    code: statData.code,
                    name: statData.name,
                    empty: statData.empty,
                    parking: statData.parking,
                    reserve: statData.reserve,
                    disconnect: statData.disconnect,
                    timeUpdateData: new Date
                }
                console.log('ParkStats',doc);
                
                update(doc).then(()=>{
                    resolve();
                }).catch(error => {
                    reject(error);
                });
            }).catch(error => {
                reject(error);
            });
        }).catch(error => {
            reject(error);
        })
    });
}

export const ParkingStatsService = {
    getAll: getAll,
    get: get,
    getByCode: getByCode,
    getFirst: getFirst,
    add: add,
    update: update,
    remove: remove,
    updateStatus: updateStatus,
    parkingStatUpdate: parkingStatUpdate
}
