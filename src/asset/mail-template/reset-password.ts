
const head = (data: any) => {
    return `<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <meta http-equiv="X-UA-Compatible" content="ie=edge">
        <title>${data.title}</title>
    </head>`;
}

const body = (data: any) => {
    return `<body>
        <h1>${data.message}</h1>
    </body>`;
}

const footer = (data: any) => {
    return `</html>`;
}

export const ResetPasswordTemplate = (data:any)=>{
  return  head(data)+body(data)+footer(data);
}