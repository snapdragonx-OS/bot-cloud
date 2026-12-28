import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import { z } from 'zod';

export const IMAGE_TOOLS_MENU = [
  { id: 'background-remover', label: 'AI Background Remover' },
  { id: 'enhancer', label: 'Image Enhancer' },
  { id: 'upscaler', label: 'Image Upscaler' },
  { id: 'compressor', label: 'Image Compressor' },
  { id: 'sticker', label: 'Image to Sticker' },
  { id: 'cartoonizer', label: 'Image Cartoonizer' },
  { id: 'colorizer', label: 'Image Colorizer' },
  { id: 'pdf', label: 'Image to PDF' },
  { id: 'generator', label: 'AI Image Generator' },
  { id: 'collage', label: 'Image Collage Maker' },
] as const;

/** Tools that can run without an external AI provider. */
export const LOCAL_IMAGE_TOOLS_MENU = IMAGE_TOOLS_MENU.filter(
  (tool) => !['background-remover', 'cartoonizer', 'colorizer', 'generator'].includes(tool.id),
);

/** Tools reserved for a future approved Alibaba Model Studio integration. */
export const ALIBABA_IMAGE_TOOLS_MENU = IMAGE_TOOLS_MENU.filter((tool) =>
  ['background-remover', 'cartoonizer', 'colorizer', 'generator'].includes(tool.id),
);

export type ImageToolId = (typeof IMAGE_TOOLS_MENU)[number]['id'];
export type ImageToolsSessionState = 'SELECTING_TOOL' | 'WAITING_FOR_IMAGE' | 'WAITING_FOR_PROMPT' | 'READY';

export interface ImageToolInput {
  readonly buffer: Buffer;
  readonly mimeType: string;
  readonly fileName?: string;
}

export interface ImageToolOutput {
  readonly buffer: Buffer;
  readonly mimeType: string;
  readonly fileName: string;
}

export interface ImageAiProvider {
  readonly providerId: string;
  removeBackground(input: ImageToolInput): Promise<ImageToolOutput>;
  cartoonize(input: ImageToolInput): Promise<ImageToolOutput>;
  colorize(input: ImageToolInput): Promise<ImageToolOutput>;
  generate(prompt: string): Promise<ImageToolOutput>;
}

export interface ImageToolProcessorOptions {
  readonly aiProvider?: ImageAiProvider;
  readonly maxFileBytes?: number;
  readonly timeoutMs?: number;
}

export interface ImageToolSessionSnapshot {
  readonly state: ImageToolsSessionState;
  readonly selectedTool?: ImageToolId | undefined;
  readonly imageCount: number;
}

const toolIdSchema = z.enum(IMAGE_TOOLS_MENU.map((tool) => tool.id) as [ImageToolId, ...ImageToolId[]]);
const imageMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/tiff']);
export const DEFAULT_IMAGE_MAX_FILE_BYTES = 10 * 1024 * 1024;
const defaultMaxFileBytes = DEFAULT_IMAGE_MAX_FILE_BYTES;
const defaultTimeoutMs = 30_000;

function ensureImageInput(input: ImageToolInput, maxFileBytes: number): void {
  if (!imageMimeTypes.has(input.mimeType))
    throw new Error('Unsupported image type. Use JPEG, PNG, WEBP, GIF, or TIFF.');
  if (!Buffer.isBuffer(input.buffer) || input.buffer.length === 0) throw new Error('Image file is empty.');
  if (input.buffer.length > maxFileBytes) throw new Error('Image file exceeds the maximum allowed size.');
}

async function withTimeout<T>(operation: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Image processing timed out.')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function unsupportedAiTool(tool: ImageToolId): never {
  throw new Error(`Image AI provider is not configured for "${tool}".`);
}

export class ImageToolsSession {
  private state: ImageToolsSessionState = 'SELECTING_TOOL';
  private selectedTool: ImageToolId | undefined;
  private readonly images: ImageToolInput[] = [];

