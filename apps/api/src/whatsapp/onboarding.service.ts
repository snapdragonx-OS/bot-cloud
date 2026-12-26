import type { proto } from '@whiskeysockets/baileys';
import type { ProviderIdentity, SupportedLocale } from '@bot-cloud/contracts';
import {
  WhatsAppInboundPipeline,
  resolveInitialInteraction,
  type InitialInteraction,
} from '@bot-cloud/server-core';

import type { InboundWhatsAppMessage } from './baileys.transport.js';

export interface OnboardingMessenger {
  sendText(to: string, text: string): Promise<void>;
  sendButtons(
    to: string,
    text: string,
    buttons: readonly { readonly id: string; readonly label: string }[],
  ): Promise<void>;
}

function readText(message: proto.IMessage): string {
  return (
    message.conversation ??
    message.extendedTextMessage?.text ??
    message.buttonsResponseMessage?.selectedButtonId ??
    message.templateButtonReplyMessage?.selectedId ??
    message.listResponseMessage?.singleSelectReply?.selectedRowId ??
    ''
  ).trim();
}

function parseLocale(input: string): SupportedLocale | undefined {
  const value = input.trim().toLowerCase();
  if (
    value === 'locale:id' ||
    value === 'id' ||
    value === '1' ||
    value === 'bahasa indonesia'
  ) {
    return 'id';
  }
  if (
    value === 'locale:en' ||
    value === 'en' ||
    value === '2' ||
    value === 'english'
  ) {
    return 'en';
  }
  return undefined;
}

function parseOption(input: string): string | undefined {
  const value = input.trim().toUpperCase();
  const match = value.match(/^OPTION:(BOT_PRIVATE|BOT_GRUP|OWN_BOT)$/);
  if (match) return match[1];
  return ['BOT_PRIVATE', 'BOT_GRUP', 'OWN_BOT'].includes(value) ? value : undefined;
}

/**
 * Live onboarding orchestration. Locale and enrollment state are intentionally
 * in-memory until the account/locale repository is connected to PostgreSQL.
 */
export class WhatsAppOnboardingService {
  private readonly locales = new Map<string, SupportedLocale>();
  private readonly enrolledUsers = new Set<string>();
  private readonly ownerIdentities: readonly ProviderIdentity[];
  private readonly pipeline: WhatsAppInboundPipeline<proto.IMessage>;

  constructor(
    ownerPhoneNumber: string,
    private readonly messenger: OnboardingMessenger,
  ) {
    const normalizedNumber = ownerPhoneNumber.replace(/\D/g, '');
    this.ownerIdentities = [
      { provider: 'baileys', kind: 'jid', value: `${normalizedNumber}@s.whatsapp.net` },
    ];

    this.pipeline = new WhatsAppInboundPipeline<proto.IMessage>({
      getRegisteredOwnerIdentities: async () => this.ownerIdentities,
      getSenderState: async (sender) => {
        const savedLocale = this.locales.get(sender.value);
        return {
          ...(savedLocale ? { savedLocale } : {}),
          isAlreadyEnrolled: this.enrolledUsers.has(sender.value),
        };
      },
      dispatch: async (interaction, message) =>
        this.dispatch(interaction, message.sender, message.content),
    });
  }

  async handle(message: InboundWhatsAppMessage): Promise<void> {
    await this.pipeline.handle({
      providerMessageId: message.providerMessageId,
      sender: message.sender,
      content: message.content,
      receivedAt: message.receivedAt,
    });
  }

  private async dispatch(
    interaction: InitialInteraction,
    sender: ProviderIdentity,
    content: proto.IMessage,
  ): Promise<void> {
    const input = readText(content);

    if (interaction.next === 'SELECT_LOCALE') {
      const locale = parseLocale(input);
      if (!locale) {
        await this.messenger.sendButtons(sender.value, 'Pilih bahasa / Choose your language', [
          { id: 'locale:id', label: 'Bahasa Indonesia (ID)' },
          { id: 'locale:en', label: 'English (EN)' },
        ]);
        return;
      }

      this.locales.set(sender.value, locale);
      const next = resolveInitialInteraction(
        sender,
        this.ownerIdentities,
        locale,
        this.enrolledUsers.has(sender.value),
      );
      await this.dispatch(next, sender, content);
      return;
    }

    if (interaction.next === 'OWNER_FLOW') {
      await this.messenger.sendText(
        sender.value,
        interaction.locale === 'id'
          ? 'Identitas OWNER terverifikasi. Jalur OWNER Bot Cloud aktif.'
          : 'OWNER identity verified. The Bot Cloud OWNER path is active.',
      );
      return;
    }

    if (interaction.next === 'USER_FIRST_CONTACT') {
      this.enrolledUsers.add(sender.value);
      await this.sendUserChoices(sender.value, interaction.locale);
      return;
    }

    const selectedOption = parseOption(input);
    if (selectedOption) {
      await this.messenger.sendText(
        sender.value,
        interaction.locale === 'id'
          ? `Pilihan ${selectedOption} diterima. Alur fitur ini belum diaktifkan.`
          : `${selectedOption} selected. This feature flow is not enabled yet.`,
      );
      return;
    }

    await this.sendUserChoices(sender.value, interaction.locale);
  }

  private async sendUserChoices(to: string, locale: SupportedLocale): Promise<void> {
    await this.messenger.sendButtons(
      to,
      locale === 'id' ? 'Hi, mau di mulai dimana ?' : 'Hi, where would you like to start?',
      [
        { id: 'option:BOT_PRIVATE', label: 'BOT PRIVATE' },
        { id: 'option:BOT_GRUP', label: 'BOT GRUP' },
        { id: 'option:OWN_BOT', label: 'OWN BOT' },
      ],
    );
  }
}
