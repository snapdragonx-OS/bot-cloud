import { describe, expect, it, vi } from 'vitest';
import {
  AiSearchService,
  InMemoryAtomicSearchQuotaStore,
  MAX_GROUP_SEARCH_PER_UTC_DAY,
  shouldTriggerSearch,
  type SearchProvider,
} from './ai-search.js';

describe('AiSearchService', () => {
  it('skips casual greetings and opinion prompts without consuming quota', async () => {
    expect(shouldTriggerSearch('halo').allowed).toBe(false);
    expect(shouldTriggerSearch('menurutmu mana yang lebih bagus?').allowed).toBe(false);
    expect(shouldTriggerSearch('jadwal resmi rilis nodejs 26').allowed).toBe(true);

    const quotaStore = new InMemoryAtomicSearchQuotaStore();
    const provider: SearchProvider = {
      id: 'mock-search',
      search: vi.fn(async () => []),
    };
    const service = new AiSearchService([provider], quotaStore);

    const skipped = await service.executeSearch({
      groupId: 'group-1',
      query: 'menurutmu apakah ini bagus?',
      correlationId: 'corr-1',
    });

    expect(skipped.status).toBe('skipped');
    expect(provider.search).not.toHaveBeenCalled();

    const quotaAfter = await quotaStore.tryConsume('group-1');
    expect(quotaAfter.remaining).toBe(MAX_GROUP_SEARCH_PER_UTC_DAY - 1);
  });

  it('executes providers sequentially with max 1 attempt each and counts fallback as 1 operation', async () => {
    const quotaStore = new InMemoryAtomicSearchQuotaStore();
    const p1: SearchProvider = {
      id: 'primary',
      search: vi.fn(async () => {
        throw new Error('provider 1 down');
      }),
    };
    const p2: SearchProvider = {
      id: 'secondary',
      search: vi.fn(async () => [
        {
          title: 'Unofficial Blog',
          url: 'https://blog.example.com',
          snippet: 'unofficial',
          isOfficialSource: false,
        },
        {
          title: 'Official Docs',
          url: 'https://nodejs.org/en/about/releases',
          snippet: 'Node.js 26 release schedule',
          isOfficialSource: true,
        },
      ]),
    };

    const service = new AiSearchService([p1, p2], quotaStore);
    const result = await service.executeSearch({
      groupId: 'group-1',
      query: 'nodejs 26 release schedule',
      correlationId: 'corr-2',
    });

    expect(result.status).toBe('completed');
    expect(result.providerUsed).toBe('secondary');
    expect(result.results).toHaveLength(1);
    expect(result.results[0]?.isOfficialSource).toBe(true);
    expect(result.remainingQuota).toBe(MAX_GROUP_SEARCH_PER_UTC_DAY - 1);
    expect(p1.search).toHaveBeenCalledTimes(1);
    expect(p2.search).toHaveBeenCalledTimes(1);
  });

  it('enforces 10 operations per group per UTC day and resets on next UTC day', async () => {
    const quotaStore = new InMemoryAtomicSearchQuotaStore();
    const provider: SearchProvider = {
      id: 'mock',
      search: vi.fn(async () => [
        { title: 'Official', url: 'https://official.example', snippet: 'ok', isOfficialSource: true },
      ]),
    };
    const service = new AiSearchService([provider], quotaStore);
    const day1 = new Date('2027-01-02T10:00:00.000Z');
    const day2 = new Date('2027-01-03T00:00:01.000Z');

    for (let i = 0; i < MAX_GROUP_SEARCH_PER_UTC_DAY; i += 1) {
      const res = await service.executeSearch({
        groupId: 'group-a',
        query: `official status check ${i}`,
        correlationId: `corr-${i}`,
        now: day1,
      });
      expect(res.status).toBe('completed');
    }

    const exhausted = await service.executeSearch({
      groupId: 'group-a',
      query: 'official status check 11',
      correlationId: 'corr-11',
      now: day1,
    });
    expect(exhausted.status).toBe('quota_exhausted');

    // Different group still has quota
    const otherGroup = await service.executeSearch({
      groupId: 'group-b',
      query: 'official status check',
      correlationId: 'corr-b',
      now: day1,
    });
    expect(otherGroup.status).toBe('completed');

    // Next UTC day resets quota
    const nextDay = await service.executeSearch({
      groupId: 'group-a',
      query: 'official status check next day',
      correlationId: 'corr-next',
      now: day2,
    });
    expect(nextDay.status).toBe('completed');
  });
});
