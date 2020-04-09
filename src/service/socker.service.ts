import { ParkingStatsService } from "./parking-stats.service";
import { ParkingRowService } from "./parking-row.service";
import { ParkingBoxService } from "./parking-box.service";

const getParkingRow = async () => {
    const parkingStats = await getParkingStats();
    const parkingRowQuery = await ParkingRowService.getAll(parkingStats._id);

    const result: any[] = [];

    for (const row of parkingRowQuery) {
        let _parkingBox = await ParkingBoxService.getAll(row._id)
        result.push({
            ...row.toObject(),
            parkingBox: _parkingBox
        })
    }

    return result;
}

const getParkingStats = async () => {
    const parkingStatsQuery = await ParkingStatsService.getFirst();
    const parkingStats = (parkingStatsQuery) ? parkingStatsQuery.toObject() : null;
    return parkingStats;
}

export const SockerService = {
    getParkingRow: getParkingRow,
    getParkingStats: getParkingStats
}