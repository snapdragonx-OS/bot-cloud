import { z } from 'zod';

const e164Number = z
  .string()
  .regex(/^\+[1-9]\d{7,14}$/, 'Must be an international E.164 phone number');

const runtimeEnvironmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  OWNER_WHATSAPP_NUMBER: e164Number,
  MASTER_BOT_WHATSAPP_NUMBER: e164Number,
});

export type RuntimeEnvironment = z.infer<typeof runtimeEnvironmentSchema>;

export function loadRuntimeEnvironment(
  source: NodeJS.ProcessEnv = process.env,
): RuntimeEnvironment {
  const parsed = runtimeEnvironmentSchema.safeParse(source);

  if (!parsed.success) {
    throw new Error('Runtime configuration is invalid. Check required environment variables.');
  }

  if (parsed.data.OWNER_WHATSAPP_NUMBER === parsed.data.MASTER_BOT_WHATSAPP_NUMBER) {
    throw new Error('OWNER and Master Bot WhatsApp numbers must be different.');
  }

  return parsed.data;
}
