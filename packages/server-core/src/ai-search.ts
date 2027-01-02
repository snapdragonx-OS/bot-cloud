export const MAX_GROUP_SEARCH_PER_UTC_DAY = 10;

export interface SearchResultItem {
  readonly title: string;
  readonly url: string;
  readonly snippet: string;
  readonly isOfficialSource: boolean;
}

export interface SearchProvider {
  readonly id: string;
  search(
    query: string,
    options: { readonly signal?: AbortSignal; readonly correlationId: string },
  ): Promise<readonly SearchResultItem[]>;
}

export interface SearchQuotaResult {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly utcDay: string;
}

export interface SearchQuotaStore {
  tryConsume(groupId: string, now?: Date): Promise<SearchQuotaResult>;
}

export function getUtcDayKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Atomic in-memory per-group UTC-day quota store.
 * Counts are keyed by (groupId, YYYY-MM-DD UTC) and never persist search queries or results.
 */
export class InMemoryAtomicSearchQuotaStore implements SearchQuotaStore {
  private readonly counts = new Map<string, number>();

  constructor(private readonly maxPerDay: number = MAX_GROUP_SEARCH_PER_UTC_DAY) {}

  async tryConsume(groupId: string, now: Date = new Date()): Promise<SearchQuotaResult> {
    const normalizedGroupId = groupId.trim();
    if (!normalizedGroupId) {
      throw new Error('Group ID is required for search quota accounting.');
    }
    const utcDay = getUtcDayKey(now);
    const key = `${normalizedGroupId}:${utcDay}`;
    const current = this.counts.get(key) ?? 0;
    if (current >= this.maxPerDay) {
      return { allowed: false, remaining: 0, utcDay };
    }
    const next = current + 1;
    this.counts.set(key, next);
    return { allowed: true, remaining: Math.max(0, this.maxPerDay - next), utcDay };
  }
}

const CASUAL_OR_OPINION_PATTERNS: readonly RegExp[] = [
  /^(hi|halo|hello|hey|pagi|siang|sore|malam|thanks|terima kasih|makasih|ok|oke)\b/i,
  /\b(menurutmu|pendapatmu|opini|what do you think|your opinion|apakah bagus|lebih baik mana)\b/i,
];

export function shouldTriggerSearch(query: string): { readonly allowed: boolean; readonly reason: string } {
  const trimmed = query.trim();
  if (trimmed.length < 4) {
    return { allowed: false, reason: 'Query is too short to require external search.' };
  }
  for (const pattern of CASUAL_OR_OPINION_PATTERNS) {
    if (pattern.test(trimmed)) {
      return { allowed: false, reason: 'Search is disabled for casual conversation or opinion prompts.' };
    }
  }
  return { allowed: true, reason: 'Factual/verification query eligible for conditional search.' };
}

export interface ExecuteSearchParams {
  readonly groupId: string;
  readonly query: string;
  readonly correlationId: string;
  readonly signal?: AbortSignal;
  readonly now?: Date;
}

export interface ExecuteSearchResult {
  readonly status: 'completed' | 'skipped' | 'quota_exhausted' | 'unavailable';
  readonly reason: string;
  /** Transient RAM-only official/primary search results; never archived. */
  readonly results: readonly SearchResultItem[];
  readonly providerUsed?: string;
  readonly remainingQuota?: number;
}

export class AiSearchService {
  constructor(
    private readonly providers: readonly SearchProvider[],
    private readonly quotaStore: SearchQuotaStore = new InMemoryAtomicSearchQuotaStore(),
  ) {}

  async executeSearch(params: ExecuteSearchParams): Promise<ExecuteSearchResult> {
    const decision = shouldTriggerSearch(params.query);
    if (!decision.allowed) {
      return { status: 'skipped', reason: decision.reason, results: [] };
    }
    if (this.providers.length === 0) {
      return { status: 'unavailable', reason: 'No search provider is configured.', results: [] };
    }

    // Atomic quota consumption: 1 operation per question regardless of sequential provider fallback.
    const quota = await this.quotaStore.tryConsume(params.groupId, params.now);
    if (!quota.allowed) {
      return {
        status: 'quota_exhausted',
        reason: 'Daily group search quota (10 operations per UTC day) has been reached.',
        results: [],
        remainingQuota: 0,
      };
    }

    // Sequential execution, max 1 attempt per provider.
    for (const provider of this.providers) {
      if (params.signal?.aborted) {
        return {
          status: 'unavailable',
          reason: 'Search was cancelled.',
          results: [],
          remainingQuota: quota.remaining,
        };
      }
      try {
        const rawResults = await provider.search(params.query.trim(), {
          ...(params.signal ? { signal: params.signal } : {}),
          correlationId: params.correlationId,
        });
        const officialResults = rawResults.filter((item) => item.isOfficialSource);
        if (officialResults.length > 0) {
          return {
            status: 'completed',
            reason: 'Official/primary sources retrieved.',
            results: officialResults,
            providerUsed: provider.id,
            remainingQuota: quota.remaining,
          };
        }
      } catch {
        // Safe failure: continue sequentially to next configured provider (1 attempt per provider).
      }
    }

    return {
      status: 'unavailable',
      reason: 'No verified official or primary source could be retrieved.',
      results: [],
      remainingQuota: quota.remaining,
    };
  }
}
