// Packs dist/ into the zip the Chrome Web Store takes. Run through `npm run zip`, which builds first.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('dist/manifest.json', 'utf8'));
const zipName = `facebook-group-intake-tool-${version}.zip`;

rmSync(zipName, { force: true });
// -X leaves out the extra file attributes macOS adds; -r takes the whole folder.
execFileSync('zip', ['-r', '-X', `../${zipName}`, '.', '-x', '.*'], { cwd: 'dist', stdio: 'inherit' });
console.log(`\nMade ${zipName}. Upload it in the Chrome Web Store developer dashboard.`);
