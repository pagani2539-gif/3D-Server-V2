export const ContactTemplate = (data: any) => {

    let style = {
        container: `margin: 10% 5% 5% 5%;padding: 2% 2% 1% 2%;`,
        card: `position: relative; 
        margin: .5rem 0 1rem 0;
        background-color: #fff;
        -webkit-transition: -webkit-box-shadow .25s;
        transition: -webkit-box-shadow .25s;
        transition: box-shadow .25s;
        transition: box-shadow .25s, -webkit-box-shadow .25s;
        border-radius: 2px;
        -webkit-box-shadow: 0 2px 2px 0 rgba(0, 0, 0, 0.14), 0 3px 1px -2px rgba(0, 0, 0, 0.12), 0 1px 5px 0 rgba(0, 0, 0, 0.2);
        box-shadow: 0 2px 2px 0 rgba(0, 0, 0, 0.14), 0 3px 1px -2px rgba(0, 0, 0, 0.12), 0 1px 5px 0 rgba(0, 0, 0, 0.2);
        padding: 2%;`
    }

    return `<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
</head>

<body>
    <div style="${style.container}">
        <div style="${style.container}">
            <div class="card-header">
                <h1>${data.subject}</h1>
                <h2>${data.name}</h2>
                <h3>${data.email}</h3>
            </div>
            <div class="card-body">
                <p>${data.message}</p>
            </div>
            <div class="card-footer">
                <span>www.google.com</span>
            </div>
        </div>
    </div>
</body>

</html>`;

}