// Makes a read-only copy of the app's last COMMIT (not its working tree) in tools/.out/app-<commit>.
// Why: the app is under active development; screenshots should show committed code, never half-finished edits.
// The app folder is only READ: `git archive` writes nothing into it, and node_modules is linked (a directory junction), not copied.
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');

const APP_DIR = path.resolve(process.env.APP_DIR || 'C:\\attendance');
const OUT = path.join(__dirname, '..', '.out');

function snapshot({ ref = process.env.APP_REF || 'HEAD' } = {}) {
  if (!fs.existsSync(path.join(APP_DIR, 'server.js'))) throw new Error(`No server.js in APP_DIR (${APP_DIR}). Set APP_DIR to the app folder.`);
  const sha = execFileSync('git', ['-C', APP_DIR, 'rev-parse', '--short', ref], { encoding: 'utf8' }).trim();
  const dir = path.join(OUT, 'app-' + sha);
  if (!fs.existsSync(path.join(dir, 'server.js'))) {
    fs.mkdirSync(dir, { recursive: true });
    const tar = path.join(OUT, 'app-' + sha + '.tar');
    execFileSync('git', ['-C', APP_DIR, 'archive', '--format=tar', '-o', tar, sha]);
    // relative paths: GNU tar (from Git for Windows) would read "D:" in an absolute path as a remote host
    execFileSync('tar', ['-xf', path.basename(tar), '-C', path.basename(dir)], { cwd: OUT });
    fs.rmSync(tar);
  }
  const nm = path.join(dir, 'node_modules');
  if (!fs.existsSync(nm)) fs.symlinkSync(path.join(APP_DIR, 'node_modules'), nm, 'junction');
  return { dir, sha, appDir: APP_DIR };
}

module.exports = { snapshot, APP_DIR, OUT };
