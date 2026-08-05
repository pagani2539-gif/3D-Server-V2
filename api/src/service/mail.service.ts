import nodemailer from "nodemailer";
import { mail } from "../config/mail";


const sendMail = async (_to: any, _subject: any, message: any) => {

    const transporter = nodemailer.createTransport({
        service: 'gmail',
        // address:'smtp.gmail.com',
        // port:587,
        // domain:'gmail.com',
        // authentication:'plain',
        // enable_starttls_auto: true ,
        auth: {
            // user: mail.user, // your email
            // pass: mail.pass // your email password
            user: 'anusondd@gmail.com', // your email
            pass: 'anuson9097' // your email password
        }
    });

    // console.log('transporter',transporter);

    let mailOptions = {
        from: mail.form,                // sender
        to: _to,                // list of receivers
        subject: _subject,              // Mail subject
        html: message   // HTML body
    };

    // console.log('mailOptions',mailOptions);


    const smtp = transporter.sendMail(mailOptions, function (err, info) {
        if (err)
            console.log("Mail", err)
        else
            console.log("Mail", info);
    });

    return smtp;

}

export const MailService = {
    sendMail: sendMail
}