import mongoose from "mongoose";

import { ParkingRow, ParkingRowModel } from "../model/parking-row.model";

const getAll = async (parkingID: any) => {
    const result = await ParkingRowModel.find({ 'parkingID': parkingID }).sort({'name':1});
    return result;
}

const get = async (parkingID: any) => {
    const result = await ParkingRowModel.findById(parkingID);
    return result;
}

const add = async (doc: ParkingRow) => {
    const parkingRowModel = new ParkingRowModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await parkingRowModel.save();
    return result;
}

const update = async (doc: ParkingRow) => {
    const _id: any = doc._id;
    delete doc._id;
    const value = doc;
    const result = await ParkingRowModel.updateOne({ _id: _id }, { $set: value }).exec();
    return result;
}

const remove = async (_id: any) => {
    _id =_id.trim()
    console.log('remove',_id);
    const result = await ParkingRowModel.remove({ _id: _id }).exec();
    return result;
}

const documentSumAllStatByID = (parkingID: any) => {
    return new Promise((resolve, reject) => {

        ParkingRowModel.aggregate(
            [
                {
                    $group: {
                        _id: parkingID,
                        empty: { '$sum': '$empty'},
                        parking: { '$sum': '$parking'},
                        reserve: { '$sum': '$reserve'},
                        disconnect: { '$sum': '$disconnect'}
                    }
                }
            ] 
        ).exec().then((data: any) => {
            console.log("ParkingRowModel.aggregate",data[0]);            
            resolve(data[0]);
        }).catch((error: any) => {
            reject(error);
        })
    })
}

const getWithLimitByParkingID = (parkingID: any, limit: number) => {
    return new Promise<mongoose.Document[]|null>((resolve, reject) => {
        ParkingRowModel.find({ 'parkingID': parkingID }).limit(limit).then((parkingRow)=>{
            resolve(parkingRow)
        }).catch((error: any) => {
            reject(error);
        })
    });
}

export const ParkingRowService = {
    getAll: getAll,
    get: get,
    add: add,
    update: update,
    remove: remove,
    documentSumAllStatByID: documentSumAllStatByID,
    getWithLimitByParkingID: getWithLimitByParkingID
}