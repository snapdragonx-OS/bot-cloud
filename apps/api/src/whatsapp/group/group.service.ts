import type { BotOutboundSender, GroupAdministration, SupportedLocale } from '@bot-cloud/contracts';
import {
  GroupAuthorizationError,
  type BotExecutionContext,
  type GroupAuthorizedContext,
  type GroupAuthorizationService,
} from '@bot-cloud/server-core';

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

  async handleCommand(
    context: BotExecutionContext,
    command: GroupCommandDefinition,
    _locale?: SupportedLocale,
  ): Promise<void> {
    if (!context.isGroup || !context.chatJid.endsWith('@g.us')) return;
    if (!this.authorization || !this.administration) {
      throw new Error('Group command authorization is not configured for this bot runtime.');
    }

    let authorized: GroupAuthorizedContext;
    try {
      authorized = await this.authorization.authorize(context, command.accessPolicy);
    } catch (error) {
      // Authorization denials are intentionally silent in Group Bot.
      if (error instanceof GroupAuthorizationError) return;
      throw error;
    }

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
