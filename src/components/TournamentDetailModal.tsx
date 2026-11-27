import React, { useState, useMemo, useEffect } from 'react';
import {
  Trophy, Calendar, Award, BarChart3, Printer, Trash2,
  MapPin, Clock, Search, Edit3, CheckCircle2, Crown,
  Sparkles, GitBranch, Users, X, Flame
} from 'lucide-react';
import { Tournament, SportCategory, Match, Registration } from '../types/sports';
import { isSystemPlaceholderTeam } from '../data/mockSportsData';
import { getSportIcon } from '../utils/sportIcons';
import { TournamentBracketTree } from './TournamentBracketTree';
import { PrintBracketModal } from './PrintBracketModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

export type TournamentDetailTab = 'schedule' | 'bracket' | 'results' | 'standings';

interface TournamentDetailModalProps {
  tournament: Tournament;
  allTournaments: Tournament[];
  sport?: SportCategory;
  sports: SportCategory[];
  matches: Match[];
  registrations: Registration[];
  isAdmin: boolean;
  initialTab?: TournamentDetailTab;
  onClose: () => void;
  onOpenMatchEdit: (match: Match) => void;
  onDeleteTournament?: (tournamentId: string) => void;
  onGenerateAICommentary?: (match: Match) => void;
}

interface TeamStandingRow {
  teamName: string;
  groupName: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  pointsFor: number;
  pointsAgainst: number;
  diff: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
  bestStageRank: number;
  bestStageLabel: string;
}

function getStageRank(stage?: string): { rank: number; label: string } {
  const s = (stage || '').toLowerCase();
  if (s.includes('chung kết') || s.includes('final') && !s.includes('semi') && !s.includes('bán') && !s.includes('tứ')) {
    return { rank: 6, label: 'Chung kết' };
  }
  if (s.includes('hạng 3') || s.includes('tranh ba')) {
    return { rank: 5, label: 'Tranh hạng 3' };
  }
  if (s.includes('bán kết') || s.includes('semi')) {
    return { rank: 4, label: 'Bán kết' };
  }
  if (s.includes('tứ kết') || s.includes('quarter')) {
    return { rank: 3, label: 'Tứ kết' };
  }
  if (s.includes('1/8') || s.includes('vòng 1/8')) {
    return { rank: 2, label: 'Vòng 1/8' };
  }
  if (s.includes('1/16')) {
    return { rank: 1, label: 'Vòng 1/16' };
  }
  return { rank: 0, label: stage || 'Vòng bảng' };
}

