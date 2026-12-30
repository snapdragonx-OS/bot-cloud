import type { BotOutboundSender, GroupAdministration, SupportedLocale } from '@bot-cloud/contracts';
import type { BotExecutionContext, GroupAuthorizedContext, GroupAuthorizationService } from '@bot-cloud/server-core';

import type { GroupCommandDefinition } from './commands/group-command.types.js';

/**
 * Executes registered Group Bot commands without user-facing group replies.
 * Group Bot is silent by default; operational failures are allowed to propagate
 * to the inbound runtime's diagnostic logger.
 */
export class OnboardingGroupService {
  constructor(
    private readonly _messenger: BotOutboundSender,
    private readonly authorization?: GroupAuthorizationService,
    private readonly administration?: GroupAdministration,
  ) {}

  async handleCommand(context: BotExecutionContext, command: GroupCommandDefinition): Promise<void> {
    if (!context.isGroup || !context.chatJid.endsWith('@g.us')) return;
    if (!this.authorization || !this.administration) {
      throw new Error('Group command authorization is not configured for this bot runtime.');
    }

    // Authorization failures propagate to the runtime's sanitized security
    // diagnostics, but never produce a user-facing reply in the group.
    const authorized: GroupAuthorizedContext = await this.authorization.authorize(context, command.accessPolicy);

    if (command.action.type === 'SET_MESSAGING_MODE') {
      await this.administration.setGroupMessagingMode(authorized.groupJid, command.action.mode);
    }
  }

  async showMenu(to: string, locale: SupportedLocale): Promise<void> {
    await this._messenger.sendList(to, locale === 'id' ? 'Pilih fitur BOT GRUP' : 'Choose a Group feature', {
      buttonText: locale === 'id' ? 'Pilih Fitur' : 'Choose Feature',
      sections: [
        {
          title: 'BOT GRUP',
          rows: [
            {
              id: 'bot-group:join',
              title: 'JOIN GRUP',
              description: locale === 'id' ? 'Gabung ke grup via invite link' : 'Join a group via invite link',
            },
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
