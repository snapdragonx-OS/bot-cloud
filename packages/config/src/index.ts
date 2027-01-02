import { z } from 'zod';

const e164Number = z.string().regex(/^\+[1-9]\d{7,14}$/, 'Must be an international E.164 phone number');

const httpsUrl = z
  .string()
  .url()
  .refine(
    (value) => {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash;
    },
    { message: 'Must be an HTTPS URL without credentials, query, or fragment' },
  );

const postgresUrl = z
  .string()
  .url()
  .refine(
    (value) => {
      const url = new URL(value);
      return (url.protocol === 'postgres:' || url.protocol === 'postgresql:') && !url.username.includes(' ');
    },
    { message: 'Must be a valid PostgreSQL connection URL' },
  );

const optionalEnv = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

const runtimeEnvironmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    OWNER_WHATSAPP_NUMBER: e164Number,
    MASTER_BOT_WHATSAPP_NUMBER: e164Number,
    DATABASE_URL: optionalEnv(postgresUrl),
    TEST_DATABASE_URL: optionalEnv(postgresUrl),
    DATABASE_DIRECT_URL: optionalEnv(postgresUrl),
    BOT_AUTH_ENCRYPTION_KEY: z
      .string()
      .regex(/^[0-9a-fA-F]{64}$/, 'Must be a 32-byte encryption key encoded as 64 hexadecimal characters'),
    DASHSCOPE_API_KEY: optionalEnv(z.string().min(1)),
    ALIBABA_MODEL_STUDIO_BASE_URL: optionalEnv(httpsUrl),
    ALIBABA_MODEL_STUDIO_MODEL: optionalEnv(z.string().min(1)),
    ALIBABA_MODEL_STUDIO_VIDEO_MODEL: optionalEnv(z.string().min(1)),
    ALIBABA_MODEL_STUDIO_AUDIO_MODEL: optionalEnv(z.string().min(1)),
    ALIBABA_MODEL_STUDIO_DOCUMENT_MODEL: optionalEnv(z.string().min(1)),
  })
  .superRefine((value, context) => {
    const providerSettings = [
      value.DASHSCOPE_API_KEY,
      value.ALIBABA_MODEL_STUDIO_BASE_URL,
      value.ALIBABA_MODEL_STUDIO_MODEL,
    ];
    const configuredCount = providerSettings.filter((setting) => setting !== undefined).length;
    let mediaModelSetting = 'ALIBABA_MODEL_STUDIO_VIDEO_MODEL';
    if (value.ALIBABA_MODEL_STUDIO_AUDIO_MODEL) {
      mediaModelSetting = 'ALIBABA_MODEL_STUDIO_AUDIO_MODEL';
    }
    if (value.ALIBABA_MODEL_STUDIO_DOCUMENT_MODEL) {
      mediaModelSetting = 'ALIBABA_MODEL_STUDIO_DOCUMENT_MODEL';
    }
    const hasMediaModel = Boolean(
      value.ALIBABA_MODEL_STUDIO_VIDEO_MODEL ||
        value.ALIBABA_MODEL_STUDIO_AUDIO_MODEL ||
        value.ALIBABA_MODEL_STUDIO_DOCUMENT_MODEL,
    );

    if (hasMediaModel && configuredCount !== providerSettings.length) {
      context.addIssue({
        code: 'custom',
        path: [mediaModelSetting],
        message: value.ALIBABA_MODEL_STUDIO_DOCUMENT_MODEL
          ? 'A document model requires complete Alibaba Model Studio provider configuration.'
          : value.ALIBABA_MODEL_STUDIO_AUDIO_MODEL
            ? 'An audio model requires complete Alibaba Model Studio provider configuration.'
            : 'A video model requires complete Alibaba Model Studio provider configuration.',
      });
    }

    if (configuredCount !== 0 && configuredCount !== providerSettings.length) {
      context.addIssue({
        code: 'custom',
        message: 'Alibaba Model Studio API key, base URL, and model must be configured together.',
      });
    }
  });

export type RuntimeEnvironment = z.infer<typeof runtimeEnvironmentSchema>;

export function loadRuntimeEnvironment(source: NodeJS.ProcessEnv = process.env): RuntimeEnvironment {
  const parsed = runtimeEnvironmentSchema.safeParse(source);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => {
        const field = issue.path.length > 0 ? issue.path.join('.') : 'environment configuration';
        return field + ': ' + issue.message;
      })
      .join('; ');
    throw new Error('Runtime configuration is invalid: ' + details);
  }

  if (parsed.data.OWNER_WHATSAPP_NUMBER === parsed.data.MASTER_BOT_WHATSAPP_NUMBER) {
    throw new Error('OWNER and Master Bot WhatsApp numbers must be different.');
  }

  return parsed.data;
}
