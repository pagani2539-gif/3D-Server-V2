const fs = require('fs');
const path = require('path');

const apiRoot = path.resolve(__dirname, '..');
const distRoot = path.resolve(apiRoot, 'dist');

if (path.dirname(distRoot) !== apiRoot || path.basename(distRoot) !== 'dist') {
    throw new Error(`Refusing to clean unexpected build path: ${distRoot}`);
}

fs.rmSync(distRoot, { recursive: true, force: true });