export const TournamentDetailModal: React.FC<TournamentDetailModalProps> = ({
  tournament,
  allTournaments,
  sport,
  sports,
  matches,
  registrations,
  isAdmin,
  initialTab = 'bracket',
  onClose,
  onOpenMatchEdit,
  onDeleteTournament,
  onGenerateAICommentary,
}) => {
  const [activeTab, setActiveTab] = useState<TournamentDetailTab>(initialTab);
  const [scheduleSearch, setScheduleSearch] = useState<string>('');
  const [scheduleStatusFilter, setScheduleStatusFilter] = useState<string>('all');
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, tournament.id]);

  // Matches strictly belonging to this tournament & matching its sportId (never pull matches from another sport)
  const tourMatches = useMemo(() => {
    const sameSportTours = allTournaments.filter((t) => t.sportId === tournament.sportId);
    return matches.filter(
      (m) =>
        m.sportId === tournament.sportId &&
        (m.tournamentId === tournament.id ||
          (!m.tournamentId && sameSportTours.length === 1))
    );
  }, [matches, tournament.id, tournament.sportId, allTournaments]);

  const sportRegistrations = useMemo(
    () => registrations.filter((r) => r.sportId === tournament.sportId),
    [registrations, tournament.sportId]
  );

  const tourTeamsCount = useMemo(() => {
    const teamsInMatches = new Set<string>();
    tourMatches.forEach((m) => {
      if (m.teamA && !isSystemPlaceholderTeam(m.teamA, sportRegistrations)) {
        teamsInMatches.add(m.teamA.trim());
      }
      if (m.teamB && !isSystemPlaceholderTeam(m.teamB, sportRegistrations)) {
        teamsInMatches.add(m.teamB.trim());
      }
    });
    if (teamsInMatches.size > 0) return teamsInMatches.size;
    return tournament.teamsCount || sportRegistrations.length;
  }, [tourMatches, sportRegistrations, tournament.teamsCount]);

  const finishedMatches = useMemo(
    () => tourMatches.filter((m) => m.status === 'Finished'),
    [tourMatches]
  );
  const liveMatches = useMemo(
    () => tourMatches.filter((m) => m.status === 'Live'),
    [tourMatches]
  );
  const progressPercent =
    tourMatches.length > 0 ? Math.round((finishedMatches.length / tourMatches.length) * 100) : 0;

  // Podium calculation for this tournament
  const podium = useMemo(() => {
    const grandFinal = tourMatches.find((m) => m.stage === 'Chung kết');
    const thirdPlaceMatch = tourMatches.find((m) => m.stage === 'Trận Tranh Hạng 3');

    let champion: string | null = null;
    let runnerUp: string | null = null;
    let thirdPlace: string | null = null;

    if (
      grandFinal &&
      grandFinal.status === 'Finished' &&
      grandFinal.scoreA !== undefined &&
      grandFinal.scoreB !== undefined
    ) {
      champion = grandFinal.scoreA >= grandFinal.scoreB ? grandFinal.teamA : grandFinal.teamB;
      runnerUp = grandFinal.scoreA >= grandFinal.scoreB ? grandFinal.teamB : grandFinal.teamA;
    }

    if (
      thirdPlaceMatch &&
      thirdPlaceMatch.status === 'Finished' &&
      thirdPlaceMatch.scoreA !== undefined &&
      thirdPlaceMatch.scoreB !== undefined
    ) {
      thirdPlace =
        thirdPlaceMatch.scoreA >= thirdPlaceMatch.scoreB
          ? thirdPlaceMatch.teamA
          : thirdPlaceMatch.teamB;
    }

    return { champion, runnerUp, thirdPlace };
  }, [tourMatches]);

  // Filtered schedule matches
  const filteredScheduleMatches = useMemo(() => {
    return tourMatches.filter((m) => {
      if (scheduleStatusFilter !== 'all' && m.status !== scheduleStatusFilter) return false;
      if (scheduleSearch.trim()) {
        const q = scheduleSearch.trim().toLowerCase();
        const matchStr = `${m.teamA} ${m.teamB} ${m.stage} ${m.groupName || ''} ${m.venue || ''}`.toLowerCase();
        if (!matchStr.includes(q)) return false;
      }
      return true;
    });
  }, [tourMatches, scheduleStatusFilter, scheduleSearch]);

  // Standings / Leaderboard calculation grouped by groupName (or single overall table)
  const groupedStandings = useMemo(() => {
    const hasGroups = tourMatches.some((m) => m.groupName && m.groupName.trim() !== '');
    const map = new Map<string, TeamStandingRow>();

    const ensureTeam = (rawName: string, groupName: string) => {
      if (!rawName || isSystemPlaceholderTeam(rawName, sportRegistrations)) return null;
      const cleanName = rawName.trim();
      const gName = hasGroups ? groupName || 'Chung' : 'Bảng Xếp Hạng Chung';
      const key = `${gName}__${cleanName}`;
      if (!map.has(key)) {
        map.set(key, {
          teamName: cleanName,
          groupName: gName,
          played: 0,
          won: 0,
          drawn: 0,
          lost: 0,
          pointsFor: 0,
          pointsAgainst: 0,
          diff: 0,
          points: 0,
          form: [],
          bestStageRank: 0,
          bestStageLabel: hasGroups ? gName : 'Tham dự',
        });
      }
      return map.get(key)!;
    };

    tourMatches.forEach((m) => {
      const gName = m.groupName || 'Chung';
      const rowA = ensureTeam(m.teamA, gName);
      const rowB = ensureTeam(m.teamB, gName);

      const stageInfo = getStageRank(m.stage);
      if (rowA && stageInfo.rank > rowA.bestStageRank) {
        rowA.bestStageRank = stageInfo.rank;
        rowA.bestStageLabel = stageInfo.label;
      }
      if (rowB && stageInfo.rank > rowB.bestStageRank) {
        rowB.bestStageRank = stageInfo.rank;
        rowB.bestStageLabel = stageInfo.label;
      }

      if (m.status === 'Finished' && m.scoreA !== undefined && m.scoreB !== undefined) {
        const sA = Number(m.scoreA);
        const sB = Number(m.scoreB);

        if (rowA) {
          rowA.played += 1;
          rowA.pointsFor += sA;
          rowA.pointsAgainst += sB;
          rowA.diff = rowA.pointsFor - rowA.pointsAgainst;
          if (sA > sB) {
            rowA.won += 1;
            rowA.points += 3;
            rowA.form.push('W');
            if (m.stage === 'Chung kết') {
              rowA.bestStageRank = 10;
              rowA.bestStageLabel = '🥇 Vô Địch';
            }
          } else if (sA === sB) {
            rowA.drawn += 1;
            rowA.points += 1;
            rowA.form.push('D');
          } else {
            rowA.lost += 1;
            rowA.form.push('L');
            if (m.stage === 'Chung kết') {
              rowA.bestStageRank = 9;
              rowA.bestStageLabel = '🥈 Á Quân';
            }
          }
        }

        if (rowB) {
          rowB.played += 1;
          rowB.pointsFor += sB;
          rowB.pointsAgainst += sA;
          rowB.diff = rowB.pointsFor - rowB.pointsAgainst;
          if (sB > sA) {
            rowB.won += 1;
            rowB.points += 3;
            rowB.form.push('W');
            if (m.stage === 'Chung kết') {
              rowB.bestStageRank = 10;
              rowB.bestStageLabel = '🥇 Vô Địch';
            }
          } else if (sB === sA) {
            rowB.drawn += 1;
            rowB.points += 1;
            rowB.form.push('D');
          } else {
            rowB.lost += 1;
            rowB.form.push('L');
            if (m.stage === 'Chung kết') {
              rowB.bestStageRank = 9;
              rowB.bestStageLabel = '🥈 Á Quân';
            }
          }
        }
      }
    });

    const groups: Record<string, TeamStandingRow[]> = {};
    map.forEach((row) => {
      if (!groups[row.groupName]) groups[row.groupName] = [];
      groups[row.groupName].push(row);
    });

    Object.keys(groups).forEach((g) => {
      groups[g].sort(
        (a, b) =>
          b.bestStageRank - a.bestStageRank ||
          b.points - a.points ||
          b.diff - a.diff ||
          b.pointsFor - a.pointsFor ||
          a.teamName.localeCompare(b.teamName)
      );
    });

    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [tourMatches, sportRegistrations]);

  const formatLabel =
    tournament.format === 'group_knockout'
      ? `Đấu bảng loại trực tiếp (${tournament.numGroups || 2} bảng)`
      : tournament.format === 'round_robin'
      ? `Đấu vòng tròn (${tournament.numGroups || 1} bảng)`
      : tournament.format === 'knockout'
      ? 'Đấu loại trực tiếp'
      : `Đấu theo bảng (${tournament.numGroups || 2} bảng)`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-0 sm:p-3 md:p-4 overflow-hidden">
      <div className="bg-white rounded-none sm:rounded-3xl shadow-2xl border-0 sm:border-4 border-amber-400 w-full max-w-7xl h-dvh sm:h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* TOP HEADER */}
        <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white px-3 py-3 sm:px-6 sm:py-4 flex items-center justify-between gap-2 sm:gap-4 border-b-2 sm:border-b-4 border-amber-400 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
            <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-white/10 border-2 border-amber-400 flex items-center justify-center shadow-md p-1.5 sm:p-2 shrink-0">
              {getSportIcon(tournament.sportId, 'w-6 h-6 sm:w-8 sm:h-8 text-amber-400')}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-blue-950 text-[9px] sm:text-[10px] font-black uppercase tracking-wider shrink-0">
                  {sport?.name || tournament.sportId}
                </span>
                {tournament.subCategory && (
                  <span className="px-2 py-0.5 rounded-full bg-white/15 text-blue-100 text-[9px] sm:text-[10px] font-bold truncate max-w-[160px] sm:max-w-none">
                    {tournament.subCategory}
                  </span>
                )}
                <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-blue-200 font-medium">
                  · {formatLabel}
                </span>
              </div>
              <h2 className="text-base sm:text-xl md:text-2xl font-black font-sans tracking-tight text-white truncate mt-0.5">
                {tournament.name}
              </h2>
              <div className="hidden sm:flex items-center gap-4 text-[11px] text-blue-200 mt-0.5">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-amber-400" />
                  {tournament.startDate || '2026-10-12'} ({tournament.startTime || '08:00'})
                </span>
                <span className="flex items-center gap-1 truncate">
                  <MapPin className="w-3 h-3 text-rose-300" />
                  {tournament.venue || sport?.venue || 'Sân THPT Phú Lâm'}
                </span>
                <span className="flex items-center gap-1 text-amber-300 font-bold">
                  <Users className="w-3 h-3" />
                  {tourTeamsCount} đội · {tourMatches.length} trận
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsPrintModalOpen(true)}
              className="px-2.5 py-2 sm:px-3.5 sm:py-2 bg-amber-400 hover:bg-amber-300 text-blue-950 font-black text-[11px] sm:text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              title="In Sơ Đồ & Lịch Thi Đấu"
            >
              <Printer className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="hidden sm:inline">In Sơ Đồ</span>
            </button>

            {onDeleteTournament && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="px-2.5 py-2 sm:px-3 sm:py-2 bg-rose-500/20 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-400/50 font-black text-[11px] sm:text-xs rounded-xl transition-all flex items-center gap-1 cursor-pointer"
                title="Xóa giải đấu này"
              >
                <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden md:inline">Xóa giải</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Đóng"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* 4 NAVIGATION TABS INSIDE TOURNAMENT */}
        <div className="bg-slate-100 border-b border-slate-200 px-2.5 py-2 sm:px-6 sm:py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
          <div className="bg-white p-1 rounded-xl border border-slate-300 grid grid-cols-4 sm:flex items-center gap-1 shadow-2xs w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab('schedule')}
              className={`px-2 sm:px-4 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-black transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'schedule'
                  ? 'bg-blue-950 text-amber-300 shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Lịch ({tourMatches.length})</span>
              <span className="hidden sm:inline">Lịch Thi Đấu ({tourMatches.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('bracket')}
              className={`px-2 sm:px-4 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-black transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'bracket'
                  ? 'bg-blue-950 text-amber-300 shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Sơ Đồ</span>
              <span className="hidden sm:inline">Sơ Đồ Thi Đấu</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('results')}
              className={`px-2 sm:px-4 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-black transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'results'
                  ? 'bg-blue-950 text-amber-300 shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Kết Quả</span>
              <span className="hidden sm:inline">Kết Quả ({finishedMatches.length}/{tourMatches.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('standings')}
              className={`px-2 sm:px-4 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-black transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'standings'
                  ? 'bg-blue-950 text-amber-300 shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">BXH</span>
              <span className="hidden sm:inline">Bảng Xếp Hạng</span>
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-3 text-xs font-bold text-slate-600">
            {liveMatches.length > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 border border-rose-300 flex items-center gap-1 animate-pulse">
                <Flame className="w-3.5 h-3.5" />
                {liveMatches.length} trận đang đấu
              </span>
            )}
            <div className="flex items-center gap-2">
              <span>Tiến độ:</span>
              <div className="w-28 h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-emerald-500 rounded-full transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="font-mono font-black text-blue-950">{progressPercent}%</span>
            </div>
          </div>
        </div>

        {/* MAIN CONTENT AREA */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6 bg-slate-50/70 space-y-5">
          {/* ========================================================== */}
          {/* TAB 1: LỊCH THI ĐẤU                                        */}
          {/* ========================================================== */}
          {activeTab === 'schedule' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={scheduleSearch}
                    onChange={(e) => setScheduleSearch(e.target.value)}
                    placeholder="Tìm tên đội, lớp, vòng đấu..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { id: 'all', label: `Tất cả (${tourMatches.length})` },
                    { id: 'Upcoming', label: 'Sắp đấu' },
                    { id: 'Live', label: 'Đang đấu' },
                    { id: 'Finished', label: 'Đã xong' },
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setScheduleStatusFilter(st.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        scheduleStatusFilter === st.id
                          ? 'bg-blue-950 text-amber-300 shadow-xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredScheduleMatches.length === 0 ? (
                <div className="bg-white rounded-2xl border-2 border-dashed border-slate-300 p-10 text-center space-y-2">
                  <Calendar className="w-10 h-10 text-slate-400 mx-auto" />
                  <h4 className="text-sm font-black text-slate-700">Chưa có trận đấu phù hợp</h4>
                  <p className="text-xs text-slate-500">
                    Thử thay đổi bộ lọc hoặc tạo lịch thi đấu cho giải này.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {filteredScheduleMatches.map((m) => {
                    const isFinished = m.status === 'Finished';
                    const isLive = m.status === 'Live';
                    const winner =
                      isFinished && m.scoreA !== undefined && m.scoreB !== undefined
                        ? m.scoreA > m.scoreB
                          ? m.teamA
                          : m.scoreB > m.scoreA
                          ? m.teamB
                          : 'Hòa'
                        : null;

                    return (
                      <div
                        key={m.id}
                        className={`bg-white rounded-2xl border-2 p-4 space-y-3 shadow-xs transition-all hover:shadow-md ${
                          isLive
                            ? 'border-rose-400 ring-2 ring-rose-400/20'
                            : isFinished
                            ? 'border-emerald-200'
                            : 'border-slate-200 hover:border-blue-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-950 font-black border border-blue-200">
                              {m.stage}
                            </span>
                            {m.groupName && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">
                                {m.groupName}
                              </span>
                            )}
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                              isLive
                                ? 'bg-rose-600 text-white animate-pulse'
                                : isFinished
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isLive ? '🔴 Đang đấu' : isFinished ? '✓ Đã xong' : '⏱ Sắp đấu'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 py-2 bg-slate-50 px-3 rounded-xl border border-slate-100">
                          <span
                            className={`text-xs font-extrabold flex-1 truncate ${
                              winner === m.teamA ? 'text-amber-700 font-black' : 'text-slate-800'
                            }`}
                            title={m.teamA}
                          >
                            {m.teamA}
                          </span>

                          <div className="px-2.5 py-1 bg-white rounded-lg border border-slate-300 font-mono font-black text-sm text-blue-950 shrink-0 shadow-2xs">
                            {m.scoreA !== undefined && m.scoreB !== undefined
                              ? `${m.scoreA} - ${m.scoreB}`
                              : 'VS'}
                          </div>

                          <span
                            className={`text-xs font-extrabold flex-1 text-right truncate ${
                              winner === m.teamB ? 'text-amber-700 font-black' : 'text-slate-800'
                            }`}
                            title={m.teamB}
                          >
                            {m.teamB}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 font-semibold">
                          <div className="flex items-center gap-2 truncate">
                            <span className="flex items-center gap-1 shrink-0">
                              <Clock className="w-3 h-3 text-blue-700" />
                              {m.date} · {m.time}
                            </span>
                            {m.venue && (
                              <span className="truncate flex items-center gap-0.5">
                                <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                                {m.venue}
                              </span>
                            )}
                          </div>

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => onOpenMatchEdit(m)}
                              className="px-2.5 py-1 bg-blue-950 hover:bg-blue-900 text-amber-300 rounded-lg font-black text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Nhập điểm</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ========================================================== */}
          {/* TAB 2: SƠ ĐỒ THI ĐẤU                                       */}
          {/* ========================================================== */}
          {activeTab === 'bracket' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-2 sm:p-4 shadow-xs">
              <TournamentBracketTree
                matches={tourMatches}
                sports={sports}
                registrations={sportRegistrations}
                selectedSportId={tournament.sportId}
                isAdmin={isAdmin}
                onOpenMatchEdit={onOpenMatchEdit}
                tournamentName={tournament.name}
                tournamentTeamsCount={tourTeamsCount}
              />
            </div>
          )}

          {/* ========================================================== */}
          {/* TAB 3: KẾT QUẢ THI ĐẤU                                     */}
          {/* ========================================================== */}
          {activeTab === 'results' && (
            <div className="space-y-6">
              {/* Podium / Honors if Finals Played */}
              {(podium.champion || podium.runnerUp || podium.thirdPlace) && (
                <div className="bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-300 p-5 rounded-2xl border-2 border-amber-500 shadow-md">
                  <div className="flex items-center justify-between pb-3 border-b border-blue-950/20 mb-3">
                    <div className="flex items-center gap-2">
                      <Crown className="w-5 h-5 text-blue-950" />
                      <h3 className="text-sm sm:text-base font-black text-blue-950 uppercase tracking-tight">
                        Vinh Danh Chung Cuộc · {tournament.name}
                      </h3>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-950 text-amber-300 text-[10px] font-black uppercase">
                      Đã Trao Giải
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                    {podium.champion && (
                      <div className="bg-white/95 p-4 rounded-xl border-2 border-amber-500 shadow-sm space-y-1">
                        <div className="text-2xl">🥇</div>
                        <div className="text-[10px] font-black uppercase text-amber-800 tracking-wider">
                          Quán Quân Vô Địch
                        </div>
                        <div className="text-base font-black text-blue-950">{podium.champion}</div>
                      </div>
                    )}
                    {podium.runnerUp && (
                      <div className="bg-white/95 p-4 rounded-xl border-2 border-slate-300 shadow-sm space-y-1">
                        <div className="text-2xl">🥈</div>
                        <div className="text-[10px] font-black uppercase text-slate-700 tracking-wider">
                          Á Quân (Hạng Nhì)
                        </div>
                        <div className="text-base font-black text-blue-950">{podium.runnerUp}</div>
                      </div>
                    )}
                    {podium.thirdPlace && (
                      <div className="bg-white/95 p-4 rounded-xl border-2 border-amber-700/40 shadow-sm space-y-1">
                        <div className="text-2xl">🥉</div>
                        <div className="text-[10px] font-black uppercase text-amber-900 tracking-wider">
                          Hạng Ba
                        </div>
                        <div className="text-base font-black text-blue-950">{podium.thirdPlace}</div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Summary Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                  <div className="text-[11px] font-bold text-slate-500">Tổng số trận</div>
                  <div className="text-xl font-black font-mono text-blue-950 mt-0.5">{tourMatches.length}</div>
                </div>
                <div className="bg-white p-3.5 rounded-2xl border border-emerald-200 shadow-2xs">
                  <div className="text-[11px] font-bold text-emerald-700">Đã có kết quả</div>
                  <div className="text-xl font-black font-mono text-emerald-700 mt-0.5">{finishedMatches.length}</div>
                </div>
                <div className="bg-white p-3.5 rounded-2xl border border-rose-200 shadow-2xs">
                  <div className="text-[11px] font-bold text-rose-700">Đang thi đấu</div>
                  <div className="text-xl font-black font-mono text-rose-600 mt-0.5">{liveMatches.length}</div>
                </div>
                <div className="bg-white p-3.5 rounded-2xl border border-amber-200 shadow-2xs">
                  <div className="text-[11px] font-bold text-amber-700">Hoàn thành</div>
                  <div className="text-xl font-black font-mono text-amber-700 mt-0.5">{progressPercent}%</div>
                </div>
              </div>

              {/* Match Results Grid */}
              {tourMatches.length === 0 ? (
                <div className="bg-white rounded-2xl border-2 border-dashed border-slate-300 p-10 text-center space-y-2">
                  <Trophy className="w-10 h-10 text-slate-400 mx-auto" />
                  <h4 className="text-sm font-black text-slate-700">Giải đấu chưa có trận đấu nào</h4>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {[...tourMatches]
                    .sort((a, b) => {
                      const rank = (s: string) => (s === 'Live' ? 0 : s === 'Finished' ? 1 : 2);
                      return rank(a.status) - rank(b.status);
                    })
                    .map((m) => {
                      const isFinished = m.status === 'Finished';
                      const isLive = m.status === 'Live';
                      const winner =
                        isFinished && m.scoreA !== undefined && m.scoreB !== undefined
                          ? m.scoreA > m.scoreB
                            ? m.teamA
                            : m.scoreB > m.scoreA
                            ? m.teamB
                            : 'Hòa'
                          : null;

                      return (
                        <div
                          key={m.id}
                          className={`bg-white rounded-2xl border-2 p-4 space-y-2.5 shadow-xs ${
                            m.stage === 'Chung kết'
                              ? 'border-amber-400 bg-gradient-to-br from-amber-50/60 to-white'
                              : isFinished
                              ? 'border-emerald-200'
                              : 'border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <span className="text-blue-950 font-black uppercase">
                              {m.stage} {m.groupName ? `· ${m.groupName}` : ''}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                isLive
                                  ? 'bg-rose-600 text-white animate-pulse'
                                  : isFinished
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {isLive ? '🔴 Đang đấu' : isFinished ? '✓ Đã xong' : 'Chưa đấu'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-xl bg-slate-50 border border-slate-100">
                            <span
                              className={`text-xs font-bold flex-1 truncate ${
                                winner === m.teamA ? 'text-amber-700 font-black' : 'text-slate-800'
                              }`}
                            >
                              {m.teamA}
                            </span>
                            <span className="font-mono font-black text-sm px-2.5 py-0.5 rounded-lg bg-white border border-slate-200 text-blue-950 shrink-0">
                              {m.scoreA ?? '-'} : {m.scoreB ?? '-'}
                            </span>
                            <span
                              className={`text-xs font-bold flex-1 text-right truncate ${
                                winner === m.teamB ? 'text-amber-700 font-black' : 'text-slate-800'
                              }`}
                            >
                              {m.teamB}
                            </span>
                          </div>

                          {m.setsDetail && (
                            <div className="text-[11px] text-slate-600 font-mono text-center bg-slate-50 px-2 py-1 rounded-lg">
                              Chi tiết: {m.setsDetail}
                            </div>
                          )}

                          {winner && (
                            <div className="text-[11px] font-bold text-emerald-700 flex items-center justify-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{winner === 'Hòa' ? 'Kết quả: Hòa' : `Thắng: ${winner}`}</span>
                            </div>
                          )}

                          {(isAdmin || (isFinished && onGenerateAICommentary)) && (
                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                              {isFinished && onGenerateAICommentary && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onGenerateAICommentary(m);
                                  }}
                                  className="px-2.5 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer"
                                >
                                  <Sparkles className="w-3 h-3" />
                                  <span>Bình luận AI</span>
                                </button>
                              )}
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => onOpenMatchEdit(m)}
                                  className="px-2.5 py-1 bg-blue-950 hover:bg-blue-900 text-amber-300 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>Sửa tỉ số</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {/* ========================================================== */}
          {/* TAB 4: BẢNG XẾP HẠNG                                       */}
          {/* ========================================================== */}
          {activeTab === 'standings' && (
            <div className="space-y-6">
              {groupedStandings.length === 0 ? (
                <div className="bg-white rounded-2xl border-2 border-dashed border-slate-300 p-10 text-center space-y-2">
                  <BarChart3 className="w-10 h-10 text-slate-400 mx-auto" />
                  <h4 className="text-sm font-black text-slate-700">Chưa có dữ liệu xếp hạng</h4>
                  <p className="text-xs text-slate-500">
                    Bảng xếp hạng sẽ tự động cập nhật khi có đội tham gia và kết quả trận đấu trong giải này.
                  </p>
                </div>
              ) : (
                groupedStandings.map(([groupTitle, rows]) => (
                  <div key={groupTitle} className="bg-white rounded-2xl border-2 border-slate-200 shadow-sm overflow-hidden">
                    <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white px-4 py-3 flex items-center justify-between border-b-2 border-amber-400">
                      <div className="flex items-center gap-2">
                        <Trophy className="w-4 h-4 text-amber-400" />
                        <h3 className="text-sm font-black tracking-tight uppercase">{groupTitle}</h3>
                      </div>
                      <span className="text-[11px] font-bold text-amber-300">{rows.length} đội</span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-100 text-slate-600 font-black uppercase text-[10px] tracking-wider border-b border-slate-200">
                            <th className="py-2.5 px-3 text-center w-12">Hạng</th>
                            <th className="py-2.5 px-3">Đội / VĐV</th>
                            <th className="py-2.5 px-2 text-center">Thành Tích / Vòng</th>
                            <th className="py-2.5 px-2 text-center">Trận</th>
                            <th className="py-2.5 px-2 text-center text-emerald-700">T</th>
                            <th className="py-2.5 px-2 text-center text-amber-700">H</th>
                            <th className="py-2.5 px-2 text-center text-rose-700">B</th>
                            <th className="py-2.5 px-2 text-center">HS</th>
                            <th className="py-2.5 px-3 text-center bg-blue-50 text-blue-950">Điểm</th>
                            <th className="py-2.5 px-3 text-center hidden sm:table-cell">Phong Độ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {rows.map((row, idx) => (
                            <tr
                              key={row.teamName}
                              className={`hover:bg-slate-50 transition-colors ${
                                idx === 0
                                  ? 'bg-amber-50/40'
                                  : idx === 1
                                  ? 'bg-slate-50/50'
                                  : ''
                              }`}
                            >
                              <td className="py-2.5 px-3 text-center font-black font-mono">
                                {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                              </td>
                              <td className="py-2.5 px-3 font-black text-blue-950">{row.teamName}</td>
                              <td className="py-2.5 px-2 text-center">
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[10px]">
                                  {row.bestStageLabel}
                                </span>
                              </td>
                              <td className="py-2.5 px-2 text-center font-mono font-bold text-slate-700">{row.played}</td>
                              <td className="py-2.5 px-2 text-center font-mono font-black text-emerald-600">{row.won}</td>
                              <td className="py-2.5 px-2 text-center font-mono font-bold text-amber-600">{row.drawn}</td>
                              <td className="py-2.5 px-2 text-center font-mono font-bold text-rose-600">{row.lost}</td>
                              <td
                                className={`py-2.5 px-2 text-center font-mono font-black ${
                                  row.diff > 0
                                    ? 'text-emerald-600'
                                    : row.diff < 0
                                    ? 'text-rose-600'
                                    : 'text-slate-500'
                                }`}
                              >
                                {row.diff > 0 ? `+${row.diff}` : row.diff}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono font-black text-sm text-blue-950 bg-blue-50/60">
                                {row.points}
                              </td>
                              <td className="py-2.5 px-3 hidden sm:table-cell">
                                <div className="flex items-center justify-center gap-1">
                                  {row.form.length === 0 ? (
                                    <span className="text-[10px] text-slate-400">-</span>
                                  ) : (
                                    row.form.slice(-5).map((f, fIdx) => (
                                      <span
                                        key={fIdx}
                                        className={`w-5 h-5 rounded-md text-[10px] font-black flex items-center justify-center ${
                                          f === 'W'
                                            ? 'bg-emerald-500 text-white'
                                            : f === 'D'
                                            ? 'bg-amber-400 text-blue-950'
                                            : 'bg-rose-500 text-white'
                                        }`}
                                      >
                                        {f === 'W' ? 'T' : f === 'D' ? 'H' : 'B'}
                                      </span>
                                    ))
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Print Modal */}
      {isPrintModalOpen && (
        <PrintBracketModal
          matches={tourMatches}
          sports={sports}
          registrations={sportRegistrations}
          selectedSportId={tournament.sportId}
          onClose={() => setIsPrintModalOpen(false)}
          tournamentName={tournament.name}
          tournamentTeamsCount={tournament.teamsCount}
        />
      )}

      {/* Confirm Delete Modal */}
      <ConfirmDeleteModal
        isOpen={showDeleteConfirm}
        title="Xác nhận xóa giải đấu"
        message={`Bạn có chắc chắn muốn xóa giải đấu "${tournament.name}" không?`}
        details="Toàn bộ lịch thi đấu, sơ đồ và kết quả của riêng giải đấu này sẽ bị xóa. Các giải đấu khác và danh sách đội đăng ký vẫn được giữ nguyên."
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={() => {
          setShowDeleteConfirm(false);
          if (onDeleteTournament) {
            onDeleteTournament(tournament.id);
          }
          onClose();
        }}
      />
    </div>
  );
};
