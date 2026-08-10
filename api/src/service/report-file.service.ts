import mongoose from "mongoose";
import { ReportFileModel } from "../model/report-file.model";

const add = async (doc: { contentType: string; file: any }) => {
    const reportFile = new ReportFileModel({
        _id: new mongoose.Types.ObjectId(),
        contentType: doc.contentType,
        file: doc.file,
    });
    const result = await reportFile.save();
    return { _id: result._id };
};

const get = async (id: any) => ReportFileModel.findOne({ _id: id });

export const ReportFileService = { add, get };
