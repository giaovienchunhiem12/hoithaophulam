import {
  TournamentData,
  Registration,
  Match,
  Tournament,
  Announcement,
  MedalTally,
  DrawStateRecord,
  DeletedIdsRecord,
  SportCategory,
} from '../types/sports.js';

export const PERMANENT_STORAGE_KEY = 'phulam_permanent_tournament_store_v1';
export const REALTIME_STORAGE_KEY = 'phulam_realtime_tournament_data_v2';
export const LEGACY_STORAGE_KEYS = [
  'phulam_permanent_tournament_store_v1',
  'phulam_realtime_tournament_data_v2',
  'phulam_realtime_tournament_data_v1',
  'phulam_realtime_tournament_data',
  'phulam_tournament_data',
  'tournamentData',
];

export function hasMatchResult(m?: Match | null): boolean {
  if (!m) return false;
  return (
    m.status === 'Finished' ||
    m.status === 'Live' ||
    (m.scoreA !== undefined && m.scoreA !== null) ||
    (m.scoreB !== undefined && m.scoreB !== null) ||
    Boolean(m.setsDetail && m.setsDetail.trim()) ||
    Boolean(m.mvpPlayer && m.mvpPlayer.trim()) ||
    Boolean(m.commentary && m.commentary.trim())
  );
}

function getRegistrationCompositeKey(r: Registration): string {
  return `${r.sportId}__${(r.className || '').trim().toLowerCase()}__${(r.subCategory || '').trim().toLowerCase()}`;
}

export function mergeDeletedIds(
  a?: DeletedIdsRecord,
  b?: DeletedIdsRecord
): DeletedIdsRecord {
  const regSet = new Set<string>([...(a?.registrations || []), ...(b?.registrations || [])]);
  const matchSet = new Set<string>([...(a?.matches || []), ...(b?.matches || [])]);
  const tourSet = new Set<string>([...(a?.tournaments || []), ...(b?.tournaments || [])]);
  return {
    registrations: Array.from(regSet),
    matches: Array.from(matchSet),
    tournaments: Array.from(tourSet),
  };
}

/**
 * Non-destructive merger between Old Data (`oldState`) and New Data (`newState`).
 * - Preserves 100% of existing items in `oldState` (registrations, matches, scores, tournaments, announcements, medalTallies, drawStates).
 * - Adds any new items from `newState` that do not exist in `oldState` yet.
 * - When `allowNewerUpdates` is true (e.g., live sync from an explicit user edit), updates an existing item ONLY if `newState`'s item has a strictly newer `updatedAt` or newly recorded match result, and NEVER overwrites a recorded match result with an unplayed/empty match.
 */
