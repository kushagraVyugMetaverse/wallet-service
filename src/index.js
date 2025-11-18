// src/index.js
import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import url from 'url';

dotenv.config();

const __dirname = process.cwd(); // project root when running in Docker
const app = express();
app.use(express.json());

/**
 * Recursively find .js files under src/models (ignore .edit-backups)
 * Return array of relative paths like './models/Wallet.js' or './models/Spot/Coin.js'
 */
function listModelFiles() {
  const modelsDir = path.join(__dirname, 'src', 'models');
  const files = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      const rel = path.relative(path.join(__dirname, 'src'), full);
      // skip edit backups or hidden folders
      if (rel.includes('.edit-backups') || name.startsWith('.')) continue;
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        walk(full);
      } else if (stat.isFile() && full.endsWith('.js')) {
        files.push('./' + rel.replace(/\\/g, '/')); // normalize to posix path with ./ prefix
      }
    }
  }

  walk(modelsDir);
  return files.sort(); // predictable order
}

(async function main() {
  try {
    // 1) Discover model files
    const modelFiles = listModelFiles();
    if (!modelFiles.length) {
      console.warn('>>> Warning: no model files found under src/models');
    } else {
      console.log('>>> Found model files:');
      modelFiles.forEach((f) => console.log('   -', f));
    }

    // 2) Dynamically import all discovered model files (this populates mongoose.models)
    for (const f of modelFiles) {
      try {
        // path is relative to src/ so import('./models/Wallet.js') style is valid
        await import(path.join('./', f).replace(/\\/g, '/'));
      } catch (err) {
        // Log and continue — importing a broken model file should be visible in logs
        console.error(`>>> Failed to import model file ${f}:`, err && err.message);
        console.error(err);
      }
    }

    // 3) show registered mongoose models
    console.log('>>> mongoose.models registered:', Object.keys(mongoose.models));

    // 4) basic health endpoints
    app.get('/health/ready', (req, res) => res.json({ status: 'ok' }));
    app.get('/health/live', (req, res) => res.json({ status: 'ok' }));

    // 5) load wallet router (deferred import so models are already registered)
    try {
      const walletRouter = (await import('./routes/walletRoutes.js')).default;
      app.use('/wallets', walletRouter);
    } catch (err) {
      console.error('>>> Failed to load routes/walletRoutes.js:', err && err.message);
      // don't exit here; route absence is recoverable for now
    }

    // 6) connect to MongoDB and start server
    const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://mongo:27017/wallet_service';
    console.log('>>> Connecting to MongoDB:', MONGODB_URI);

    await mongoose.connect(MONGODB_URI, { autoIndex: true });
    console.log('>>> MongoDB connected successfully');

    const port = process.env.PORT || 3001;
    app.listen(port, () => console.log(`>>> wallet-service listening on ${port}`));
  } catch (err) {
    console.error('>>> Fatal startup error:', err && err.message);
    console.error(err);
    process.exit(1);
  }
})();
