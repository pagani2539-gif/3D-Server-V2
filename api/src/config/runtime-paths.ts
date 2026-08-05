import path from "path";

const resolveConfiguredPath = (value: string | undefined, fallback: string, base?: string) => {
    if (!value)
        return path.resolve(fallback);
    return path.isAbsolute(value)
        ? path.normalize(value)
        : path.resolve(base || fallback, value);
}

// This module currently compiles to <service>/dist/config. After the folder
// migration it will compile to <service>/api/dist/config, so the same relative
// calculation continues to identify the API package root.
const inferredApiRoot = path.resolve(__dirname, "..", "..");
const inferredServiceRoot = path.basename(inferredApiRoot).toLowerCase() === "api"
    ? path.dirname(inferredApiRoot)
    : inferredApiRoot;

const serviceRoot = resolveConfiguredPath(
    process.env.SERVICE_ROOT,
    inferredServiceRoot,
    inferredServiceRoot
);
const apiRoot = resolveConfiguredPath(
    process.env.API_ROOT,
    inferredApiRoot,
    serviceRoot
);
const publicRoot = resolveConfiguredPath(
    process.env.PUBLIC_ROOT,
    path.join(serviceRoot, "public"),
    serviceRoot
);
const assetRoot = resolveConfiguredPath(
    process.env.API_ASSET_ROOT,
    path.join(apiRoot, "src", "asset"),
    apiRoot
);
const uploadTempRoot = process.env.UPLOAD_TEMP_ROOT || "/tmp/my-uploads";

const toPosixPath = (value: string) => value.split(path.sep).join("/");

const assetPath = (...segments: string[]) => path.join(assetRoot, ...segments);
const publicPath = (...segments: string[]) => path.join(publicRoot, ...segments);
const storedPublicPath = (...segments: string[]) => path.posix.join("public", ...segments);

const resolveStoredPath = (storedPath: string) => {
    if (!storedPath || path.isAbsolute(storedPath))
        return storedPath;
    return path.resolve(serviceRoot, storedPath);
}

const toStoredPublicPath = (filePath: string) => {
    const absolutePath = path.isAbsolute(filePath)
        ? path.normalize(filePath)
        : path.resolve(serviceRoot, filePath);
    const relativePath = path.relative(publicRoot, absolutePath);
    const isInsidePublicRoot = relativePath === ""
        || (relativePath !== ".."
            && !relativePath.startsWith(`..${path.sep}`)
            && !path.isAbsolute(relativePath));
    if (!isInsidePublicRoot)
        throw new Error(`Path is outside PUBLIC_ROOT: ${absolutePath}`);
    return relativePath
        ? path.posix.join("public", toPosixPath(relativePath))
        : "public";
}

export const RuntimePaths = {
    serviceRoot,
    apiRoot,
    publicRoot,
    assetRoot,
    uploadTempRoot,
    assetPath,
    publicPath,
    storedPublicPath,
    resolveStoredPath,
    toStoredPublicPath,
};
