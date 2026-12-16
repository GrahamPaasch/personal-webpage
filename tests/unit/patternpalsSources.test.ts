import { describe, expect, test } from 'vitest';

import { PATTERN_LIBRARY, getPatternById } from '@/lib/patternpals/patterns';
import { getExternalLinks, getProvenance, passistSiteswapUrl } from '@/lib/patternpals/sources';
import { getPatternObjectCount, getPatternSources } from '@/lib/patternpals/atlas';
import { analyzeSiteswap, validateSyncPair } from '@/lib/patternpals/siteswap';

describe('external sources', () => {
  test('passist deep links follow /siteswap/<ss>?jugglers=N', () => {
    expect(passistSiteswapUrl('77862')).toBe('https://passist.org/siteswap/77862?jugglers=2');
    expect(passistSiteswapUrl('9 96', 2)).toBe('https://passist.org/siteswap/996?jugglers=2');
  });

  test('patterns with a siteswap link out to Passist and Kästner with attribution', () => {
    const links = getExternalLinks(getPatternById('why_not')!);
    expect(links.map((l) => l.provider)).toEqual(expect.arrayContaining(['passist', 'kaestner-list', 'modern-passing']));
    expect(links.find((l) => l.provider === 'passist')?.href).toBe('https://passist.org/siteswap/77862?jugglers=2');
    for (const link of links) {
      expect(link.attribution.length).toBeGreaterThan(5);
      expect(link.href.startsWith('https://')).toBe(true);
    }
    expect(getExternalLinks(getPatternById('feast_4')!)).toEqual([]);
  });

  test('every pattern has provenance for its counts', () => {
    let withJugglers = 0;
    for (const pattern of PATTERN_LIBRARY) {
      const lines = getProvenance(pattern);
      expect(lines.length).toBeGreaterThan(0);
      if (lines.some((l) => l.field === 'Jugglers')) withJugglers += 1;
    }
    expect(withJugglers / PATTERN_LIBRARY.length).toBeGreaterThan(0.97);
    const seed = getProvenance(getPatternById('7_clubs_4_vs_3_4_counts')!);
    expect(seed.find((l) => l.field === 'Local siteswaps')?.value).toBe('53p53 | 33p33');
  });
});

describe('Project Funky Orbit and personal sources', () => {
  const funky = PATTERN_LIBRARY.filter((p) => p.tags.includes('source:funkyorbit'));

  test('every Funky Orbit entry is a valid two-person pattern linking back to Funky Orbit', () => {
    expect(funky.length).toBeGreaterThan(800);
    for (const pattern of funky) {
      const derived = pattern.derived!;
      expect(pattern.numJugglers, pattern.id).toBe(2);
      if (derived.siteswap) {
        const analysis = analyzeSiteswap(derived.siteswap);
        expect(analysis, pattern.id).not.toBeNull();
        expect(analysis!.clubs, pattern.id).toBe(derived.numClubs);
      } else {
        const pair = validateSyncPair(derived.syncPair![0], derived.syncPair![1]);
        expect(pair, pattern.id).not.toBeNull();
        expect(pair!.clubs, pattern.id).toBe(derived.numClubs);
      }
      const link = getExternalLinks(pattern).find((l) => l.provider === 'funky-orbit');
      expect(link?.href.startsWith('https://funkyorbit.nl/patterns/?q='), pattern.id).toBe(true);
    }
  });

  test('catalog entries that already were Funky Orbit patterns get the link, not a duplicate', () => {
    expect(getPatternById('why_not_7_clubs')?.derived?.funkyOrbit?.name).toBe('7 club why not');
    expect(getPatternById('fo_9968926')).toBeUndefined();
    expect(getPatternById('fo_9557772')?.name).toBe('Hidden dragon');
  });

  test("Drew Young's 8-club pass pass self pass self links to its page", () => {
    const jims = getPatternById('8_club_pass_pass_self_pass_self_jim_s')!;
    expect(getPatternObjectCount(jims)).toBe(8);
    expect(getExternalLinks(jims).find((l) => l.provider === 'source-page')?.href).toBe('/juggling/jims-8-club');
    expect(getPatternSources(jims).sources.map((b) => b.title)).toEqual(['Drew Young (2025)']);
  });

  test("the 7-club Jim's bookends links to its page and validates as a 7-club sync pair", () => {
    const jims7 = getPatternById('7_club_jim_s_bookends')!;
    expect(getPatternObjectCount(jims7)).toBe(7);
    expect(getExternalLinks(jims7).find((l) => l.provider === 'source-page')?.href).toBe('/juggling/jims-7-club');
    expect(getPatternSources(jims7).sources.map((b) => b.title)).toEqual(['Graham Paasch (2026)']);
    expect(validateSyncPair(...jims7.derived!.syncPair!)?.clubs).toBe(7);
  });
});
