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
    {
      message: 'Must be an HTTPS URL without credentials, query, or fragment',
    },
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

const runtimeEnvironmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    OWNER_WHATSAPP_NUMBER: e164Number,
    MASTER_BOT_WHATSAPP_NUMBER: e164Number,
    DATABASE_URL: postgresUrl.optional(),
    DATABASE_DIRECT_URL: postgresUrl.optional(),
    DASHSCOPE_API_KEY: z.string().min(1).optional(),
    ALIBABA_MODEL_STUDIO_BASE_URL: httpsUrl.optional(),
    ALIBABA_MODEL_STUDIO_MODEL: z.string().min(1).optional(),
  })
  .superRefine((value, context) => {
    const providerSettings = [
      value.DASHSCOPE_API_KEY,
      value.ALIBABA_MODEL_STUDIO_BASE_URL,
      value.ALIBABA_MODEL_STUDIO_MODEL,
    ];
    const configuredCount = providerSettings.filter((setting) => setting !== undefined).length;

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
    throw new Error('Runtime configuration is invalid. Check required environment variables.');
  }

  if (parsed.data.OWNER_WHATSAPP_NUMBER === parsed.data.MASTER_BOT_WHATSAPP_NUMBER) {
    throw new Error('OWNER and Master Bot WhatsApp numbers must be different.');
  }

  return parsed.data;
}
