import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { HeroBanner } from './components/HeroBanner';
import { HomeCreatedTournaments } from './components/HomeCreatedTournaments';
import { TournamentManager } from './components/TournamentManager';
import { ScheduleAndBracket } from './components/ScheduleAndBracket';
import { ResultsAndLeaderboard } from './components/ResultsAndLeaderboard';
import { AICommentator } from './components/AICommentator';
import { Announcements } from './components/Announcements';
import { MatchEditModal } from './components/MatchEditModal';
import { TournamentData, Match, Registration, Announcement, SportId, Tournament, MatchStatus } from './types/sports';
import { initialTournamentData, isSystemPlaceholderTeam, getTeamEmblem } from './data/mockSportsData';
import { SCHOOL_LOGO_DATA_URI } from './assets/logoData';
import { CheckCircle2 } from 'lucide-react';
import {
  mergeTournamentStates,
  loadAndMergeAllLocalStorageData,
  saveToAllLocalStorageKeys,
  hasMatchResult,
} from './utils/stateMerger';

export default function App() {
  const [data, setData] = useState<TournamentData>(() =>
    loadAndMergeAllLocalStorageData(initialTournamentData)
  );
  const [activeTab, setActiveTab] = useState<string>('home');
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedSportFilter, setSelectedSportFilter] = useState<string>('all');
  const [selectedTournamentFilter, setSelectedTournamentFilter] = useState<string>(() => {
    const initial = loadAndMergeAllLocalStorageData(initialTournamentData);
    return initial.activeTournamentId || (initial.tournaments?.[0]?.id ?? 'all');
  });
  const [preselectedMatchForAI, setPreselectedMatchForAI] = useState<Match | null>(null);

  // Modal State
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [appToast, setAppToast] = useState<{ message: string; type?: 'success' | 'info' } | null>(null);
  const lastServerUpdatedAtRef = useRef<number>(0);

  useEffect(() => {
    if (appToast) {
      const timer = setTimeout(() => setAppToast(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [appToast]);

  // Save state snapshot to all localStorage backup keys whenever data changes
  useEffect(() => {
    saveToAllLocalStorageKeys(data);
  }, [data]);

  const applyServerSnapshot = useCallback((serverData: any, isInitial = false) => {
    if (!serverData || !Array.isArray(serverData.sports)) return;

    const incomingUpdatedAt = Number(serverData.updatedAt) || 0;
    if (!isInitial && incomingUpdatedAt > 0 && incomingUpdatedAt < lastServerUpdatedAtRef.current) {
      return;
    }
    if (incomingUpdatedAt > 0) {
      lastServerUpdatedAtRef.current = incomingUpdatedAt;
    }

    const existingRegs: Registration[] = Array.isArray(serverData.registrations)
      ? [...serverData.registrations]
      : [];
    const existingKeySet = new Set(
      existingRegs.map((r) => `${r.sportId}__${r.className.trim()}`)
    );
    const recoveredRegs: Registration[] = [];

    if (
      existingRegs.length === 0 &&
      (serverData.deletedIds?.registrations?.length || 0) === 0 &&
      !serverData.explicitlyCleared &&
      Array.isArray(serverData.matches)
    ) {
      serverData.matches.forEach((m: Match, idx: number) => {
        [m.teamA, m.teamB].forEach((tName, sideIdx) => {
          if (!tName || isSystemPlaceholderTeam(tName, existingRegs)) return;
          const clean = tName.trim();
          const key = `${m.sportId}__${clean}`;
          if (existingKeySet.has(key)) return;
          existingKeySet.add(key);

          const unitMatch = clean.match(/\(([^)]+)\)/);
          const unit = unitMatch ? unitMatch[1].trim() : clean;
          const athleteName = clean.replace(/\s*\([^)]+\)\s*$/, '').trim() || clean;
          const gradeMatch = unit.match(/\b(10|11|12)\b/);
          const grade = gradeMatch ? parseInt(gradeMatch[1], 10) : 10;

          recoveredRegs.push({
            id: `REG-SYNC-${idx}-${sideIdx}`,
            sportId: m.sportId,
            subCategory: m.subCategory?.split(' - ')[0] || 'Chính thức',
            className: clean,
            grade,
            captainName: athleteName,
            phone: '0900000000',
            teacherName: unit !== clean ? `Đơn vị: ${unit}` : `GVCN ${unit}`,
            members: [{ name: athleteName, shirtSize: 'M', jerseyNumber: 1 }],
            status: 'Approved',
            registeredAt: m.date || '2026-10-12',
            emblem: getTeamEmblem(clean, existingRegs),
            notes: 'Đồng bộ từ danh sách đội thi đấu của giải'
          });
        });
      });
    }

    const incomingSnapshot: Partial<TournamentData> = {
      ...serverData,
      registrations: [...existingRegs, ...recoveredRegs],
    };

    setData((prev) => {
      // Non-destructively merge: `prev` (existing local data) is the protected base!
      // All old registrations, tournaments, matches, and scores in `prev` are preserved;
      // only new items from `incomingSnapshot` (or newer explicit live edits) are added.
      const merged = mergeTournamentStates(prev, incomingSnapshot, {
        allowNewerUpdates: !isInitial,
        baseSports: initialTournamentData.sports,
      });

      // If on initial load (e.g. after a version update or server restart) our local storage
      // had preserved data (more registrations, matches, tournaments, or recorded match scores)
      // that the server did not have yet, push the merged state back to the server so nothing is lost.
      if (isInitial) {
        const serverRegCount = existingRegs.length;
        const serverMatchCount = Array.isArray(serverData.matches) ? serverData.matches.length : 0;
        const serverTourCount = Array.isArray(serverData.tournaments) ? serverData.tournaments.length : 0;
        const serverFinishedCount = (serverData.matches || []).filter((m: Match) => hasMatchResult(m)).length;
        const mergedFinishedCount = merged.matches.filter((m: Match) => hasMatchResult(m)).length;

        if (
          merged.registrations.length > serverRegCount ||
          merged.matches.length > serverMatchCount ||
          (merged.tournaments?.length || 0) > serverTourCount ||
          mergedFinishedCount > serverFinishedCount
        ) {
          fetch('/api/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(merged),
          }).catch(() => {});
        }
      }

      if (Array.isArray(merged.tournaments) && merged.tournaments.length > 0) {
        setSelectedTournamentFilter((prevFilter) => {
          const exists = merged.tournaments!.some((t: Tournament) => t.id === prevFilter);
          if (isInitial && !exists && prevFilter !== 'all') {
            const activeTour =
              merged.tournaments!.find((t: Tournament) => t.id === merged.activeTournamentId) ||
              merged.tournaments![0];
            if (activeTour) {
              setSelectedSportFilter(activeTour.sportId);
              return activeTour.id;
            }
          }
          return prevFilter;
        });
      }

      return merged;
    });
  }, []);

  // Real-time synchronization across all devices via SSE + Polling + Focus/Visibility
  useEffect(() => {
    let isMounted = true;

    const fetchLatestData = (isInitial = false) => {
      fetch('/api/data', { cache: 'no-store' })
        .then((res) => res.json())
        .then((serverData) => {
          if (!isMounted || !serverData) return;
          applyServerSnapshot(serverData, isInitial);
        })
        .catch((err) => console.warn('Sync poll fallback:', err));
    };

    // 1. Initial fetch
    fetchLatestData(true);

    // 2. Real-time Server-Sent Events (SSE) stream
    let eventSource: EventSource | null = null;
    try {
      eventSource = new EventSource('/api/events');
      eventSource.addEventListener('sync', (event: MessageEvent) => {
        if (!isMounted) return;
        try {
          const parsed = JSON.parse(event.data);
          applyServerSnapshot(parsed, false);
        } catch (e) {
          console.warn('SSE parse error:', e);
        }
      });
    } catch (e) {
      console.warn('EventSource initialization error:', e);
    }

    // 3. Periodic poll every 3s + immediate sync on tab focus/visibility
    const pollInterval = window.setInterval(() => {
      fetchLatestData(false);
    }, 3000);

    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        fetchLatestData(false);
      }
    };
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    return () => {
      isMounted = false;
      if (eventSource) {
        eventSource.close();
      }
      window.clearInterval(pollInterval);
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [applyServerSnapshot]);

  // Handlers
  const handleNewRegistration = async (newReg: Registration) => {
    const stampedReg: Registration = { ...newReg, updatedAt: Date.now() };
    setData((prev) => ({
      ...prev,
      registrations: [stampedReg, ...prev.registrations.filter((r) => r.id !== stampedReg.id)],
      updatedAt: Date.now(),
    }));
    try {
      await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stampedReg)
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpdateRegistration = async (updatedReg: Registration) => {
    const stampedReg: Registration = { ...updatedReg, updatedAt: Date.now() };
    setData((prev) => ({
      ...prev,
      registrations: prev.registrations.map((r) => (r.id === stampedReg.id ? stampedReg : r)),
      updatedAt: Date.now(),
    }));
    try {
      await fetch('/api/register/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stampedReg)
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleBulkRegistration = async (newRegs: Registration[], replaceSportId?: SportId) => {
    const now = Date.now();
    const stampedRegs = newRegs.map((r, i) => ({ ...r, updatedAt: now + i }));
    const targetSportId = replaceSportId || stampedRegs[0]?.sportId;

    setData((prev) => {
      if (targetSportId) {
        const replacedIds = prev.registrations
          .filter((r) => r.sportId === targetSportId)
          .map((r) => r.id);
        const newIdSet = new Set(stampedRegs.map((r) => r.id));
        const otherSportRegs = prev.registrations.filter((r) => r.sportId !== targetSportId);
        const nextDrawStates = { ...(prev.drawStates || {}) };
        if (nextDrawStates[targetSportId]) {
          delete nextDrawStates[targetSportId];
        }
        return {
          ...prev,
          registrations: [...stampedRegs, ...otherSportRegs],
          drawStates: nextDrawStates,
          deletedIds: {
            ...(prev.deletedIds || {}),
            registrations: Array.from(
              new Set([
                ...(prev.deletedIds?.registrations || []).filter((id) => !newIdSet.has(id)),
                ...replacedIds.filter((id) => !newIdSet.has(id)),
              ])
            ),
          },
          updatedAt: now,
        };
      }

      const existingIds = new Set(prev.registrations.map((r) => r.id));
      const onlyNew = stampedRegs.filter((r) => !existingIds.has(r.id));
      return {
        ...prev,
        registrations: [...onlyNew, ...prev.registrations],
        updatedAt: now,
      };
    });
    try {
      await fetch('/api/register/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registrations: stampedRegs, replaceSportId: targetSportId })
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteRegistration = async (id: string) => {
    setData((prev) => ({
      ...prev,
      registrations: prev.registrations.filter((r) => r.id !== id),
      deletedIds: {
        ...(prev.deletedIds || {}),
        registrations: Array.from(new Set([...(prev.deletedIds?.registrations || []), id])),
      },
      updatedAt: Date.now(),
    }));
    try {
      await fetch('/api/register/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleClearAllRegistrations = async () => {
    setData((prev) => ({
      ...prev,
      registrations: [],
      drawStates: {},
      deletedIds: {
        ...(prev.deletedIds || {}),
        registrations: Array.from(
          new Set([
            ...(prev.deletedIds?.registrations || []),
            ...prev.registrations.map((r) => r.id),
          ])
        ),
      },
      updatedAt: Date.now(),
    }));
    try {
      await fetch('/api/register/clear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateTournament = async (newMatches: Match[], newTournament?: Tournament) => {
    const now = Date.now();
    const stampedTour = newTournament ? { ...newTournament, updatedAt: now } : undefined;
    const stampedMatches = newMatches.map((m) => ({
      ...m,
      sportId: m.sportId || stampedTour?.sportId || m.sportId,
      tournamentId: m.tournamentId || stampedTour?.id,
      tournamentName: m.tournamentName || stampedTour?.name,
      updatedAt: now,
    }));

    setData((prev) => {
      const prevTournaments = prev.tournaments || [];
      const updatedTournaments = stampedTour
        ? [stampedTour, ...prevTournaments.filter((t) => t.id !== stampedTour.id)]
        : prevTournaments;

      // PRESERVE ALL OTHER TOURNAMENTS' MATCHES; replace only matches belonging to this stampedTour.id
      const newIds = new Set(stampedMatches.map((m) => m.id));
      const replacedMatchIds = stampedTour
        ? prev.matches
            .filter((m) => m.tournamentId === stampedTour.id && !newIds.has(m.id))
            .map((m) => m.id)
        : [];
      const remainingMatches = prev.matches.filter(
        (m) => !newIds.has(m.id) && (!stampedTour || m.tournamentId !== stampedTour.id)
      );
      return {
        ...prev,
        tournaments: updatedTournaments,
        matches: [...stampedMatches, ...remainingMatches],
        deletedIds: {
          ...(prev.deletedIds || {}),
          tournaments: stampedTour
            ? (prev.deletedIds?.tournaments || []).filter((id) => id !== stampedTour.id)
            : prev.deletedIds?.tournaments || [],
          matches: Array.from(
            new Set([
              ...(prev.deletedIds?.matches || []).filter((id) => !newIds.has(id)),
              ...replacedMatchIds,
            ])
          ),
        },
        activeTournamentId: stampedTour?.id || prev.activeTournamentId,
        updatedAt: now,
      };
    });

    if (stampedTour) {
      setSelectedTournamentFilter(stampedTour.id);
      setSelectedSportFilter(stampedTour.sportId);
    } else if (stampedMatches.length > 0) {
      setSelectedSportFilter(stampedMatches[0].sportId);
    }
    setActiveTab('schedule');

    try {
      await fetch('/api/tournament/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matches: stampedMatches, tournament: stampedTour })
      });
    } catch (e) {
      console.warn('Updated tournament locally:', e);
    }
  };

  const handleDeleteTournament = async (tournamentId: string) => {
    const deletedTour = (data.tournaments || []).find((t) => t.id === tournamentId);
    setData((prev) => {
      const targetTour = (prev.tournaments || []).find((t) => t.id === tournamentId);
      const remainingTournaments = (prev.tournaments || []).filter((t) => t.id !== tournamentId);
      const isLastForSport = Boolean(
        targetTour && !remainingTournaments.some((t) => t.sportId === targetTour.sportId)
      );

      const removedMatchIds = prev.matches
        .filter(
          (m) =>
            m.tournamentId === tournamentId ||
            (isLastForSport && !m.tournamentId && m.sportId === targetTour?.sportId)
        )
        .map((m) => m.id);

      const nextDrawStates = { ...(prev.drawStates || {}) };
      if (isLastForSport && targetTour && nextDrawStates[targetTour.sportId]) {
        delete nextDrawStates[targetTour.sportId];
      }

      return {
        ...prev,
        tournaments: remainingTournaments,
        matches: prev.matches.filter(
          (m) =>
            !(
              m.tournamentId === tournamentId ||
              (isLastForSport && !m.tournamentId && m.sportId === targetTour?.sportId)
            )
        ),
        drawStates: nextDrawStates,
        activeTournamentId:
          prev.activeTournamentId === tournamentId
            ? remainingTournaments[0]?.id || 'all'
            : prev.activeTournamentId,
        deletedIds: {
          ...(prev.deletedIds || {}),
          tournaments: Array.from(new Set([...(prev.deletedIds?.tournaments || []), tournamentId])),
          matches: Array.from(new Set([...(prev.deletedIds?.matches || []), ...removedMatchIds])),
        },
        updatedAt: Date.now(),
      };
    });

    if (selectedTournamentFilter === tournamentId) {
      setSelectedTournamentFilter('all');
    }

    setAppToast({
      message: deletedTour
        ? `Đã xóa giải đấu "${deletedTour.name}"`
        : 'Đã xóa giải đấu đã chọn',
      type: 'success',
    });

    try {
      await fetch('/api/tournament/delete-tournament', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tournamentId })
      });
    } catch (e) {
      console.warn('Deleted tournament locally:', e);
    }
  };


  const handleApplyNewMatches = (newMatches: Match[], newTournament?: Tournament) => {
    handleCreateTournament(newMatches, newTournament);
  };

  const handleMatchUpdate = async (updatedMatchData: Partial<Match>) => {
    if (!editingMatch) return;
    const matchId = editingMatch.id;
    const now = Date.now();
    const fullMatch: Match = {
      ...editingMatch,
      ...updatedMatchData,
      id: matchId,
      status: (updatedMatchData.status || editingMatch.status || 'Upcoming') as MatchStatus,
      updatedAt: now,
    };
    
    setData((prev) => {
      const exists = prev.matches.some((m) => m.id === matchId);
      const updatedMatches = exists
        ? prev.matches.map((m) => (m.id === matchId ? fullMatch : m))
        : [...prev.matches, fullMatch];

      // Automatically recalculate medal tallies if this match is Finished and is Chung kết
      let updatedMedals = [...(prev.medalTallies || [])];
      if (
        fullMatch.status === 'Finished' &&
        fullMatch.stage === 'Chung kết' &&
        fullMatch.scoreA !== undefined &&
        fullMatch.scoreB !== undefined &&
        fullMatch.scoreA !== fullMatch.scoreB
      ) {
        const winner = fullMatch.scoreA > fullMatch.scoreB ? fullMatch.teamA : fullMatch.teamB;
        const runnerUp = fullMatch.scoreA > fullMatch.scoreB ? fullMatch.teamB : fullMatch.teamA;

        const cleanWinner = winner.match(/1[012][A-Z][0-9]+/)?.[0] || winner;
        const cleanRunnerUp = runnerUp.match(/1[012][A-Z][0-9]+/)?.[0] || runnerUp;

        const wIdx = updatedMedals.findIndex((m) => m.className === cleanWinner);
        if (wIdx !== -1) {
          updatedMedals[wIdx] = {
            ...updatedMedals[wIdx],
            gold: updatedMedals[wIdx].gold + 1,
            totalPoints: updatedMedals[wIdx].totalPoints + 3,
          };
        } else {
          const grade = parseInt(cleanWinner.substring(0, 2)) || 10;
          updatedMedals.push({ className: cleanWinner, grade, gold: 1, silver: 0, bronze: 0, totalPoints: 3 });
        }

        const rIdx = updatedMedals.findIndex((m) => m.className === cleanRunnerUp);
        if (rIdx !== -1) {
          updatedMedals[rIdx] = {
            ...updatedMedals[rIdx],
            silver: updatedMedals[rIdx].silver + 1,
            totalPoints: updatedMedals[rIdx].totalPoints + 2,
          };
        } else {
          const grade = parseInt(cleanRunnerUp.substring(0, 2)) || 10;
          updatedMedals.push({ className: cleanRunnerUp, grade, gold: 0, silver: 1, bronze: 0, totalPoints: 2 });
        }

        updatedMedals.sort((a, b) => b.gold - a.gold || b.silver - a.silver || b.totalPoints - a.totalPoints);
      }

      const nextData: TournamentData = {
        ...prev,
        matches: updatedMatches,
        medalTallies: updatedMedals,
        updatedAt: now,
      };

      saveToAllLocalStorageKeys(nextData);
      return nextData;
    });

    setEditingMatch(null);
    setAppToast({
      message: `Đã lưu kết quả: ${fullMatch.teamA} (${fullMatch.scoreA ?? 0}) - (${fullMatch.scoreB ?? 0}) ${fullMatch.teamB}`,
      type: 'success',
    });

    try {
      const res = await fetch('/api/match/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fullMatch)
      });
      if (!res.ok) {
        fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            matches: [fullMatch]
          })
        }).catch(() => {});
      }
    } catch (e) {
      console.warn('Match updated locally, server offline:', e);
    }
  };

  const handleAddMatch = async () => {
    const newMatch: Partial<Match> = {
      sportId: 'football',
      subCategory: 'Bóng đá Nam Khối 11',
      stage: 'Bán kết',
      teamA: '11B1',
      teamB: '11B2',
      date: '2026-10-08',
      time: '15:00',
      venue: 'Sân bóng đá cỏ nhân tạo THPT Phú Lâm'
    };

    try {
      const res = await fetch('/api/match/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newMatch)
      });
      const resData = await res.json();
      if (resData.success) {
        setData((prev) => ({
          ...prev,
          matches: [...prev.matches, resData.match]
        }));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddAnnouncement = (ann: Announcement) => {
    setData((prev) => ({
      ...prev,
      announcements: [ann, ...prev.announcements]
    }));
  };

  const handleGenerateAIForMatch = (match: Match) => {
    setPreselectedMatchForAI(match);
    setActiveTab('ai');
  };

  // Find live match for hero ticker
  const liveMatch = data.matches.find((m) => m.status === 'Live');

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col font-sans font-bold selection:bg-amber-400 selection:text-slate-950">
      
      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isAdmin={isAdmin}
        setIsAdmin={setIsAdmin}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        selectedSportFilter={selectedSportFilter}
        setSelectedSportFilter={setSelectedSportFilter}
      />

      {/* Main Content Areas */}
      <main className="flex-1">
        {activeTab === 'home' && (
          <>
            <HeroBanner
              liveMatch={liveMatch}
              registrations={data.registrations}
              matches={data.matches}
              sports={data.sports}
              onRegisterClick={() => setActiveTab('tournament')}
              onScheduleClick={() => setActiveTab('schedule')}
            />
            <HomeCreatedTournaments
              tournaments={data.tournaments || []}
              sports={data.sports}
              matches={data.matches}
              registrations={data.registrations}
              searchTerm={searchTerm}
              isAdmin={isAdmin}
              onCreateTournamentClick={() => setActiveTab('tournament')}
              onDeleteTournament={handleDeleteTournament}
              onOpenMatchEdit={(match) => setEditingMatch(match)}
              onGenerateAICommentary={handleGenerateAIForMatch}
            />
          </>
        )}

        {(activeTab === 'tournament' || activeTab === 'register') && (
          <TournamentManager
            sports={data.sports}
            registrations={data.registrations}
            tournaments={data.tournaments || []}
            activeTournamentId={selectedTournamentFilter}
            drawStates={data.drawStates}
            onSelectTournament={(tourId) => {
              setSelectedTournamentFilter(tourId);
              const tour = data.tournaments?.find((t) => t.id === tourId);
              if (tour) setSelectedSportFilter(tour.sportId);
              setActiveTab('schedule');
            }}
            onDeleteTournament={handleDeleteTournament}
            onNewRegistration={handleNewRegistration}
            onUpdateRegistration={handleUpdateRegistration}
            onBulkRegistration={handleBulkRegistration}
            onDeleteRegistration={handleDeleteRegistration}
            onClearAllRegistrations={handleClearAllRegistrations}
            onCreateTournament={handleCreateTournament}
            preselectedSportId={selectedSportFilter !== 'all' ? (selectedSportFilter as SportId) : 'caro'}
            onNavigateToSchedule={() => setActiveTab('schedule')}
          />
        )}

        {activeTab === 'schedule' && (
          <ScheduleAndBracket
            matches={data.matches}
            sports={data.sports}
            registrations={data.registrations}
            tournaments={data.tournaments || []}
            drawStates={data.drawStates}
            selectedTournamentFilter={selectedTournamentFilter}
            setSelectedTournamentFilter={setSelectedTournamentFilter}
            isAdmin={isAdmin}
            onOpenMatchEdit={(match) => setEditingMatch(match)}
            onOpenAddMatch={handleAddMatch}
            onApplyNewMatches={handleApplyNewMatches}
            selectedSportFilter={selectedSportFilter}
            setSelectedSportFilter={setSelectedSportFilter}
            onDeleteTournament={handleDeleteTournament}
            onNavigateToCreateTournament={() => setActiveTab('tournament')}
          />
        )}


        {activeTab === 'results' && (
          <ResultsAndLeaderboard
            medalTallies={data.medalTallies}
            matches={data.matches}
            sports={data.sports}
            registrations={data.registrations}
            tournaments={data.tournaments || []}
            selectedTournamentFilter={selectedTournamentFilter}
            setSelectedTournamentFilter={setSelectedTournamentFilter}
            selectedSportFilter={selectedSportFilter}
            setSelectedSportFilter={setSelectedSportFilter}
            onGenerateAICommentary={handleGenerateAIForMatch}
            isAdmin={isAdmin}
            onOpenMatchEdit={(match) => setEditingMatch(match)}
            onApplyNewMatches={handleApplyNewMatches}
            onDeleteTournament={handleDeleteTournament}
          />
        )}

        {activeTab === 'ai' && (
          <AICommentator
            matches={data.matches}
            sports={data.sports}
            preselectedMatch={preselectedMatchForAI}
          />
        )}

        {activeTab === 'news' && (
          <Announcements
            announcements={data.announcements}
            isAdmin={isAdmin}
            onAddAnnouncement={handleAddAnnouncement}
          />
        )}
      </main>

      {/* Edit Match Score Modal */}
      {editingMatch && (
        <MatchEditModal
          match={editingMatch}
          onClose={() => setEditingMatch(null)}
          onSave={handleMatchUpdate}
        />
      )}

      {/* Royal Blue Floating Footer */}
      <footer className="mt-auto bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white border-t-4 border-amber-400/90 shadow-2xl py-8 text-xs">
        <div className="max-w-full px-4 sm:px-6 lg:px-8 mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-amber-400 bg-white p-0.5 shrink-0 flex items-center justify-center shadow">
              <img 
                src={SCHOOL_LOGO_DATA_URI} 
                alt="Logo Trường THPT Phú Lâm" 
                className="w-full h-full object-contain rounded-full"
              />
            </div>
            <span className="font-bold text-white text-sm">Trường THPT Phú Lâm · Hội Thao Thể Thao Học Đường</span>
          </div>

          <div className="flex items-center gap-4 text-slate-300">
            <span>© 2026 - Ban Tổ Chức Hội Thao & Đoàn Trường THPT Phú Lâm</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-400 font-semibold">Tự hào sức trẻ Phú Lâm</span>
          </div>
        </div>
      </footer>

      {/* Floating Toast Notification */}
      {appToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-700 text-white px-4 py-3 rounded-2xl shadow-2xl border-2 border-emerald-300 flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-3 max-w-md">
          <CheckCircle2 className="w-5 h-5 text-emerald-200 shrink-0" />
          <span className="text-xs font-black font-sans">{appToast.message}</span>
        </div>
      )}

    </div>
  );
}
