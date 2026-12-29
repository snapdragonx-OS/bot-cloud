import type { BotOutboundSender, ProviderIdentity, SupportedLocale } from '@bot-cloud/contracts';
import { createBotExecutionContext, type GroupAdministrationService } from '@bot-cloud/server-core';

export type GroupAdministrationMode = 'OPEN' | 'CLOSED';

export function parseGroupAdministrationCommand(input: string): GroupAdministrationMode | undefined {
  const value = input.trim().toLowerCase();
  if (value === '.gc open') return 'OPEN';
  if (value === '.gc close') return 'CLOSED';
  return undefined;
}

/**
 * Owns Master Bot group commands and group-scoped interactions.
 * It is deliberately independent from the BOT PRIVATE onboarding service.
 */
export class OnboardingGroupService {
  constructor(
    private readonly messenger: BotOutboundSender,
    private readonly groupAdministration?: GroupAdministrationService,
  ) {}

  async handleCommand(
    sender: ProviderIdentity,
    mode: GroupAdministrationMode,
    chatJid?: string,
    isGroup?: boolean,
    locale?: SupportedLocale,
  ): Promise<void> {
    const recipient = chatJid ?? sender.value;
    if (!isGroup || !chatJid) {
      await this.messenger.sendText(
        recipient,
        locale === 'id' ? 'Perintah ini hanya dapat digunakan di grup.' : 'This command can only be used in a group.',
      );
      return;
    }
    if (!this.groupAdministration) {
      await this.messenger.sendText(recipient, 'Group administration is not enabled in this runtime.');
      return;
    }

    try {
      await this.groupAdministration.setMessagingMode(
        createBotExecutionContext({
          botId: 'master-bot',
          botKind: 'MASTER_BOT',
          chatJid,
          isGroup: true,
          sender,
          participantIdentity: sender,
          outboundSender: this.messenger,
        }),
        mode,
      );
      await this.messenger.sendText(
        recipient,
        mode === 'CLOSED'
          ? locale === 'id'
            ? 'Grup ditutup. Hanya admin yang dapat mengirim pesan.'
            : 'Group closed. Only admins can send messages.'
          : locale === 'id'
            ? 'Grup dibuka. Semua anggota dapat mengirim pesan.'
            : 'Group opened. All members can send messages.',
      );
    } catch (error) {
      await this.messenger.sendText(recipient, error instanceof Error ? error.message : 'Group administration failed.');
    }
  }

  async showMenu(to: string, locale: SupportedLocale): Promise<void> {
    await this.messenger.sendList(to, locale === 'id' ? 'Pilih fitur BOT GRUP' : 'Choose a Group feature', {
      buttonText: locale === 'id' ? 'Pilih Fitur' : 'Choose Feature',
      sections: [{
        title: 'BOT GRUP',
        rows: [
          { id: 'group:messaging-mode', title: locale === 'id' ? 'Pengaturan Pesan' : 'Messaging Settings', description: locale === 'id' ? 'Atur izin pesan grup' : 'Configure group messaging' },
          { id: 'group:back', title: locale === 'id' ? 'Kembali' : 'Back', description: locale === 'id' ? 'Kembali ke menu utama' : 'Return to main menu' },
        ],
      }],
    });
  }
}
