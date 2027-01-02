import type {
  BotOutboundSender,
  GroupAdministration,
  GroupMentionMedia,
  GroupMessageKey,
  GroupMetadataProvider,
  SupportedLocale,
} from '@bot-cloud/contracts';
import type { BotExecutionContext, GroupAuthorizedContext, GroupAuthorizationService } from '@bot-cloud/server-core';

import type { GroupCommandDefinition } from './commands/group-command.types.js';

export interface GroupFeatureSettings {
  readonly antilinkEnabled: boolean;
  readonly antistickerEnabled: boolean;
  readonly rules?: string;
}

export interface GroupSettingsStore {
  getSettings(botId: string, groupJid: string): Promise<GroupFeatureSettings>;
  updateSettings(botId: string, groupJid: string, patch: Partial<GroupFeatureSettings>): Promise<GroupFeatureSettings>;
}

export class InMemoryGroupSettingsStore implements GroupSettingsStore {
  private readonly store = new Map<string, GroupFeatureSettings>();

  async getSettings(botId: string, groupJid: string): Promise<GroupFeatureSettings> {
    return this.store.get(`${botId}:${groupJid}`) ?? { antilinkEnabled: false, antistickerEnabled: false };
  }

  async updateSettings(
    botId: string,
    groupJid: string,
    patch: Partial<GroupFeatureSettings>,
  ): Promise<GroupFeatureSettings> {
    const current = await this.getSettings(botId, groupJid);
    const next: GroupFeatureSettings = { ...current, ...patch };
    this.store.set(`${botId}:${groupJid}`, next);
    return next;
  }
}

export interface GroupCommandExecutionInput {
  readonly mentionedJids?: readonly string[];
  readonly quotedParticipantJid?: string;
  readonly quotedMessageKey?: GroupMessageKey;
  readonly quotedText?: string;
  readonly media?: GroupMentionMedia;
  readonly botJids?: readonly string[];
}

export type GroupTargetResolutionResult =
  | { readonly ok: true; readonly targetJid: string }
  | { readonly ok: false; readonly reason: string };

function displayParticipantLabel(): string {
  return 'anggota grup';
}

export function resolveGroupTargetParticipant(input: GroupCommandExecutionInput): GroupTargetResolutionResult {
  const mentions = [...new Set((input.mentionedJids ?? []).map((j) => j.trim()).filter(Boolean))];
  const quoted = input.quotedParticipantJid?.trim() || undefined;

  if (mentions.length > 1) {
    return { ok: false, reason: '⚠️ Please target a single participant.' };
  }
  const mention = mentions[0];
  if (mention && quoted && mention !== quoted) {
    return {
      ok: false,
      reason: '🔀 Conflicting target: both mention and reply target were provided. Use only one.',
    };
  }
  const targetJid = mention ?? quoted;
  if (!targetJid) {
    return { ok: false, reason: '❗ Target required: mention a member (@user) or reply to their message.' };
  }
  if (!targetJid.includes('@')) {
    return { ok: false, reason: '❌ Invalid target participant JID.' };
  }
  if (input.botJids?.some((botJid) => botJid.trim() === targetJid)) {
    return { ok: false, reason: '🤖 Cannot target the bot itself.' };
  }
  return { ok: true, targetJid };
}

const URL_PATTERN = /(?:https?:\/\/|www\.)\S+|\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?:\/\S*)?/i;

/**
 * Executes registered Group Bot commands and inbound moderation (antilink/antisticker).
 */
export class OnboardingGroupService {
  private readonly settingsStore: GroupSettingsStore;

  constructor(
    private readonly _messenger: BotOutboundSender,
    private readonly authorization?: GroupAuthorizationService,
    private readonly administration?: GroupAdministration,
    private readonly metadataProvider?: GroupMetadataProvider,
    settingsStore?: GroupSettingsStore,
  ) {
    this.settingsStore = settingsStore ?? new InMemoryGroupSettingsStore();
  }

