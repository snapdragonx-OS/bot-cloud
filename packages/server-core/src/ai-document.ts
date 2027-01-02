import { PDFDocument } from 'pdf-lib';

import { MAX_AI_DOCUMENT_BYTES, MAX_AI_DOCUMENT_PAGES } from './ai-provider-gateway.js';

/**
 * Validate a transient PDF before provider submission. Only the PDF structure
 * and page count are inspected; document content remains in memory.
 */
export async function inspectAiPdfDocument(data: Buffer): Promise<number> {
  if (!Buffer.isBuffer(data) || data.length === 0 || data.length > MAX_AI_DOCUMENT_BYTES) {
    throw new Error('PDF document exceeds the supported local input size.');
  }
  if (data.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error('The supplied document is not a valid PDF file.');
  }

  let pageCount: number;
  try {
    const pdf = await PDFDocument.load(data, {
      ignoreEncryption: false,
      updateMetadata: false,
      throwOnInvalidObject: true,
    });
    pageCount = pdf.getPageCount();
  } catch {
    throw new Error('PDF document is invalid, encrypted, or cannot be read.');
  }

  if (!Number.isInteger(pageCount) || pageCount < 1) {
    throw new Error('PDF document does not contain any readable pages.');
  }
  if (pageCount > MAX_AI_DOCUMENT_PAGES) {
    throw new Error(`PDF document exceeds the ${MAX_AI_DOCUMENT_PAGES}-page limit.`);
  }
  return pageCount;
}
