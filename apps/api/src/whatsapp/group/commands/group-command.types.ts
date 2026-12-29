import type { GroupFeatureAccessPolicy, GroupMessagingMode } from '@bot-cloud/contracts';

export type GroupCommandAction =
  | {
      readonly type: 'SET_MESSAGING_MODE';
      readonly mode: GroupMessagingMode;
    };

export interface GroupCommandDefinition {
  readonly command: string;
  readonly accessPolicy: GroupFeatureAccessPolicy;
  readonly action: GroupCommandAction;
}
