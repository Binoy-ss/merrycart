// Builds an upload-ready package for cPanel:  npm run pack:cpanel
// Output: deploy/ and deploy.zip. Upload deploy.zip to the app root in cPanel and extract it.
import { cpSync, existsSync, readdirSync, rmSync } from 'fs';
import { execFileSync } from 'child_process';
import { join } from 'path';

const out = 'deploy';
if (!existsSync('.next/standalone/server.js')) throw new Error('Run "next build" first (output: standalone).');

rmSync(out, { recursive: true, force: true });
rmSync('deploy.zip', { force: true });
cpSync('.next/standalone', out, { recursive: true });
cpSync('.next/static', join(out, '.next', 'static'), { recursive: true });
cpSync('public', join(out, 'public'), { recursive: true });

// Secrets never go in the upload: set them in cPanel -> Setup Node.js App -> Environment variables.
for (const f of readdirSync(out)) if (f.startsWith('.env')) rmSync(join(out, f));

// Windows' built-in tar.exe (bsdtar) writes a standard zip with forward-slash paths.
const tar = process.platform === 'win32' ? join(process.env.SystemRoot || 'C:/Windows', 'System32', 'tar.exe') : null;
if (tar) execFileSync(tar, ['-a', '-c', '-f', 'deploy.zip', '-C', out, '.'], { stdio: 'inherit' });
else execFileSync('zip', ['-qr', '../deploy.zip', '.'], { cwd: out, stdio: 'inherit' });
console.log('\nReady: deploy.zip -> upload it to the cPanel app root and extract it there.');
