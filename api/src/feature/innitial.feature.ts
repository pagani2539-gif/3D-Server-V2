import cron from "node-cron"
import moment from "moment";
import { Sensor3DService } from "../service/sensor3d.service";
import { ReportDailySummaryService } from "../service/report-daily-summary.service";
import { StationConfigService } from "../service/station-config.service";

const getSensorData = async () => {
    let date = new Date();
    const task = cron.schedule(`0 0 * * *`, () => {
        console.log(`running a task every removeTemp ${date}`, moment().toISOString())
        // service Sensor3DService
        Sensor3DService.removeTemp();

    }, { scheduled: false, timezone: "Asia/Bangkok" })

    task.start();
}

const startDailyReportingSummary = () => {
    const task = cron.schedule('10 0 * * *', () => {
        ReportDailySummaryService.materializePreviousClosedDay()
            .then((result) => console.log('Daily reporting summary complete', result))
            .catch((error) => console.error('Daily reporting summary failed', error));
    }, { scheduled: false, timezone: "Asia/Bangkok" });
    task.start();
};


const startServer = async () => {
    await StationConfigService.ensure();
    await getSensorData();
    startDailyReportingSummary();
    console.log('InitialFeature success');
}


export const InitialFeature = {
    startServer: startServer,
}
