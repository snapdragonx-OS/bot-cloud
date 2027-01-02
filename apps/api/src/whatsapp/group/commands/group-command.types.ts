import type { GroupFeatureAccessPolicy, GroupMessagingMode } from '@bot-cloud/contracts';

export type GroupCommandAction =
  | { readonly type: 'BOT_LEAVE' }
  | { readonly type: 'HIDE_TAG'; readonly text?: string }
  | { readonly type: 'SET_MESSAGING_MODE'; readonly mode: GroupMessagingMode }
  | { readonly type: 'GET_GROUP_INFO' }
  | { readonly type: 'SET_GROUP_NAME'; readonly name?: string }
  | { readonly type: 'SET_GROUP_DESC'; readonly description?: string }
  | { readonly type: 'SET_GROUP_RULES'; readonly rules?: string }
  | { readonly type: 'LIST_GROUP_ADMINS' }
  | { readonly type: 'COUNT_GROUP_MEMBERS' }
  | { readonly type: 'PROMOTE_PARTICIPANT' }
  | { readonly type: 'DEMOTE_PARTICIPANT' }
  | { readonly type: 'KICK_PARTICIPANT' }
  | { readonly type: 'BAN_PARTICIPANT' }
  | { readonly type: 'SET_ANTILINK'; readonly enabled: boolean }
  | { readonly type: 'SET_ANTISTICKER'; readonly enabled: boolean };

export interface GroupCommandDefinition {
  readonly command: string;
  readonly accessPolicy: GroupFeatureAccessPolicy;
  readonly action: GroupCommandAction;
}
