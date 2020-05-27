import { Response, Request } from "express";
import Joi from "joi";
import { HandleErrorTemplate, ResponseTemplate } from "../common/server-respons";
import fs from "fs";
import { Transaction3DService } from "../service/transaction-3d.service";
import readline from "readline";

const lpr = async (req: Request, res: Response) => {
    try {
        // console.log('params', req.query);
        let id = req.query.id;
        let result: any = await Transaction3DService.get(id);
        const file: Buffer = await fs.readFileSync(result.pathImage.trim())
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

    try {
        // console.log('params', req.query);
        let id = req.query.id;
        let result: any = await Transaction3DService.get(id);
        const fileStream = fs.createReadStream(result.pathPCD.trim())

        const rl = readline.createInterface({
            input: fileStream,
            crlfDelay: Infinity
        });
        // Note: we use the crlfDelay option to recognize all instances of CR LF
        // ('\r\n') in input.txt as a single line break.
        let array = [];
        let i = 0;
        for await (const line of rl) {
            // Each line in input.txt will be successively available here as `line`.
            // console.log(`Line from file: ${line}`);
            array[i] = line;
            i++;
        }

        let header = array.splice(0, 16);
        let value = array.splice(17, array.length);

        let data = value.map(val => {
            let line = val.split(' ').map(v => { return parseFloat(v) });
            // return {
            //     x:line[0],
            //     y:line[1],
            //     z:line[2],
            //     color:line[3],
            // }
            let x = -(Math.cos(toRadians(150.0)) * Math.abs(line[0]) * 15.0 -
                Math.cos(toRadians(150.0)) * Math.abs(line[1]) * 30.0);
            let y = -(-Math.abs(line[0]) * 15.0 -
                Math.sin(toRadians(20.0)) * Math.abs(line[1]) * 30.0 -
                Math.abs(line[2]) * 30.0);
            return [
                x,
                y,
                line[2],
            ]

        })

        return res.status(200).json({ header: header, data: data });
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