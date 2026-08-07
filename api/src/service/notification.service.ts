import { google } from "googleapis";
import axios from "axios";

import { getFirebaseSDK } from "../constant/firebase-sdk";

const MESSAGING_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'
const SCOPES = [MESSAGING_SCOPE]

const getAccessToken = async () => {
    const firebaseSDK = getFirebaseSDK();
    let key = firebaseSDK
    let jwtClient = new google.auth.JWT(
        key.client_email,
        "",
        key.private_key,
        SCOPES,
        ""
    )

    let tokens = await jwtClient.authorize();
    return tokens.access_token;
}




const sendToTopic = async (_topic: string, params: any) => {

    const accessToken = await getAccessToken();
    const firebaseSDK = getFirebaseSDK();
    const url = `https://fcm.googleapis.com//v1/projects/${firebaseSDK.project_id}/messages:send`;

    let _body = {
        message: {
            topic: _topic,
            notification: {
                title: params.title,
                body: params.body
            }
        }
    }

    let _header = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
    }

    return axios.post(url, JSON.stringify(_body), { headers: _header });
}

const sendToDevice = async (_token: string, params: any) => {
    const accessToken = await getAccessToken();
    const firebaseSDK = getFirebaseSDK();
    const url = `https://fcm.googleapis.com//v1/projects/${firebaseSDK.project_id}/messages:send`;

    let _body = {
        message: {
            token: _token,
            notification: {
                title: params.title,
                body: params.body
            },
            // webpush: {
            //     headers: {
            //         Urgency: "high"
            //     },
            //     notification: {
            //         body: "This is a message from FCM to web",
            //         requireInteraction: "true",
            //         badge: "/badge-icon.png"
            //     }
            // }
        }
    }

    let _header = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
    }

    return axios.post(url, JSON.stringify(_body), { headers: _header });
}

export const NotificationService = {
    sendToTopic: sendToTopic,
    sendToDevice: sendToDevice,
}
