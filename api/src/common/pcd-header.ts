export interface PCDHeaderMetadata {
    transitId?: string,
    classId?: string,
    classCmk?: string,
    className?: string,
    direction?: string,
}

export const parsePCDHeader = (lines: string[]): PCDHeaderMetadata => {
    const metadata: PCDHeaderMetadata = {};
    lines.forEach((line) => {
        const transitMatch = String(line).trim().match(/\btrs_id\s*[:=]\s*([^\]\s]+)/i);
        if (transitMatch) metadata.transitId = transitMatch[1].trim();
    });
    lines.forEach((line) => {
        const text = String(line).trim();
        if (text.indexOf('# Class:') !== 0) return;
        const classLine = text.substring('# Class:'.length).trim();
        const classNameMatch = classLine.match(/^(.*?)\s+Class_id:/);
        const classIdMatch = classLine.match(/\bClass_id:([^\s]+)/);
        const classCmkMatch = classLine.match(/\bClass_cmk:([^\s]+)/);
        if (classNameMatch) metadata.className = classNameMatch[1].trim();
        if (classIdMatch) metadata.classId = classIdMatch[1].trim();
        if (classCmkMatch) metadata.classCmk = classCmkMatch[1].trim();
        return;
    });
    lines.forEach((line) => {
        const directionMatch = String(line).trim().match(/^# Speed:.*\bDirection:([^\s]+)/i);
        if (directionMatch) metadata.direction = directionMatch[1].trim();
    });
    return metadata;
};