export function mergeTournamentStates(
  oldState: Partial<TournamentData> | null | undefined,
  newState: Partial<TournamentData> | null | undefined,
  options: { allowNewerUpdates?: boolean; baseSports?: SportCategory[] } = {}
): TournamentData {
  const { allowNewerUpdates = false, baseSports = [] } = options;

  const deletedIds = mergeDeletedIds(oldState?.deletedIds, newState?.deletedIds);
  const deletedRegSet = new Set(deletedIds.registrations || []);
  const deletedMatchSet = new Set(deletedIds.matches || []);
  const deletedTourSet = new Set(deletedIds.tournaments || []);

  // 1. Merge Sports (keep all sports, merge subCategories additively)
  const sportsSource =
    baseSports.length > 0
      ? baseSports
      : Array.isArray(newState?.sports) && newState!.sports.length > 0
      ? newState!.sports
      : Array.isArray(oldState?.sports)
      ? oldState!.sports
      : [];

  const oldSportsMap = new Map<string, SportCategory>();
  (oldState?.sports || []).forEach((s) => oldSportsMap.set(s.id, s));

  const mergedSports: SportCategory[] = sportsSource.map((sp) => {
    const oldSp = oldSportsMap.get(sp.id);
    if (!oldSp) return sp;
    const subSet = new Set<string>([...(oldSp.subCategories || []), ...(sp.subCategories || [])]);
    return {
      ...oldSp,
      ...sp,
      subCategories: Array.from(subSet),
    };
  });

  // 2. Merge Registrations (Preserve all old registrations; only append new ones or apply explicit newer edits)
  const mergedRegs: Registration[] = [];
  const regIdIndexMap = new Map<string, number>();
  const regCompositeIndexMap = new Map<string, number>();

  (oldState?.registrations || []).forEach((r) => {
    if (!r || !r.id || deletedRegSet.has(r.id)) return;
    const idx = mergedRegs.length;
    mergedRegs.push(r);
    regIdIndexMap.set(r.id, idx);
    regCompositeIndexMap.set(getRegistrationCompositeKey(r), idx);
  });

  (newState?.registrations || []).forEach((r) => {
    if (!r || !r.id || deletedRegSet.has(r.id)) return;
    const compKey = getRegistrationCompositeKey(r);
    const existingIdxById = regIdIndexMap.get(r.id);
    const existingIdxByComp = regCompositeIndexMap.get(compKey);
    const existingIdx = existingIdxById !== undefined ? existingIdxById : existingIdxByComp;

    if (existingIdx !== undefined) {
      if (allowNewerUpdates) {
        const oldReg = mergedRegs[existingIdx];
        const oldTime = oldReg.updatedAt || 0;
        const newTime = r.updatedAt || 0;
        if (newTime > oldTime) {
          mergedRegs[existingIdx] = { ...oldReg, ...r };
        }
      }
      // Otherwise keep old registration untouched!
    } else {
      const idx = mergedRegs.length;
      mergedRegs.push(r);
      regIdIndexMap.set(r.id, idx);
      regCompositeIndexMap.set(compKey, idx);
    }
  });

  // 3. Merge Tournaments (Preserve all old tournaments; append any new tournaments)
  const mergedTournaments: Tournament[] = [];
  const tourIdIndexMap = new Map<string, number>();

  (oldState?.tournaments || []).forEach((t) => {
    if (!t || !t.id || deletedTourSet.has(t.id)) return;
    const idx = mergedTournaments.length;
    mergedTournaments.push(t);
    tourIdIndexMap.set(t.id, idx);
  });

  (newState?.tournaments || []).forEach((t) => {
    if (!t || !t.id || deletedTourSet.has(t.id)) return;
    const existingIdx = tourIdIndexMap.get(t.id);
    if (existingIdx !== undefined) {
      if (allowNewerUpdates) {
        const oldTour = mergedTournaments[existingIdx];
        const oldTime = oldTour.updatedAt || 0;
        const newTime = t.updatedAt || 0;
        if (newTime > oldTime) {
          mergedTournaments[existingIdx] = { ...oldTour, ...t };
        }
      }
    } else {
      const idx = mergedTournaments.length;
      mergedTournaments.push(t);
      tourIdIndexMap.set(t.id, idx);
    }
  });

  // 4. Merge Matches (Preserve all old matches & scores; never overwrite a recorded result with unplayed seed data)
  const mergedMatches: Match[] = [];
  const matchIdIndexMap = new Map<string, number>();

  (oldState?.matches || []).forEach((m) => {
    if (!m || !m.id || deletedMatchSet.has(m.id)) return;
    const idx = mergedMatches.length;
    mergedMatches.push(m);
    matchIdIndexMap.set(m.id, idx);
  });

  (newState?.matches || []).forEach((m) => {
    if (!m || !m.id || deletedMatchSet.has(m.id)) return;
    const existingIdx = matchIdIndexMap.get(m.id);
    if (existingIdx !== undefined) {
      const oldMatch = mergedMatches[existingIdx];
      const oldHasResult = hasMatchResult(oldMatch);
      const newHasResult = hasMatchResult(m);
      const oldTime = oldMatch.updatedAt || 0;
      const newTime = m.updatedAt || 0;

      if (allowNewerUpdates) {
        if (newTime > oldTime) {
          mergedMatches[existingIdx] = { ...oldMatch, ...m };
        } else if (!oldHasResult && newHasResult) {
          mergedMatches[existingIdx] = { ...oldMatch, ...m };
        }
      } else {
        // Even in additive version merge, if oldMatch had no result and newMatch has a result, we can enrich it,
        // otherwise keep oldMatch 100% untouched!
        if (!oldHasResult && newHasResult) {
          mergedMatches[existingIdx] = { ...m, ...oldMatch, scoreA: m.scoreA, scoreB: m.scoreB, status: m.status };
        }
      }
    } else {
      const idx = mergedMatches.length;
      mergedMatches.push(m);
      matchIdIndexMap.set(m.id, idx);
    }
  });

  // 5. Merge Draw States (Preserve old draw states; add new ones or newer spins)
  const mergedDrawStates: Record<string, DrawStateRecord> = {
    ...(newState?.drawStates || {}),
    ...(oldState?.drawStates || {}),
  };
  if (oldState?.drawStates && newState?.drawStates) {
    Object.keys(newState.drawStates).forEach((key) => {
      const oldDraw = oldState.drawStates![key];
      const newDraw = newState.drawStates![key];
      if (!oldDraw) {
        mergedDrawStates[key] = newDraw;
      } else if (allowNewerUpdates) {
        const oldAssignedCount = (oldDraw.bracketSlots || []).filter((s) => Boolean(s.assignedTeam)).length;
        const newAssignedCount = (newDraw.bracketSlots || []).filter((s) => Boolean(s.assignedTeam)).length;
        if (
          (newDraw.updatedAt || 0) > (oldDraw.updatedAt || 0) &&
          newAssignedCount >= oldAssignedCount
        ) {
          mergedDrawStates[key] = newDraw;
        } else {
          mergedDrawStates[key] = oldDraw;
        }
      } else {
        mergedDrawStates[key] = oldDraw;
      }
    });
  }

  // 6. Merge Announcements (Preserve old announcements; append new ones)
  const mergedAnnouncements: Announcement[] = [];
  const annIds = new Set<string>();
  (oldState?.announcements || []).forEach((a) => {
    if (a && a.id && !annIds.has(a.id)) {
      annIds.add(a.id);
      mergedAnnouncements.push(a);
    }
  });
  (newState?.announcements || []).forEach((a) => {
    if (a && a.id && !annIds.has(a.id)) {
      annIds.add(a.id);
      mergedAnnouncements.push(a);
    }
  });

  // 7. Merge Medal Tallies (Preserve old medal tallies; add new classes)
  const medalMap = new Map<string, MedalTally>();
  (oldState?.medalTallies || []).forEach((mt) => {
    if (mt && mt.className) {
      medalMap.set(mt.className, { ...mt });
    }
  });
  (newState?.medalTallies || []).forEach((mt) => {
    if (!mt || !mt.className) return;
    const existing = medalMap.get(mt.className);
    if (!existing) {
      medalMap.set(mt.className, { ...mt });
    } else if (allowNewerUpdates && mt.totalPoints > existing.totalPoints) {
      medalMap.set(mt.className, {
        ...existing,
        gold: Math.max(existing.gold, mt.gold),
        silver: Math.max(existing.silver, mt.silver),
        bronze: Math.max(existing.bronze, mt.bronze),
        totalPoints: Math.max(existing.totalPoints, mt.totalPoints),
      });
    }
  });
  const mergedMedalTallies = Array.from(medalMap.values()).sort(
    (a, b) => b.gold - a.gold || b.silver - a.silver || b.totalPoints - a.totalPoints
  );

  // 8. Active Tournament ID (Keep old active tournament if valid, otherwise fallback to new)
  const oldActiveId = oldState?.activeTournamentId;
  const activeTournamentId =
    oldActiveId && (oldActiveId === 'all' || mergedTournaments.some((t) => t.id === oldActiveId))
      ? oldActiveId
      : newState?.activeTournamentId || mergedTournaments[0]?.id || 'all';

  return {
    sports: mergedSports,
    registrations: mergedRegs,
    matches: mergedMatches,
    medalTallies: mergedMedalTallies,
    announcements: mergedAnnouncements,
    tournaments: mergedTournaments,
    activeTournamentId,
    drawStates: mergedDrawStates,
    deletedIds,
    updatedAt: Math.max(oldState?.updatedAt || 0, newState?.updatedAt || 0, Date.now()),
  };
}