  async handleCommand(
    context: BotExecutionContext,
    command: GroupCommandDefinition,
    input: GroupCommandExecutionInput = {},
  ): Promise<string | undefined> {
    if (!context.isGroup || !context.chatJid.endsWith('@g.us')) return undefined;
    if (!this.authorization || !this.administration) {
      throw new Error('Group command authorization is not configured for this bot runtime.');
    }

    const authorized: GroupAuthorizedContext = await this.authorization.authorize(context, command.accessPolicy);
    const groupJid = authorized.groupJid;
    const action = command.action;

    switch (action.type) {
      case 'BOT_LEAVE': {
        if (!this.administration.leaveGroup) {
          throw new Error('⚠️ Group leave operation is not supported by this transport.');
        }
        await this.administration.leaveGroup(groupJid);
        return '👋 Left the group.';
      }
      case 'HIDE_TAG': {
        const messageText = action.text?.trim() || input.quotedText?.trim() || '';
        if (!messageText && !input.media) {
          return '❗ Usage: .h <text> or reply to a message with .h';
        }
        const meta = this.metadataProvider ?? this.authorization;
        if (!meta) {
          throw new Error('Group metadata provider is not configured.');
        }
        if (!this.administration.sendGroupMentionMessage) {
          throw new Error('Group mention messaging is not supported by this transport.');
        }
        const participants = await meta.getGroupParticipants(context.botId, groupJid);
        const mentions = [
          ...new Set(
            participants
              .map((p) => p.identity.value.trim())
              .filter((jid) => jid.includes('@') && (jid.endsWith('@s.whatsapp.net') || jid.endsWith('@lid'))),
          ),
        ];
        if (mentions.length === 0) {
          throw new Error('No valid group participants available to mention.');
        }
        if (input.media) {
          await this.administration.sendGroupMentionMessage(groupJid, messageText, mentions, input.media);
        } else {
          await this.administration.sendGroupMentionMessage(groupJid, messageText, mentions);
        }
        return undefined;
      }
      case 'SET_MESSAGING_MODE': {
        await this.administration.setGroupMessagingMode(groupJid, action.mode);
        return action.mode === 'CLOSED'
          ? '🌙 Group closed: only admins can send messages.'
          : '✅ Group opened: members can send messages.';
      }
      case 'GET_GROUP_INFO': {
        if (!this.administration.getGroupInfo) {
          throw new Error('Group info operation is not supported by this transport.');
        }
        const info = await this.administration.getGroupInfo(groupJid);
        const settings = await this.settingsStore.getSettings(context.botId, groupJid);
        const lines = [
          `Group: ${info.subject}`,
          `Members: ${info.memberCount}`,
          `Admins: ${info.adminCount}`,
          ...(info.description ? [`Description: ${info.description}`] : []),
          ...(settings.rules ? [`Rules: ${settings.rules}`] : []),
        ];
        return `🌐 ${lines.join('\n')}`;
      }
      case 'SET_GROUP_NAME': {
        if (!action.name?.trim()) return '❗ Usage: .gc set name <group name>';
        if (!this.administration.setGroupSubject) {
          throw new Error('Group subject update is not supported by this transport.');
        }
        await this.administration.setGroupSubject(groupJid, action.name.trim());
        return `✏️ Group name updated to: ${action.name.trim()}`;
      }
      case 'SET_GROUP_DESC': {
        if (!action.description?.trim()) return '❗ Usage: .gc set desc <description>';
        if (!this.administration.setGroupDescription) {
          throw new Error('Group description update is not supported by this transport.');
        }
        await this.administration.setGroupDescription(groupJid, action.description.trim());
        return '📝 Group description updated.';
      }
      case 'SET_GROUP_RULES': {
        if (!action.rules?.trim()) return '❗ Usage: .gc setrules <rules>';
        await this.settingsStore.updateSettings(context.botId, groupJid, { rules: action.rules.trim() });
        return '✅ Group rules updated.';
      }
      case 'LIST_GROUP_ADMINS': {
        if (!this.metadataProvider) {
          throw new Error('Group metadata provider is not configured.');
        }
        const participants = await this.metadataProvider.getGroupParticipants(context.botId, groupJid);
        const adminCount = participants.filter((participant) => participant.isAdmin).length;
        return adminCount > 0
          ? `🛡️ Ditemukan ${adminCount} admin di grup.`
          : '🔎 Tidak ada admin yang ditemukan.';
      }
      case 'COUNT_GROUP_MEMBERS': {
        if (!this.metadataProvider) {
          throw new Error('Group metadata provider is not configured.');
        }
        const participants = await this.metadataProvider.getGroupParticipants(context.botId, groupJid);
        return `🔢 This group has ${participants.length} members.`;
      }
      case 'PROMOTE_PARTICIPANT': {
        const target = resolveGroupTargetParticipant(input);
        if (!target.ok) return target.reason;
        if (!this.administration.promoteParticipant) {
          throw new Error('Promote operation is not supported by this transport.');
        }
        await this.administration.promoteParticipant(groupJid, target.targetJid);
        return '⭐ Berhasil menjadikan anggota yang dipilih sebagai admin.';
      }
      case 'DEMOTE_PARTICIPANT': {
        const target = resolveGroupTargetParticipant(input);
        if (!target.ok) return target.reason;
        if (!this.administration.demoteParticipant) {
          throw new Error('Demote operation is not supported by this transport.');
        }
        await this.administration.demoteParticipant(groupJid, target.targetJid);
        return '👤 Berhasil mencabut status admin anggota yang dipilih.';
      }
      case 'KICK_PARTICIPANT': {
        const target = resolveGroupTargetParticipant(input);
        if (!target.ok) return target.reason;
        if (!this.administration.removeParticipant) {
          throw new Error('Kick operation is not supported by this transport.');
        }
        await this.administration.removeParticipant(groupJid, target.targetJid);
        return '❌ Berhasil mengeluarkan anggota yang dipilih dari grup.';
      }
      case 'BAN_PARTICIPANT': {
        const target = resolveGroupTargetParticipant(input);
        if (!target.ok) return target.reason;
        let deleted = false;
        let deleteError: string | undefined;
        if (input.quotedMessageKey && this.administration.deleteGroupMessage) {
          try {
            await this.administration.deleteGroupMessage(groupJid, input.quotedMessageKey);
            deleted = true;
          } catch (error) {
            deleteError = error instanceof Error ? error.message : 'Message deletion failed.';
          }
        }
        if (!this.administration.removeParticipant) {
          throw new Error('Remove participant operation is not supported by this transport.');
        }
        let removed = false;
        let removeError: string | undefined;
        try {
          await this.administration.removeParticipant(groupJid, target.targetJid);
          removed = true;
        } catch (error) {
          removeError = error instanceof Error ? error.message : 'Participant removal failed.';
        }
        const deleteStatus = input.quotedMessageKey
          ? deleted
            ? 'message deleted'
            : `❌ message deletion failed (${deleteError ?? 'unsupported'})`
          : 'no target message key to delete';
        const removeStatus = removed ? 'participant removed' : `❌ participant removal failed (${removeError})`;
        return `⛔ Hasil ban: ${deleteStatus}; ${removeStatus}.`;
      }
      case 'SET_ANTILINK': {
        await this.settingsStore.updateSettings(context.botId, groupJid, { antilinkEnabled: action.enabled });
        return action.enabled ? '🛡️ Antilink enabled.' : '❌ Antilink disabled.';
      }
      case 'SET_ANTISTICKER': {
        await this.settingsStore.updateSettings(context.botId, groupJid, { antistickerEnabled: action.enabled });
        return action.enabled ? '🛡️ Antisticker enabled.' : '❌ Antisticker disabled.';
      }
    }
  }