  snapshot(): ImageToolSessionSnapshot {
    return {
      state: this.state,
      ...(this.selectedTool ? { selectedTool: this.selectedTool } : {}),
      imageCount: this.images.length,
    };
  }

  selectTool(input: unknown): ImageToolId {
    const parsed = toolIdSchema.safeParse(input);
    if (!parsed.success) throw new Error('Invalid Image Tools selection.');
    this.selectedTool = parsed.data;
    this.images.length = 0;
    this.state = parsed.data === 'generator' ? 'WAITING_FOR_PROMPT' : 'WAITING_FOR_IMAGE';
    return parsed.data;
  }

  addImage(input: ImageToolInput): void {
    if (this.state !== 'WAITING_FOR_IMAGE') throw new Error('This Image Tools session is not waiting for an image.');
    this.images.push(input);
    if (this.selectedTool !== 'collage') this.state = 'READY';
  }

  completeCollageInput(): void {
    if (this.selectedTool !== 'collage' || this.images.length < 2) {
      throw new Error('Collage Maker requires at least two images.');
    }
    this.state = 'READY';
  }

  acceptPrompt(prompt: string): string {
    if (this.selectedTool !== 'generator' || this.state !== 'WAITING_FOR_PROMPT') {
      throw new Error('This Image Tools session is not waiting for a prompt.');
    }
    const value = prompt.trim();
    if (value.length < 3 || value.length > 1_000) throw new Error('Prompt must contain 3 to 1,000 characters.');
    this.state = 'READY';
    return value;
  }

  getInput(): readonly ImageToolInput[] {
    if (this.state !== 'READY' || !this.selectedTool) throw new Error('Image Tools input is not complete.');
    return this.images;
  }

  getSelectedTool(): ImageToolId {
    if (!this.selectedTool) throw new Error('No Image Tool has been selected.');
    return this.selectedTool;
  }

  cancel(): void {
    this.state = 'SELECTING_TOOL';
    this.selectedTool = undefined;
    this.images.length = 0;
  }
}

export class ImageToolProcessor {
  private readonly aiProvider: ImageAiProvider | undefined;
  private readonly maxFileBytes: number;
  private readonly timeoutMs: number;

  constructor(options: ImageToolProcessorOptions = {}) {
    this.aiProvider = options.aiProvider;
    this.maxFileBytes = options.maxFileBytes ?? defaultMaxFileBytes;
    this.timeoutMs = options.timeoutMs ?? defaultTimeoutMs;
    if (!Number.isInteger(this.maxFileBytes) || this.maxFileBytes < 1) throw new Error('Image size limit is invalid.');
    if (!Number.isInteger(this.timeoutMs) || this.timeoutMs < 100) throw new Error('Image timeout is invalid.');
  }

  async process(tool: ImageToolId, inputs: readonly ImageToolInput[], prompt?: string): Promise<ImageToolOutput> {
    if (tool === 'generator') {
      const value = prompt?.trim();
      if (!value) throw new Error('An image generation prompt is required.');
      return withTimeout(this.aiProvider?.generate(value) ?? Promise.reject(unsupportedAiTool(tool)), this.timeoutMs);
    }

    if (inputs.length === 0) throw new Error('At least one image is required.');
    inputs.forEach((input) => ensureImageInput(input, this.maxFileBytes));
    const firstInput = inputs[0];
    if (!firstInput) throw new Error('At least one image is required.');

    if (tool === 'background-remover')
      return withTimeout(
        this.aiProvider?.removeBackground(firstInput) ?? Promise.reject(unsupportedAiTool(tool)),
        this.timeoutMs,
      );
    if (tool === 'cartoonizer')
      return withTimeout(
        this.aiProvider?.cartoonize(firstInput) ?? Promise.reject(unsupportedAiTool(tool)),
        this.timeoutMs,
      );
    if (tool === 'colorizer')
      return withTimeout(
        this.aiProvider?.colorize(firstInput) ?? Promise.reject(unsupportedAiTool(tool)),
        this.timeoutMs,
      );
    if (tool === 'compressor') return this.compress(firstInput);
    if (tool === 'sticker') return this.sticker(firstInput);
    if (tool === 'pdf') return this.toPdf(firstInput);
    if (tool === 'collage') return this.collage(inputs);
    if (tool === 'enhancer') return this.enhance(firstInput);
    return this.upscale(firstInput);
  }