/**
 * Scans all current and legacy localStorage keys in the browser so that updating
 * to a new version NEVER loses data stored in any previous version.
 */
export function loadAndMergeAllLocalStorageData(initialSeedData: TournamentData): TournamentData {
  if (typeof window === 'undefined' || !window.localStorage) {
    return initialSeedData;
  }

  let accumulatedOldData: Partial<TournamentData> | null = null;

  try {
    // Collect all candidate keys (explicit legacy keys + any key starting with 'phulam_')
    const candidateKeys = new Set<string>(LEGACY_STORAGE_KEYS);
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('phulam_')) {
        candidateKeys.add(k);
      }
    }

    candidateKeys.forEach((key) => {
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (
          parsed &&
          typeof parsed === 'object' &&
          (Array.isArray(parsed.registrations) ||
            Array.isArray(parsed.matches) ||
            Array.isArray(parsed.tournaments))
        ) {
          if (!accumulatedOldData) {
            accumulatedOldData = parsed;
          } else {
            accumulatedOldData = mergeTournamentStates(accumulatedOldData, parsed, {
              allowNewerUpdates: true,
              baseSports: initialSeedData.sports,
            });
          }
        }
      } catch {
        // Ignore malformed legacy entry
      }
    });
  } catch {
    // Ignore storage access errors
  }

  if (!accumulatedOldData) {
    return initialSeedData;
  }

  // Merge accumulated old user data (protected base) with initialSeedData (new version additions)
  const merged = mergeTournamentStates(accumulatedOldData, initialSeedData, {
    allowNewerUpdates: false,
    baseSports: initialSeedData.sports,
  });

  saveToAllLocalStorageKeys(merged);
  return merged;
}

export function saveToAllLocalStorageKeys(data: TournamentData): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const serialized = JSON.stringify(data);
    window.localStorage.setItem(PERMANENT_STORAGE_KEY, serialized);
    window.localStorage.setItem(REALTIME_STORAGE_KEY, serialized);
  } catch {
    // Ignore quota errors
  }
}
