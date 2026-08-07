import { createHash, randomBytes } from 'crypto';
import fs from 'fs';
import path from 'path';
import { PcdStorageRef } from '../domain/types';

export interface PcdStorageInput {
    sensorId: string;
    transitId: string;
    body: Uint8Array;
}

export interface PcdArtifactStore {
    put(input: PcdStorageInput): Promise<PcdStorageRef>;
}

const digest = (body: Uint8Array): string => createHash('sha256').update(body).digest('hex');
const safeSegment = (value: string): string => String(value).replace(/[^A-Za-z0-9_-]/g, '_');
const mkdirAsync = (directory: string): Promise<void> => new Promise((resolve, reject) => fs.mkdir(directory, { recursive: true }, (error) => error ? reject(error) : resolve()));
const writeFileAsync = (filePath: string, body: Uint8Array): Promise<void> => new Promise((resolve, reject) => fs.writeFile(filePath, body, (error) => error ? reject(error) : resolve()));
const renameAsync = (from: string, to: string): Promise<void> => new Promise((resolve, reject) => fs.rename(from, to, (error) => error ? reject(error) : resolve()));

export class MemoryPcdArtifactStore implements PcdArtifactStore {
    private readonly bodies = new Map<string, Uint8Array>();

    async put(input: PcdStorageInput): Promise<PcdStorageRef> {
        const key = `${safeSegment(input.sensorId)}/${safeSegment(input.transitId)}.pcd`;
        this.bodies.set(key, new Uint8Array(input.body));
        return { key, bytes: input.body.byteLength, sha256: digest(input.body) };
    }

    get(key: string): Uint8Array | undefined {
        const body = this.bodies.get(key);
        return body ? new Uint8Array(body) : undefined;
    }
}

export class FilePcdArtifactStore implements PcdArtifactStore {
    constructor(private readonly rootDirectory: string) {}

    async put(input: PcdStorageInput): Promise<PcdStorageRef> {
        const key = `${safeSegment(input.sensorId)}/${safeSegment(input.transitId)}.pcd`;
        const filePath = path.resolve(this.rootDirectory, key);
        const relative = path.relative(path.resolve(this.rootDirectory), filePath);
        if (relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('PCD storage path escaped root');
        await mkdirAsync(path.dirname(filePath));
        const tempPath = `${filePath}.tmp-${randomBytes(16).toString('hex')}`;
        await writeFileAsync(tempPath, input.body);
        await renameAsync(tempPath, filePath);
        return { key, bytes: input.body.byteLength, sha256: digest(input.body) };
    }
}
