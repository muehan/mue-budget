const { execSync } = require('child_process');
const { writeFileSync } = require('fs');
const path = require('path');

function git(cmd) {
  return execSync(`git ${cmd}`, { cwd: __dirname, encoding: 'utf8' }).trim();
}

let info = { dirty: false, raw: '', hash: '', distance: null, tag: null, semver: null, suffix: '', semverString: null };
try {
  const hash = git('rev-parse --short HEAD');
  const dirty = git('status --porcelain').length > 0;
  let tag = null;
  try { tag = git('describe --tags --abbrev=0'); } catch (e) { tag = null; }
  const raw = tag ? (dirty ? `${tag}-dirty` : tag) : (dirty ? `${hash}-dirty` : hash);
  info = { dirty, raw, hash, distance: null, tag, semver: null, suffix: dirty ? `${hash}-dirty` : hash, semverString: null };
} catch (e) {
  // leave defaults
}

writeFileSync(path.join(__dirname, '/src/git-version.json'), JSON.stringify(info, null, 2));
