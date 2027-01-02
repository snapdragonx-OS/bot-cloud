import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';

import { inspectAiPdfDocument } from './ai-document.js';

describe('inspectAiPdfDocument', () => {
  it('accepts a readable one-page PDF without retaining or extracting its content', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    const bytes = Buffer.from(await pdf.save());

    await expect(inspectAiPdfDocument(bytes)).resolves.toBe(1);
  });

  it('rejects empty, oversized, non-PDF, invalid, and page-limit inputs', async () => {
    await expect(inspectAiPdfDocument(Buffer.alloc(0))).rejects.toThrow('input size');
    await expect(inspectAiPdfDocument(Buffer.alloc(7_000_000))).rejects.toThrow('input size');
    await expect(inspectAiPdfDocument(Buffer.from('not a pdf'))).rejects.toThrow('not a valid PDF');
    await expect(inspectAiPdfDocument(Buffer.from('%PDF-1.7\\ninvalid'))).rejects.toThrow('invalid, encrypted');

    const pdf = await PDFDocument.create();
    for (let i = 0; i < 51; i += 1) pdf.addPage();
    const bytes = Buffer.from(await pdf.save());
    await expect(inspectAiPdfDocument(bytes)).rejects.toThrow('50-page limit');
  });
});
