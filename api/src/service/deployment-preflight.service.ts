import fs from "fs-extra";
import path from "path";
import { RuntimePaths } from "../config/runtime-paths";

const pcdRoot = RuntimePaths.publicPath("sensor", "pcd");

const checkPcdStorage = async () => {
    await fs.ensureDir(pcdRoot);

    const probePath = path.join(
        pcdRoot,
        `.pcd-write-probe-${process.pid}-${Date.now()}.tmp`
    );

    await fs.writeFile(probePath, "pcd-storage-probe");
    await fs.remove(probePath);

    return {
        path: pcdRoot,
        writable: true,
    };
};

const run = async () => {
    let pcdStorage: { path: string; writable: boolean } | { path: string; writable: false; error: string };
    try {
        pcdStorage = await checkPcdStorage();
    } catch (error) {
        pcdStorage = {
            path: pcdRoot,
            writable: false,
            error: error instanceof Error ? error.message : String(error),
        };
    }

    console.log("[deployment-preflight]", JSON.stringify({
        pcdStorage,
        pcdSource: "http",
        remediation: !pcdStorage.writable
            ? "Check the local PCD storage path and write permissions"
            : undefined,
    }));

    return { pcdStorage };
};

export const DeploymentPreflightService = { run };
