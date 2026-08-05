import { Response, Request } from "express";
import { HandleErrorTemplate } from "../common/server-respons";
import fs from "fs-extra";
import { Transaction3DService } from "../service/transaction-3d.service";
import readline from "readline";
import { RuntimePaths } from "../config/runtime-paths";

const lpr = async (req: Request, res: Response) => {
    try {
        // console.log('params', req.query);
        let id = req.query.id;
        let result: any = await Transaction3DService.get(id);
        const file: Buffer = await fs.readFileSync(RuntimePaths.resolveStoredPath(result.pathImage.trim()))
        res.writeHead(200, {
            'Content-Type': 'image/jpeg',
            'Content-Length': file.length
        });
        res.end(file);
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const pcd = async (req: Request, res: Response) => {
    const startedAt = Date.now();
    try {
        // console.log('params', req.query);
        let id = req.query.id;
        let result: any = await Transaction3DService.get(id);
        if (!result || !result.pathPCD)
            return res.status(200).json({ header: {}, data: [] });

        const pathPCD = RuntimePaths.resolveStoredPath(result.pathPCD.trim());
        if (!fs.existsSync(pathPCD))
            return res.status(200).json({ header: {}, data: [] });

        const stats = await fs.stat(pathPCD);
        if (!stats.isFile())
            return res.status(200).json({ header: {}, data: [] });

        const processingStartedAt = Date.now();
        const fileStream = fs.createReadStream(pathPCD)

        const rl = readline.createInterface({
            input: fileStream,
            crlfDelay: Infinity
        });
        const cos150 = Math.cos(toRadians(150.0));
        const sin20 = Math.sin(toRadians(20.0));
        const uniquePoints = new Set<string>();
        const resultPCD: number[][] = [];
        let dataSectionFound = false;

        for await (const value of rl) {
            if (!dataSectionFound) {
                if (value.includes('DATA ascii'))
                    dataSectionFound = true;
                continue;
            }

            const columns = value.trim().split(/\s+/).map(v => parseFloat(v));
            if (columns.length < 3 ||
                !Number.isFinite(columns[0]) ||
                !Number.isFinite(columns[1]) ||
                !Number.isFinite(columns[2]))
                continue;

            const x = -(cos150 * Math.abs(columns[0]) * 15.0 -
                cos150 * Math.abs(columns[1]) * 30.0);
            const y = -(-Math.abs(columns[0]) * 15.0 -
                sin20 * Math.abs(columns[1]) * 30.0 -
                Math.abs(columns[2]) * 30.0);
            const point = [
                +x.toFixed(2),
                +y.toFixed(2),
                +columns[2].toFixed(2),
            ];
            const key = point.toString();

            if (!uniquePoints.has(key)) {
                uniquePoints.add(key);
                resultPCD.push(point);
            }
        }

        console.log('pcd-performance', {
            id: id,
            fileSize: stats.size,
            points: resultPCD.length,
            processingMs: Date.now() - processingStartedAt,
            totalMs: Date.now() - startedAt,
        });

        return res.status(200).json({ header: {}, data: resultPCD });
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
}

const toRadians = (angle: number) => {
    return angle * (Math.PI / 180);
}

export const Sensor3DController = {
    lpr: lpr,
    pcd: pcd
}
