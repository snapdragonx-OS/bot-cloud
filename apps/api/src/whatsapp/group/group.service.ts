import type { BotOutboundSender, GroupAdministration, SupportedLocale } from '@bot-cloud/contracts';
import {
  GroupAuthorizationError,
  type BotExecutionContext,
  type GroupAuthorizedContext,
  type GroupAuthorizationService,
} from '@bot-cloud/server-core';

import type { GroupCommandDefinition } from './commands/group-command.types.js';

export class OnboardingGroupService {
  constructor(
    private readonly messenger: BotOutboundSender,
    private readonly authorization?: GroupAuthorizationService,
    private readonly administration?: GroupAdministration,
  ) {}

  async handleCommand(
    context: BotExecutionContext,
    command: GroupCommandDefinition,
    locale?: SupportedLocale,
  ): Promise<void> {
    if (!context.isGroup || !context.chatJid.endsWith('@g.us')) return;
    if (!this.authorization || !this.administration) {
      throw new Error('Group command authorization is not configured for this bot runtime.');
    }

    let authorized: GroupAuthorizedContext;
    try {
      authorized = await this.authorization.authorize(context, command.accessPolicy);
    } catch (error) {
      if (!(error instanceof GroupAuthorizationError)) throw error;
      await this.messenger.sendText(
        context.chatJid,
        locale === 'id'
          ? 'Perintah ini hanya dapat digunakan oleh admin grup.'
          : locale === 'en'
            ? 'This command is restricted to WhatsApp group administrators.'
            : 'Perintah ini hanya untuk admin grup / This command is restricted to group administrators.',
      );
      return;
    }

    if (command.action.type === 'SET_MESSAGING_MODE') {
      await this.administration.setGroupMessagingMode(authorized.groupJid, command.action.mode);
      const message =
        command.action.mode === 'CLOSED'
          ? locale === 'id'
            ? 'Grup ditutup. Hanya admin yang dapat mengirim pesan.'
            : locale === 'en'
              ? 'Group closed. Only admins can send messages.'
              : 'Grup ditutup / Group closed. Hanya admin yang dapat mengirim pesan / Only admins can send messages.'
          : locale === 'id'
            ? 'Grup dibuka. Semua anggota dapat mengirim pesan.'
            : locale === 'en'
              ? 'Group opened. All members can send messages.'
              : 'Grup dibuka / Group opened. Semua anggota dapat mengirim pesan / All members can send messages.';
      await this.messenger.sendText(authorized.groupJid, message);
    }
  }

  async showMenu(to: string, locale: SupportedLocale): Promise<void> {
    await this.messenger.sendList(to, locale === 'id' ? 'Pilih fitur BOT GRUP' : 'Choose a Group feature', {
      buttonText: locale === 'id' ? 'Pilih Fitur' : 'Choose Feature',
      sections: [
        {
          title: 'BOT GRUP',
          rows: [
            {
              id: 'group:messaging-mode',
              title: locale === 'id' ? 'Pengaturan Pesan' : 'Messaging Settings',
              description: locale === 'id' ? 'Atur izin pesan grup' : 'Configure group messaging',
            },
            {
              id: 'group:back',
              title: locale === 'id' ? 'Kembali' : 'Back',
              description: locale === 'id' ? 'Kembali ke menu utama' : 'Return to main menu',
            },
          ],
        },
      ],
    });
  }
}
