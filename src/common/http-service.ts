import axios from "axios";


const get = async (_url:string,_params:any,_header:any)=>{
    
    console.log('_header',_header);
    const http = await axios.get(_url,{params:_params,headers:_header})
    // console.log('http',http.data);
    return http.data;
}

const post = async (_url:string,_params:any,_header:any)=>{
    
    console.log('_header',_header);
    const http = await axios.post(_url,_params,{headers:_header})
    // console.log('http',http.data);
    return http.data;
}



export const HttpService = {
    get:get,
    post:post,
}