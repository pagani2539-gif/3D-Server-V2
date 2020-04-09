import fs from "fs";
import path from "path";
import moment from "moment";
import * as puppeteer from 'puppeteer'
import * as handlebars from "handlebars"
import * as pdf from "html-pdf"

import { UploadFlieService } from "../service/upload-file.server";

const example = async () => {

    const data = {
        title: "A new Brazilian School",
        date: "05/12/2018",
        name: "Rodolfo Luis Marcos",
        age: 28,
        birthdate: "12/07/1990",
        course: "Computer Science",
        obs: "Graduated in 2014 by Federal University of Lavras, work with Full-Stack development and E-commerce."
    }

    let templateHtml = fs.readFileSync('src/asset/pdf-template/template.html', 'utf8');
    let template = handlebars.compile(templateHtml);
    let html = template(data);

    let milis = new Date().getTime()

    let fileName = `${data.name}-${milis}.pdf`

    const file = await genPDF(html)
    console.log('file', file)
    let result = await UploadFlieService.add({ contentType: 'application/pdf', file: file })
    console.log(`http://localhost:9090/file/download-file?id=${result._id}`);

    return result


}

const genPDF = (html: string) => {
    return new Promise<any>((resolve, reject) => {
        let result = pdf.create(html, { format: 'A4', })

        result.toBuffer((err, buff) => {
            if (err) {
                console.log(err)
                reject()
            }
            console.log('Buffer', buff);
            resolve(buff);
        })

    })

}

export const PdfkitFeature = {
    example: example
}