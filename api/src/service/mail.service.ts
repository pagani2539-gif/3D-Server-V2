import nodemailer from "nodemailer";
import { getMailConfig } from "../config/mail";


const sendMail = async (_to: any, _subject: any, message: any) => {
    const mail = getMailConfig();

    const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: mail.user,
            pass: mail.pass,
        }
    });

    let mailOptions = {
        from: mail.form,                // sender
        to: _to,                // list of receivers
        subject: _subject,              // Mail subject
        html: message   // HTML body
    };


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
