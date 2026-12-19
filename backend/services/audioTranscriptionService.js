import fs from 'fs/promises';
import { GoogleGenAI } from '@google/genai';

const GEMINI_TIMEOUT_MS = 35000;

async function safeDelete(filePath) {
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error('Failed to remove temp audio file:', err.code || err.message);
    }
  }
}

/**
 * Transcribes a temporary audio recording using Google Gemini
 * and deletes the temporary file immediately afterward.
 */
export async function transcribeAudioFile(filePath, rawMimeType) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;

  try {
    if (
      !apiKey ||
      apiKey === 'your_gemini_api_key' ||
      !model ||
      model === 'your_available_gemini_model'
    ) {
      const err = new Error(
        'Gemini AI is not configured on the server for audio transcription.'
      );
      err.statusCode = 503;
      throw err;
    }

    const buffer = await fs.readFile(filePath);
    if (!buffer || buffer.length < 100) {
      const err = new Error('Recorded audio is empty. Please speak clearly and try again.');
      err.statusCode = 400;
      throw err;
    }

    const cleanMime = String(rawMimeType || 'audio/webm').split(';')[0].trim();
    const mimeType = cleanMime === 'video/webm' ? 'audio/webm' : cleanMime;
    const base64Audio = buffer.toString('base64');

    const ai = new GoogleGenAI({ apiKey });
    const response = await Promise.race([
      ai.models.generateContent({
        model,
        contents: [
          {
            text: 'Transcribe the spoken answer verbatim into clean plain text. Do not add commentary. If no intelligible speech is present, reply with exactly: EMPTY_AUDIO',
          },
          {
            inlineData: {
              mimeType,
              data: base64Audio,
            },
          },
        ],
      }),
      new Promise((_, reject) =>
        setTimeout(() => {
          const timeoutErr = new Error('Audio transcription timed out. Please try again.');
          timeoutErr.statusCode = 504;
          reject(timeoutErr);
        }, GEMINI_TIMEOUT_MS)
      ),
    ]);

    const text = String(response.text || '').trim();
    if (!text || text === 'EMPTY_AUDIO') {
      const emptyErr = new Error(
        'No clear speech was detected in the recording. Please try speaking again.'
      );
      emptyErr.statusCode = 400;
      throw emptyErr;
    }

    return text;
  } finally {
    await safeDelete(filePath);
  }
}
