import axios from "axios";
import fs from "fs";
import ps from "path";


const get = async (_url: string, _params: any, _header: any) => {

    console.log('_header', _header);
    const http = await axios.get(_url, { params: _params, headers: _header })
    // console.log('http',http.data);
    return http.data;
}

const post = async (_url: string, _params: any, _header: any) => {

    console.log('_header', _header);
    const http = await axios.post(_url, _params, { headers: _header })
    // console.log('http',http.data);
    return http.data;
}

const put = async (_url: string, _params: any, _header: any) => {

    console.log('_header', _header);
    const http = await axios.put(_url, { headers: _header,data:_params })
    // console.log('http',http.data);
    return http.data;
}

const downloadImage = async (_url: string,path:string) => {
    const response = await axios({
        url: _url,
        method: 'GET',
        responseType: 'stream'
    })

    const pathfile = ps.parse(``)
    const writer = fs.createWriteStream(`${path}`)
    // console.log('http',http.data);
    response.data.pipe(writer)

  return new Promise((resolve, reject) => {
    writer.on('finish', resolve)
    writer.on('error', reject)
  })
}

const downloadPCD = async (_url: string, _params: any, _header: any) => {
    try {
       let result = await get(_url, _params, _header)
       return result;
    } catch (error) {
        console.log('downloadPCD error :',error);
        return null;        
    }
}


export const HttpService = {
    get: get,
    downloadImage: downloadImage,
    downloadPCD: downloadPCD,
    post: post,
    put: put,
}