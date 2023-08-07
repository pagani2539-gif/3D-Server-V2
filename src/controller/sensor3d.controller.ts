import { Response, Request } from "express";
import Joi from "joi";
import { HandleErrorTemplate, ResponseTemplate } from "../common/server-respons";
import fs from "fs-extra";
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
function findIndexWithDataAscii(arr: any) {
    const targetString = 'DATA ascii';
    for (let i = 0; i < arr.length; i++) {
        if (arr[i].includes(targetString)) {
            return i;
        }
    }
    return -1; // Return -1 if the target string is not found in any element.
}
const pcd = async (req: Request, res: Response) => {
    try {
        // console.log('params', req.query);
        let id = req.query.id;
        let result: any = await Transaction3DService.get(id);
        const exists = await fs.existsSync(result.pathPCD.trim());
        const stats = await fs.stat(result.pathPCD.trim());
        if (!exists || !stats.isFile())
            return res.status(200).json({ header: {}, data: [] });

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

        const resultIndex = findIndexWithDataAscii(array);
        // let header = array.splice(0, resultIndex);
        let value = array.splice(resultIndex + 1, array.length);


        let data: any[] = [];
        for (const val of value) {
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
            let res = [
                +x.toFixed(2),
                +y.toFixed(2),
                +line[2].toFixed(2),
                // +line[0],
                // +line[1],
                // +line[2],
            ];
            data.push(res.toString())
        }

        const newArray = Array.from(new Set(data));
        // const filArray = newArray.filter((item,index)=>newArray.indexOf(item)===index)
        // const redue = filArray.reduce((unique,item)=>unique.includes(item)?unique:[...unique,item],[])

        let redue: any[] = []

        for (const item of newArray) {
            if (redue.filter(unique => unique === item).length == 0) {
                redue.push(item)
            }

        }

        const pcd = redue.map((item) => item.split(','));
        let resultPCD = pcd.map((item) => {
            return [+item[0], +item[1], +item[2]]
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