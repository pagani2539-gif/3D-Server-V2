import mongoose from "mongoose";

export const ReportFileSchema = new mongoose.Schema({
    contentType: { type: String, required: true },
    file: { type: Buffer, required: true },
});

export const ReportFileModel = mongoose.model('file', ReportFileSchema);