  async enforceInboundModeration(params: {
    readonly botId: string;
    readonly groupJid: string;
    readonly senderJid: string;
    readonly text?: string;
    readonly hasSticker?: boolean;
    readonly messageKey: GroupMessageKey;
  }): Promise<{ readonly deleted: boolean; readonly reason?: 'antilink' | 'antisticker' }> {
    if (!params.groupJid.endsWith('@g.us') || !this.administration?.deleteGroupMessage) {
      return { deleted: false };
    }
    const settings = await this.settingsStore.getSettings(params.botId, params.groupJid);
    const violatesLinkRule = settings.antilinkEnabled && Boolean(params.text && URL_PATTERN.test(params.text));
    const violatesStickerRule = settings.antistickerEnabled && Boolean(params.hasSticker);
    if (!violatesLinkRule && !violatesStickerRule) return { deleted: false };

    // Admin messages are exempt. If live metadata cannot be verified, fail safe:
    // do not delete a message whose sender role is unknown.
    const metadata = this.metadataProvider ?? this.authorization;
    if (!metadata) return { deleted: false };
    let participants;
    try {
      participants = await metadata.getGroupParticipants(params.botId, params.groupJid);
    } catch {
      return { deleted: false };
    }
    const sender = participants.find((participant) => participant.identity.value === params.senderJid);
    if (!sender || sender.isAdmin) return { deleted: false };

    await this.administration.deleteGroupMessage(params.groupJid, params.messageKey);
    return { deleted: true, reason: violatesLinkRule ? 'antilink' : 'antisticker' };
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
              title: '🌐 JOIN GRUP',
              description: locale === 'id' ? 'Gabung ke grup via invite link' : 'Join a group via invite link',
            },
            {
              id: 'group:messaging-mode',
              title: locale === 'id' ? '💬 Pengaturan Pesan' : '💬 Messaging Settings',
              description: locale === 'id' ? 'Atur izin pesan grup' : 'Configure group messaging',
            },
            {
              id: 'group:back',
              title: locale === 'id' ? '↩️ Kembali' : '↩️ Back',
              description: locale === 'id' ? 'Kembali ke menu utama' : 'Return to main menu',
            },
          ],
        },
      ],
    });
  }
}
