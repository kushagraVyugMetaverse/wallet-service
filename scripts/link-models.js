import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const nodeModulesDir = path.join(projectRoot, 'node_modules');
const modelsDir = path.join(projectRoot, 'src', 'models');
const linkTarget = path.join(nodeModulesDir, 'models');

function ensureNodeModules() {
  if (!fs.existsSync(nodeModulesDir)) {
    fs.mkdirSync(nodeModulesDir, { recursive: true });
  }
}

function removeExistingLink() {
  if (!fs.existsSync(linkTarget)) return;
  const stat = fs.lstatSync(linkTarget);
  if (stat.isSymbolicLink() || stat.isDirectory()) {
    fs.rmSync(linkTarget, { recursive: true, force: true });
  } else {
    fs.unlinkSync(linkTarget);
  }
}

function createSymlink() {
  ensureNodeModules();
  removeExistingLink();

  if (!fs.existsSync(modelsDir)) {
    console.warn('[link-models] skipped: src/models directory is missing');
    return;
  }

  const relativeTarget = path.relative(nodeModulesDir, modelsDir) || '.';

  try {
    fs.symlinkSync(relativeTarget, linkTarget, 'dir');
    console.log('[link-models] created symlink node_modules/models ->', relativeTarget);
  } catch (err) {
    console.warn('[link-models] symlink failed, falling back to copy:', err.message);
    fs.cpSync(modelsDir, linkTarget, { recursive: true });
  }
}

createSymlink();


