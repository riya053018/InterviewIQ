import fs from 'fs/promises';
import { PDFParse } from 'pdf-parse';

/**
 * Extracts readable text from a PDF file on disk using pdf-parse v2.
 * Throws a descriptive error if the PDF is corrupted, password-protected,
 * or appears to be a scanned image-only PDF.
 */
export async function extractTextFromPdf(filePath) {
  const buffer = await fs.readFile(filePath);
  const parser = new PDFParse({ data: buffer });

  try {
    const result = await parser.getText();
    const cleanedText = (result?.text || '').replace(/\u0000/g, '').trim();

    if (!cleanedText || cleanedText.length < 20) {
      const error = new Error(
        'No readable text could be extracted from this PDF. Scanned or image-based PDFs require OCR, which is not supported yet. Please upload a text-based PDF resume.'
      );
      error.statusCode = 400;
      throw error;
    }

    return cleanedText;
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }
    const parseError = new Error(
      'Unable to read this PDF file. Please ensure it is a valid, unencrypted PDF document.'
    );
    parseError.statusCode = 400;
    throw parseError;
  } finally {
    await parser.destroy().catch(() => {});
  }
}
