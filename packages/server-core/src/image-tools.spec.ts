import { describe, expect, it } from 'vitest';
import sharp from 'sharp';

import {
  ALIBABA_IMAGE_TOOLS_MENU,
  IMAGE_TOOLS_MENU,
  LOCAL_IMAGE_TOOLS_MENU,
  ImageToolProcessor,
  ImageToolsSession,
} from './image-tools.js';

async function sampleImage(): Promise<Buffer> {
  return sharp({
    create: {
      width: 40,
      height: 30,
      channels: 4,
      background: { r: 20, g: 80, b: 180, alpha: 1 },
    },
  })
    .png()
    .toBuffer();
}

describe('Image Tools click-first flow', () => {
  it('exposes exactly ten menu choices', () => {
    expect(IMAGE_TOOLS_MENU).toHaveLength(10);
    expect(new Set(IMAGE_TOOLS_MENU.map((tool) => tool.id)).size).toBe(10);
    expect(LOCAL_IMAGE_TOOLS_MENU.map((tool) => tool.id)).toEqual([
      'enhancer',
      'upscaler',
      'compressor',
      'sticker',
      'pdf',
      'collage',
    ]);
    expect(ALIBABA_IMAGE_TOOLS_MENU.map((tool) => tool.id)).toEqual([
      'background-remover',
      'cartoonizer',
      'colorizer',
      'generator',
    ]);
  });

  it('transitions from tool selection to image input and supports cancellation', () => {
    const session = new ImageToolsSession();

    expect(session.snapshot()).toEqual({ state: 'SELECTING_TOOL', imageCount: 0 });
    expect(session.selectTool('compressor')).toBe('compressor');
    expect(session.snapshot()).toEqual({
      state: 'WAITING_FOR_IMAGE',
      selectedTool: 'compressor',
      imageCount: 0,
    });

    session.addImage({ buffer: Buffer.from('not-yet-processed'), mimeType: 'image/png' });
    expect(session.snapshot().state).toBe('READY');
    session.cancel();
    expect(session.snapshot()).toEqual({ state: 'SELECTING_TOOL', imageCount: 0 });
  });

  it('requires a prompt for the image generator and validates its length', () => {
    const session = new ImageToolsSession();
    session.selectTool('generator');
    expect(session.snapshot().state).toBe('WAITING_FOR_PROMPT');
    expect(() => session.acceptPrompt('x')).toThrow('3 to 1,000');
    expect(session.acceptPrompt('a watercolor mountain')).toBe('a watercolor mountain');
    expect(session.snapshot().state).toBe('READY');
  });

  it('requires at least two images before completing a collage', async () => {
    const session = new ImageToolsSession();
    const image = await sampleImage();
    session.selectTool('collage');
    session.addImage({ buffer: image, mimeType: 'image/png' });
    expect(() => session.completeCollageInput()).toThrow('at least two');
    session.addImage({ buffer: image, mimeType: 'image/png' });
    expect(() => session.completeCollageInput()).not.toThrow();
  });
});

describe('Image Tool local processor', () => {
  it('processes local compressor, sticker, enhancer, upscaler, PDF, and collage tools', async () => {
    const image = await sampleImage();
    const processor = new ImageToolProcessor();
    const input = { buffer: image, mimeType: 'image/png' as const };

    await expect(processor.process('compressor', [input])).resolves.toMatchObject({ mimeType: 'image/jpeg' });
    await expect(processor.process('sticker', [input])).resolves.toMatchObject({ mimeType: 'image/webp' });
    await expect(processor.process('enhancer', [input])).resolves.toMatchObject({ mimeType: 'image/jpeg' });
    await expect(processor.process('upscaler', [input])).resolves.toMatchObject({ mimeType: 'image/png' });
    await expect(processor.process('pdf', [input])).resolves.toMatchObject({ mimeType: 'application/pdf' });
    await expect(processor.process('collage', [input, input])).resolves.toMatchObject({ mimeType: 'image/jpeg' });
  });

  it('rejects invalid size and unsupported AI tools without an adapter', async () => {
    const image = await sampleImage();
    const input = { buffer: image, mimeType: 'image/png' as const };
    const processor = new ImageToolProcessor({ maxFileBytes: 10 });

    await expect(processor.process('compressor', [input])).rejects.toThrow('maximum allowed size');
    await expect(new ImageToolProcessor().process('background-remover', [input])).rejects.toThrow(
      'provider is not configured',
    );
    await expect(new ImageToolProcessor().process('generator', [], 'a prompt')).rejects.toThrow(
      'provider is not configured',
    );
  });
});
