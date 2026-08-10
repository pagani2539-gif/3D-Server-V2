import { Request, Response } from "express";
import { HandleErrorTemplate } from "../common/server-respons";
import { ReportFileService } from "../service/report-file.service";

const download = async (req: Request, res: Response) => {
    try {
        const result: any = await ReportFileService.get(req.query.id);
        if (!result || result.contentType !== 'application/pdf') {
            return HandleErrorTemplate(res, 404, 'Report file not found');
        }
        const file = Buffer.from(result.file);
        res.writeHead(200, {
            'Content-Type': 'application/pdf',
            'Content-Length': file.length,
            'Content-Disposition': `attachment; filename="3d-report-${String(result._id)}.pdf"`,
        });
        return res.end(file);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
};

export const ReportFileController = { download };
