import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TMP_AUDIO_DIR = path.resolve(__dirname, '../uploads/tmp_audio');
const MAX_AUDIO_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

if (!fs.existsSync(TMP_AUDIO_DIR)) {
  fs.mkdirSync(TMP_AUDIO_DIR, { recursive: true });
}

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'video/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/x-m4a',
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, TMP_AUDIO_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '') || '.webm';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

function audioFilter(req, file, cb) {
  const baseMime = String(file.mimetype || '').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_MIMES.has(baseMime)) {
    const err = new Error('Unsupported audio format. Please record in WebM, OGG, MP4, MP3, or WAV.');
    err.statusCode = 400;
    return cb(err, false);
  }
  return cb(null, true);
}

const upload = multer({
  storage,
  fileFilter: audioFilter,
  limits: {
    fileSize: MAX_AUDIO_SIZE_BYTES,
    files: 1,
  },
});

export function uploadAudioMiddleware(req, res, next) {
  upload.single('audio')(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'Audio recording exceeds the 10 MB maximum size limit.',
        });
      }
      return res.status(400).json({
        success: false,
        message: `Audio upload error: ${err.message}`,
      });
    }

    return res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || 'Invalid audio upload.',
    });
  });
}