  private async compress(input: ImageToolInput): Promise<ImageToolOutput> {
    const buffer = await withTimeout(
      sharp(input.buffer).rotate().jpeg({ quality: 72, mozjpeg: true }).toBuffer(),
      this.timeoutMs,
    );
    return { buffer, mimeType: 'image/jpeg', fileName: 'compressed.jpg' };
  }

  private async sticker(input: ImageToolInput): Promise<ImageToolOutput> {
    const buffer = await withTimeout(
      sharp(input.buffer)
        .rotate()
        .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .webp({ quality: 85 })
        .toBuffer(),
      this.timeoutMs,
    );
    return { buffer, mimeType: 'image/webp', fileName: 'sticker.webp' };
  }

  private async enhance(input: ImageToolInput): Promise<ImageToolOutput> {
    const buffer = await withTimeout(
      sharp(input.buffer)
        .rotate()
        .modulate({ brightness: 1.05, saturation: 1.08 })
        .sharpen()
        .jpeg({ quality: 88 })
        .toBuffer(),
      this.timeoutMs,
    );
    return { buffer, mimeType: 'image/jpeg', fileName: 'enhanced.jpg' };
  }

  private async upscale(input: ImageToolInput): Promise<ImageToolOutput> {
    const metadata = await withTimeout(sharp(input.buffer).metadata(), this.timeoutMs);
    const width = Math.min((metadata.width ?? 1) * 2, 4_096);
    const buffer = await withTimeout(
      sharp(input.buffer).rotate().resize({ width, withoutEnlargement: false }).png().toBuffer(),
      this.timeoutMs,
    );
    return { buffer, mimeType: 'image/png', fileName: 'upscaled.png' };
  }

  private async toPdf(input: ImageToolInput): Promise<ImageToolOutput> {
    const png = await withTimeout(sharp(input.buffer).rotate().png().toBuffer(), this.timeoutMs);
    const image = await PDFDocument.create();
    const embedded = await image.embedPng(png);
    const page = image.addPage([embedded.width, embedded.height]);
    page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
    return { buffer: Buffer.from(await image.save()), mimeType: 'application/pdf', fileName: 'image.pdf' };
  }

  private async collage(inputs: readonly ImageToolInput[]): Promise<ImageToolOutput> {
    if (inputs.length < 2 || inputs.length > 4) throw new Error('Collage Maker accepts 2 to 4 images.');
    const cellSize = 800;
    const columns = inputs.length > 2 ? 2 : inputs.length;
    const rows = Math.ceil(inputs.length / columns);
    const composites = await Promise.all(
      inputs.map(async (input) => ({
        input: await sharp(input.buffer).rotate().resize(cellSize, cellSize, { fit: 'cover' }).png().toBuffer(),
      })),
    );
    const buffer = await withTimeout(
      sharp({ create: { width: columns * cellSize, height: rows * cellSize, channels: 4, background: '#ffffff' } })
        .composite(
          composites.map((item, index) => ({
            input: item.input,
            left: (index % columns) * cellSize,
            top: Math.floor(index / columns) * cellSize,
          })),
        )
        .jpeg({ quality: 88 })
        .toBuffer(),
      this.timeoutMs,
    );
    return { buffer, mimeType: 'image/jpeg', fileName: 'collage.jpg' };
  }
}
