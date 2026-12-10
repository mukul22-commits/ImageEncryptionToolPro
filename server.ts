import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import exifr from 'exifr';
import { imageSize } from 'image-size';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const HOST = '0.0.0.0';

const SALT_SIZE = 16;
const NONCE_SIZE = 12;
const AUTH_TAG_SIZE = 16;
const KEY_SIZE = 32;
const PBKDF2_ITERATIONS = 200000;

export interface HistoryEntry {
  id: number;
  filename: string;
  algorithm: string;
  operation: 'Encryption' | 'Decryption';
  filesize: number;
  sha256: string;
  status: string;
  created_at: string;
}

let nextHistoryId = 1;
const historyStore: HistoryEntry[] = [];

function recordHistory(entry: Omit<HistoryEntry, 'id' | 'created_at'>): HistoryEntry {
  const created: HistoryEntry = {
    id: nextHistoryId++,
    ...entry,
    created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
  };
  historyStore.unshift(created);
  return created;
}

function deriveKey(password: string, salt: Buffer): Buffer {
  return crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_SIZE, 'sha256');
}

function calculateEntropy(buffer: Buffer): number {
  if (buffer.length === 0) return 0;
  const freq = new Uint32Array(256);
  for (let i = 0; i < buffer.length; i++) {
    freq[buffer[i]]++;
  }
  let entropy = 0;
  const len = buffer.length;
  for (let i = 0; i < 256; i++) {
    const count = freq[i];
    if (count === 0) continue;
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(4));
}

function detectImageType(buffer: Buffer): { mime: string; ext: string; format: string } {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg', format: 'JPEG' };
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mime: 'image/png', ext: '.png', format: 'PNG' };
  }
  if (buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === 'GIF8') {
    return { mime: 'image/gif', ext: '.gif', format: 'GIF' };
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: '.webp', format: 'WEBP' };
  }
  if (buffer.length >= 2 && buffer[0] === 0x42 && buffer[1] === 0x4d) {
    return { mime: 'image/bmp', ext: '.bmp', format: 'BMP' };
  }
  if (
    buffer.length >= 4 &&
    ((buffer[0] === 0x49 && buffer[1] === 0x49 && buffer[2] === 0x2a && buffer[3] === 0x00) ||
      (buffer[0] === 0x4d && buffer[1] === 0x4d && buffer[2] === 0x00 && buffer[3] === 0x2a))
  ) {
    return { mime: 'image/tiff', ext: '.tiff', format: 'TIFF' };
  }
  return { mime: 'application/octet-stream', ext: '.bin', format: 'Unknown' };
}

function analyzeRisk(exif: Record<string, unknown>) {
  let score = 0;
  const reasons: string[] = [];

  if ('GPSInfo' in exif || 'latitude' in exif || 'GPSLatitude' in exif) {
    score += 30;
    reasons.push('GPS coordinates detected');
  }
  if ('Software' in exif) {
    score += 10;
    reasons.push('Image editing software detected');
  }
  if ('Artist' in exif) {
    score += 10;
    reasons.push('Author information detected');
  }
  if ('Copyright' in exif) {
    score += 5;
    reasons.push('Copyright metadata detected');
  }

  if (reasons.length === 0) {
    reasons.push('No privacy risks detected');
  }

  let level: 'Low' | 'Medium' | 'High' = 'Low';
  if (score <= 20) level = 'Low';
  else if (score <= 50) level = 'Medium';
  else level = 'High';

  return {
    'Risk Score': score,
    'Risk Level': level,
    Reasons: reasons,
  };
}

function sanitizeExifValue(val: unknown): unknown {
  if (val instanceof Date) return val.toISOString();
  if (val instanceof Uint8Array || Buffer.isBuffer(val)) {
    return `<binary ${val.length} bytes>`;
  }
  if (Array.isArray(val)) return val.map(sanitizeExifValue);
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = sanitizeExifValue(v);
    }
    return out;
  }
  return val;
}

