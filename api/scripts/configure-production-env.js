const fs = require('fs');
const path = require('path');

const repositoryRoot = path.resolve(__dirname, '..', '..');
const envPath = path.join(repositoryRoot, '.env');
const examplePath = path.join(repositoryRoot, '.env.example');
const createdFromExample = !fs.existsSync(envPath);
if (createdFromExample) fs.copyFileSync(examplePath, envPath, fs.constants.COPYFILE_EXCL);

console.log(JSON.stringify({
    configured: true,
    envPath,
    createdFromExample,
    note: 'Blank JWT_SECRET and CORS_ALLOWED_ORIGINS are resolved automatically at preflight/startup',
}, null, 2));
