import mongoose from "mongoose";

export interface SettingThirdParty {
    _id?: string,
    type: string,
    name: string,
    url: string,
    username: string,
    password: string,
}

export const SettingThirdPartySchema = new mongoose.Schema({
    id: mongoose.Schema.Types.ObjectId,
    type: { type: String, required: true, default: 'central' },
    name: { type: String, required: true, default: 'central-1' },
    url: { type: String, required: true, default: 'http://domain:port/central' },
    username: { type: String, default: 'user' },
    password: { type: String, default: '1234' },
})

export const SettingThirdPartyModel = mongoose.model('setting_third_party', SettingThirdPartySchema);