async function startServer() {
  const app = express();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 50 * 1024 * 1024 },
  });

  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', app: 'Image Encryption Tool Pro', version: '3.0' });
  });

  app.get('/api/stats', (_req, res) => {
    const encrypted = historyStore.filter((h) => h.operation === 'Encryption').length;
    const decrypted = historyStore.filter((h) => h.operation === 'Decryption').length;
    res.json({
      encrypted,
      decrypted,
      history: historyStore.length,
      algorithm: 'AES-256-GCM',
    });
  });

  app.get('/api/history', (_req, res) => {
    res.json({ items: historyStore });
  });

  app.delete('/api/history', (_req, res) => {
    historyStore.length = 0;
    nextHistoryId = 1;
    res.json({ ok: true });
  });

  app.post('/api/encrypt', upload.single('file'), (req, res) => {
    try {
      const file = req.file;
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!file) {
        return res.status(400).json({ error: 'Please select an image file.' });
      }
      if (password.length < 8) {
        return res.status(400).json({ error: 'Password must contain at least 8 characters.' });
      }

      const start = performance.now();
      const salt = crypto.randomBytes(SALT_SIZE);
      const key = deriveKey(password, salt);
      const nonce = crypto.randomBytes(NONCE_SIZE);

      const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
      const encrypted = Buffer.concat([cipher.update(file.buffer), cipher.final()]);
      const authTag = cipher.getAuthTag();

      // Match Python AESGCM format: [salt (16)][nonce (12)][ciphertext][authTag (16)]
      const payload = Buffer.concat([salt, nonce, encrypted, authTag]);
      const elapsed = Number(((performance.now() - start) / 1000).toFixed(3));
      const sha256 = crypto.createHash('sha256').update(payload).digest('hex');

      const baseName = path.parse(file.originalname).name || 'image';
      const outputFilename = `${baseName}.enc`;

      recordHistory({
        filename: outputFilename,
        algorithm: 'AES-256-GCM',
        operation: 'Encryption',
        filesize: payload.length,
        sha256,
        status: 'Success',
      });

      res.json({
        success: true,
        filename: outputFilename,
        time: elapsed,
        inputSize: file.size,
        outputSize: payload.length,
        sha256,
        dataBase64: payload.toString('base64'),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Encryption failed.' });
    }
  });

  app.post('/api/decrypt', upload.single('file'), (req, res) => {
    try {
      const file = req.file;
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!file) {
        return res.status(400).json({ error: 'Please select an encrypted (.enc) file.' });
      }
      if (password.length < 8) {
        return res.status(400).json({ error: 'Password must contain at least 8 characters.' });
      }
      if (file.buffer.length < SALT_SIZE + NONCE_SIZE + AUTH_TAG_SIZE) {
        return res.status(400).json({ error: 'Invalid or corrupted encrypted file.' });
      }

      const start = performance.now();
      const salt = file.buffer.subarray(0, SALT_SIZE);
      const nonce = file.buffer.subarray(SALT_SIZE, SALT_SIZE + NONCE_SIZE);
      const ciphertextWithTag = file.buffer.subarray(SALT_SIZE + NONCE_SIZE);
      const authTag = ciphertextWithTag.subarray(ciphertextWithTag.length - AUTH_TAG_SIZE);
      const ciphertext = ciphertextWithTag.subarray(0, ciphertextWithTag.length - AUTH_TAG_SIZE);

      const key = deriveKey(password, salt);
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, nonce);
      decipher.setAuthTag(authTag);

      let plaintext: Buffer;
      try {
        plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
      } catch {
        return res
          .status(400)
          .json({ error: 'Decryption failed: wrong password or tampered ciphertext.' });
      }

      const elapsed = Number(((performance.now() - start) / 1000).toFixed(3));
      const sha256 = crypto.createHash('sha256').update(plaintext).digest('hex');
      const detected = detectImageType(plaintext);
      const baseName = path.parse(file.originalname).name || 'decrypted';
      const outputFilename = `${baseName}_decrypted${detected.ext}`;

      recordHistory({
        filename: outputFilename,
        algorithm: 'AES-256-GCM',
        operation: 'Decryption',
        filesize: plaintext.length,
        sha256,
        status: 'Success',
      });

      res.json({
        success: true,
        filename: outputFilename,
        mimeType: detected.mime,
        format: detected.format,
        time: elapsed,
        inputSize: file.size,
        outputSize: plaintext.length,
        sha256,
        dataBase64: plaintext.toString('base64'),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Decryption failed.' });
    }
  });

  app.post('/api/metadata/analyze', upload.single('file'), async (req, res) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'Please select an image file.' });
      }

      const buf = file.buffer;
      const detected = detectImageType(buf);
      let width = 0;
      let height = 0;
      let format = detected.format;

      try {
        const dims = imageSize(buf);
        width = dims.width ?? 0;
        height = dims.height ?? 0;
        if (dims.type) format = dims.type.toUpperCase();
      } catch {
        // Fallback when dimensions cannot be parsed
      }

      let rawExif: Record<string, unknown> = {};
      try {
        const parsed = await exifr.parse(buf, {
          tiff: true,
          exif: true,
          gps: true,
          iptc: true,
          icc: false,
        });
        if (parsed && typeof parsed === 'object') {
          rawExif = sanitizeExifValue(parsed) as Record<string, unknown>;
          if (
            ('latitude' in rawExif || 'GPSLatitude' in rawExif) &&
            !('GPSInfo' in rawExif)
          ) {
            rawExif.GPSInfo = {
              latitude: rawExif.latitude ?? rawExif.GPSLatitude,
              longitude: rawExif.longitude ?? rawExif.GPSLongitude,
            };
          }
        }
      } catch {
        rawExif = {};
      }

      const ext = path.extname(file.originalname) || detected.ext;
      const sizeKb = Number((buf.length / 1024).toFixed(2));
      const md5 = crypto.createHash('md5').update(buf).digest('hex');
      const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
      const sha512 = crypto.createHash('sha512').update(buf).digest('hex');
      const entropy = calculateEntropy(buf);
      const risk = analyzeRisk(rawExif);
      const securityScore = Math.max(100 - risk['Risk Score'], 0);

      res.json({
        basic: {
          filename: file.originalname,
          extension: ext,
          format,
          mode: 'RGB',
          width,
          height,
          filesize_kb: sizeKb,
        },
        file: {
          'File Name': file.originalname,
          'Extension': ext,
          'MIME Type': file.mimetype || detected.mime,
          'File Size (KB)': sizeKb,
          'Analyzed': new Date().toISOString(),
        },
        hashes: {
          md5,
          sha256,
          sha512,
        },
        entropy,
        risk,
        securityScore,
        exif: rawExif,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Analysis failed.' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`Image Encryption Tool Pro v3.0 listening on http://${HOST}:${PORT}`);
  });
}

startServer();
