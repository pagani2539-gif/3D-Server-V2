import mongoose from "mongoose";

import { ParkingBox, ParkingBoxModel } from "../model/parking-box.model";
import { ParkingRowService } from "./parking-row.service";
import { ParkingRow } from "../model/parking-row.model";
import { SensorService } from "./sensor.service";

const getAll = async (rowID: any) => {
    // const result = await ParkingBoxModel.where('rowID', rowID).sort({'name':1}).exec();
    const result = await ParkingBoxModel.aggregate([
        {
            $addFields: { "length": { $strLenCP: "$name" } }
        }, {
            $match: { rowID: new mongoose.Types.ObjectId(rowID) }
        }, {
            $sort: { "length": 1, "name": 1 }
        }
    ]).exec()
    return result;
}

const get = async (id: any) => {
    const result = await ParkingBoxModel.findById(id)
    return result;
}

const add = async (doc: ParkingBox) => {
    let query = await SensorService.getBysensorID(doc.sensorID)
    let sensorData = (query) ? query.toObject() : null
    if (sensorData.disconnectedStatus == 1) {
        // Sensor disconnected.
        doc.status = 'disconnect'
    }
    else if (sensorData.status == 'Occupied') {
        // Sensor occupied.
        doc.status = 'parking'
    }
    else if (sensorData.status == 'Vacant') {
        // Sensor vacant.
        doc.status = 'empty'
    }
    const parkingBoxModel = new ParkingBoxModel({
        _id: new mongoose.Types.ObjectId(),
        ...doc
    });
    const result = await parkingBoxModel.save();
    return result;
}

const update = async (doc: ParkingBox) => {
    const _id: any = doc._id;
    delete doc._id;
    const value = doc;
    const result = await ParkingBoxModel.updateOne({ _id: _id }, { $set: value }).exec();
    return result;
}

const remove = async (_id: any) => {
    _id = _id.trim()
    console.log('remove', _id);
    const doc = await get(_id);
    let rowID = (doc)?doc.toJSON().rowID:null
    const result = await ParkingBoxModel.remove({ _id: _id }).exec();
    let updateRes = await parkingBoxUpdateRowByRowId(rowID)
    console.log('parkingBoxUpdateRowByRowId',updateRes);    
    return result;
}

const findOneBySensorID = (sensorID: any) => {
    return new Promise<mongoose.Document | null>((resolve, reject) => {
        ParkingBoxModel.findOne({ 'sensorID': sensorID }).then(data => {
            resolve(data);
        }).catch(error => {
            reject(error);
        })
    })
}

const documentCountRowIDByStatus = (rowID: any, status: String) => {
    return new Promise<number>((resolve, reject) => {
        ParkingBoxModel.where('rowID', rowID).where('status', status).countDocuments().exec().then(data => {
            resolve(data);
        }).catch(error => {
            reject(error);
        })
    })
}

const parkingBoxUpdateRow = (_id: any) => {
    return new Promise<mongoose.Document | null>((resolve, reject) => {
        ParkingBoxModel.findById(_id).then(async _parkingBoxData => {
            let parkingBoxData: any = null;
            if (_parkingBoxData) {
                console.log('loadParkingBoxData success');
                parkingBoxData = _parkingBoxData.toObject()
            } else {
                console.log('loadParkingBoxData', null);
                reject()
            }
            const countEmpty = await documentCountRowIDByStatus(parkingBoxData.rowID, 'empty');
            const countParking = await documentCountRowIDByStatus(parkingBoxData.rowID, 'parking');
            const countReserve = await documentCountRowIDByStatus(parkingBoxData.rowID, 'reserve');
            const countDisconnect = await documentCountRowIDByStatus(parkingBoxData.rowID, 'disconnect');

            ParkingRowService.get(parkingBoxData.rowID).then(_parkingRowData => {
                let parkingRowData: any = null;
                if (_parkingRowData) {
                    console.log('loadParkingBoxData success');
                    parkingRowData = _parkingRowData.toObject()
                } else {
                    console.log('loadParkingBoxData', null);
                    reject()
                }
                const updateData: ParkingRow =
                {
                    parkingID: parkingRowData.parkingID,
                    _id: parkingRowData._id,
                    name: parkingRowData.name,
                    empty: countEmpty,
                    parking: countParking,
                    reserve: countReserve,
                    disconnect: countDisconnect,
                };

                ParkingRowService.update(updateData).then(() => {
                    resolve();
                }).catch(error => {
                    reject(error);
                })
            }).catch(error => {
                reject(error);
            })
        }).catch(error => {
            reject(error);
        })
    })
}

const parkingBoxUpdateRowByRowId = (rowID: any) => {
    return new Promise<mongoose.Document | null>((resolve, reject) => {
        ParkingRowService.get(rowID).then(async (_parkingRowData) => {
            const countEmpty = await documentCountRowIDByStatus(rowID, 'empty');
            const countParking = await documentCountRowIDByStatus(rowID, 'parking');
            const countReserve = await documentCountRowIDByStatus(rowID, 'reserve');
            const countDisconnect = await documentCountRowIDByStatus(rowID, 'disconnect');
            let parkingRowData: any = null;
            if (_parkingRowData) {
                console.log('loadParkingBoxData success');
                parkingRowData = _parkingRowData.toObject()
            } else {
                console.log('loadParkingBoxData', null);
                reject()
            }
            const updateData: ParkingRow =
            {
                parkingID: parkingRowData.parkingID,
                _id: parkingRowData._id,
                name: parkingRowData.name,
                empty: countEmpty,
                parking: countParking,
                reserve: countReserve,
                disconnect: countDisconnect,
            };

            ParkingRowService.update(updateData).then(() => {
                resolve();
            }).catch(error => {
                reject(error);
            })
        }).catch(error => {
            reject(error);
        })
    })
}

export const ParkingBoxService = {
    getAll: getAll,
    get: get,
    add: add,
    update: update,
    remove: remove,
    findOneBySensorID: findOneBySensorID,
    parkingBoxUpdateRow: parkingBoxUpdateRow,
    documentCountRowIDByStatus: documentCountRowIDByStatus
}