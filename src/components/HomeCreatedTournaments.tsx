import React, { useState, useMemo } from 'react';
import {
  Trophy, Calendar, MapPin, Plus, Trash2, GitBranch,
  BarChart3, Users, Eye, Crown, Flame, CheckCircle2, Clock
} from 'lucide-react';
import { Tournament, SportCategory, Match, Registration } from '../types/sports';
import { isSystemPlaceholderTeam } from '../data/mockSportsData';
import { getSportIcon } from '../utils/sportIcons';
import { TournamentDetailModal, TournamentDetailTab } from './TournamentDetailModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

interface HomeCreatedTournamentsProps {
  tournaments: Tournament[];
  sports: SportCategory[];
  matches: Match[];
  registrations: Registration[];
  searchTerm?: string;
  isAdmin: boolean;
  onCreateTournamentClick: () => void;
  onDeleteTournament: (tournamentId: string) => void;
  onOpenMatchEdit: (match: Match) => void;
  onGenerateAICommentary?: (match: Match) => void;
}

export const HomeCreatedTournaments: React.FC<HomeCreatedTournamentsProps> = ({
  tournaments,
  sports,
  matches,
  registrations,
  searchTerm = '',
  isAdmin,
  onCreateTournamentClick,
  onDeleteTournament,
  onOpenMatchEdit,
  onGenerateAICommentary,
}) => {
  const [sportFilter, setSportFilter] = useState<string>('all');
  const [activeModalTourId, setActiveModalTourId] = useState<string | null>(null);
  const [activeModalTab, setActiveModalTab] = useState<TournamentDetailTab>('bracket');
  const [tourToDelete, setTourToDelete] = useState<Tournament | null>(null);

  const availableSportsInTournaments = useMemo(() => {
    const ids = new Set(tournaments.map((t) => t.sportId));
    return sports.filter((s) => ids.has(s.id));
  }, [tournaments, sports]);

  const filteredTournaments = useMemo(() => {
    return tournaments.filter((tour) => {
      if (sportFilter !== 'all' && tour.sportId !== sportFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const sp = sports.find((s) => s.id === tour.sportId);
        const tourMatches = matches.filter((m) => m.tournamentId === tour.id);
        const matchTeamsText = tourMatches.map((m) => `${m.teamA} ${m.teamB}`).join(' ');
        const text = `${tour.name} ${tour.subCategory || ''} ${sp?.name || ''} ${tour.venue || ''} ${matchTeamsText}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [tournaments, sportFilter, searchTerm, sports, matches]);

  const activeModalTournament = useMemo(
    () => tournaments.find((t) => t.id === activeModalTourId) || null,
    [tournaments, activeModalTourId]
  );

  const openTournamentModal = (tourId: string, tab: TournamentDetailTab = 'bracket') => {
    setActiveModalTourId(tourId);
    setActiveModalTab(tab);
  };

  return (
    <section className="py-10 sm:py-12 bg-white text-slate-900">
      <div className="max-w-full px-4 sm:px-6 lg:px-8 mx-auto space-y-6 sm:space-y-8">
        {/* Royal Blue Floating Section Header */}
        <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white rounded-2xl p-5 sm:p-8 border-4 border-amber-400/90 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-black uppercase tracking-widest text-amber-300 mb-1">
              Trang Chủ · Các Giải Đấu Đã Khởi Tạo
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white font-sans tracking-tight flex items-center gap-2.5 flex-wrap">
              <span>Giải Đấu Của Tôi</span>
              <span className="px-3 py-0.5 rounded-full bg-amber-400 text-blue-950 text-sm font-black font-mono">
                {tournaments.length} Giải
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-blue-100/90 mt-1">
              Chỉ hiển thị các giải đấu bạn đã tạo. Bấm vào từng giải để xem đầy đủ <strong>Lịch thi đấu, Sơ đồ nhánh, Kết quả và Bảng xếp hạng</strong>.
            </p>
          </div>

          <button
            type="button"
            onClick={onCreateTournamentClick}
            className="px-5 py-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-blue-950 font-black text-xs sm:text-sm rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Tạo Giải Đấu Mới</span>
          </button>
        </div>

        {/* Sport Filter Bar (only when more than 1 sport has created tournaments) */}
        {availableSportsInTournaments.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setSportFilter('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all whitespace-nowrap cursor-pointer ${
                sportFilter === 'all'
                  ? 'bg-blue-950 text-amber-300 shadow border border-amber-400/60'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              Tất cả giải đấu ({tournaments.length})
            </button>
            {availableSportsInTournaments.map((sp) => {
              const count = tournaments.filter((t) => t.sportId === sp.id).length;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setSportFilter(sp.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                    sportFilter === sp.id
                      ? 'bg-blue-950 text-amber-300 shadow border border-amber-400/60'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  <span>{sp.name}</span>
                  <span className="opacity-75 font-mono">({count})</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Created Tournaments Grid or Empty State */}
        {filteredTournaments.length === 0 ? (
          <div className="bg-slate-50 rounded-3xl border-2 border-dashed border-slate-300 p-10 sm:p-14 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto shadow-xs">
              <Trophy className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-blue-950">
                {tournaments.length === 0
                  ? 'Chưa có giải đấu nào được tạo'
                  : 'Không tìm thấy giải đấu phù hợp'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                {tournaments.length === 0
                  ? 'Hãy nhấn nút bên dưới để tạo giải đấu đầu tiên. Giải đấu sau khi tạo sẽ xuất hiện ngay tại Trang chủ với đầy đủ lịch, sơ đồ, kết quả và bảng xếp hạng.'
                  : 'Hãy thử xóa từ khóa tìm kiếm hoặc chọn bộ lọc khác.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onCreateTournamentClick}
              className="px-6 py-3 bg-gradient-to-r from-blue-950 to-indigo-950 hover:from-blue-900 hover:to-indigo-900 text-amber-300 font-black text-xs sm:text-sm rounded-xl shadow-lg transition-all inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-amber-400" />
              <span>Khởi Tạo Giải Đấu Mới Ngay</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTournaments.map((tour) => {
              const sp = sports.find((s) => s.id === tour.sportId);
              const sameSportCount = tournaments.filter((t) => t.sportId === tour.sportId).length;
              const tourMatches = matches.filter(
                (m) =>
                  m.sportId === tour.sportId &&
                  (m.tournamentId === tour.id || (!m.tournamentId && sameSportCount === 1))
              );
              const finishedCount = tourMatches.filter((m) => m.status === 'Finished').length;
              const liveCount = tourMatches.filter((m) => m.status === 'Live').length;
              const progressPercent =
                tourMatches.length > 0 ? Math.round((finishedCount / tourMatches.length) * 100) : 0;

              const grandFinal = tourMatches.find((m) => m.stage === 'Chung kết');
              const champion =
                grandFinal &&
                grandFinal.status === 'Finished' &&
                grandFinal.scoreA !== undefined &&
                grandFinal.scoreB !== undefined
                  ? grandFinal.scoreA >= grandFinal.scoreB
                    ? grandFinal.teamA
                    : grandFinal.teamB
                  : null;

              const sportRegs = registrations.filter((r) => r.sportId === tour.sportId);
              const teamsInMatches = new Set<string>();
              tourMatches.forEach((m) => {
                if (m.teamA && !isSystemPlaceholderTeam(m.teamA, sportRegs)) {
                  teamsInMatches.add(m.teamA.trim());
                }
                if (m.teamB && !isSystemPlaceholderTeam(m.teamB, sportRegs)) {
                  teamsInMatches.add(m.teamB.trim());
                }
              });
              const teamsCount =
                teamsInMatches.size > 0
                  ? teamsInMatches.size
                  : tour.teamsCount || sportRegs.length;

              const formatText =
                tour.format === 'group_knockout'
                  ? `Bảng + Loại trực tiếp (${tour.numGroups || 2} bảng)`
                  : tour.format === 'round_robin'
                  ? `Vòng tròn (${tour.numGroups || 1} bảng)`
                  : tour.format === 'knockout'
                  ? 'Loại trực tiếp'
                  : `Chia bảng (${tour.numGroups || 2} bảng)`;

              return (
                <div
                  key={tour.id}
                  onClick={() => openTournamentModal(tour.id, 'bracket')}
                  className="bg-white rounded-3xl border-2 border-blue-200 hover:border-blue-700 p-5 flex flex-col justify-between gap-4 shadow-md hover:shadow-xl transition-all cursor-pointer group"
                >
                  <div className="space-y-3.5">
                    {/* Top Row: Sport Icon + Badges */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2.5 rounded-2xl bg-blue-50 border border-blue-200 shrink-0 shadow-2xs">
                          {getSportIcon(tour.sportId, 'w-6 h-6 text-blue-900')}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-black text-blue-900 truncate">
                            {sp?.name || tour.sportId}
                          </div>
                          <div className="text-[11px] text-slate-500 font-semibold truncate">
                            {formatText}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {liveCount > 0 ? (
                          <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 border border-rose-300 text-[10px] font-black flex items-center gap-1 animate-pulse">
                            <Flame className="w-3 h-3" />
                            Đang đấu
                          </span>
                        ) : progressPercent === 100 && tourMatches.length > 0 ? (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-black flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Hoàn thành
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-black flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Sắp / Đang đấu
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Tournament Name & SubCategory */}
                    <div>
                      <h3 className="text-lg font-black text-blue-950 group-hover:text-blue-700 transition-colors leading-snug line-clamp-2">
                        {tour.name}
                      </h3>
                      {tour.subCategory && (
                        <p className="text-xs text-slate-500 font-bold mt-0.5 line-clamp-1">
                          {tour.subCategory}
                        </p>
                      )}
                    </div>

                    {/* Champion highlight if completed */}
                    {champion && (
                      <div className="px-3 py-2 rounded-xl bg-gradient-to-r from-amber-100 to-yellow-100 border border-amber-300 flex items-center gap-2 text-xs font-black text-amber-950">
                        <Crown className="w-4 h-4 text-amber-600 shrink-0" />
                        <span className="truncate">Quán quân: {champion}</span>
                      </div>
                    )}

                    {/* Meta info */}
                    <div className="space-y-1 text-xs text-slate-600 font-medium pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>
                          {tour.startDate || '2026-10-12'} · {tour.startTime || '08:00'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        <span className="truncate">{tour.venue || sp?.venue || 'Sân THPT Phú Lâm'}</span>
                      </div>
                    </div>

                    {/* Stats & Progress */}
                    <div className="space-y-2 pt-1">
                      <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                        <div className="bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200 flex items-center justify-between">
                          <span className="text-slate-500 flex items-center gap-1">
                            <Users className="w-3 h-3" /> Đội:
                          </span>
                          <span className="text-blue-950 font-black font-mono">{teamsCount}</span>
                        </div>
                        <div className="bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200 flex items-center justify-between">
                          <span className="text-slate-500">Trận:</span>
                          <span className="text-amber-700 font-black font-mono">
                            {finishedCount}/{tourMatches.length}
                          </span>
                        </div>
                      </div>

                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200/80">
                        <div
                          className="h-full bg-gradient-to-r from-amber-400 via-orange-400 to-emerald-500 transition-all duration-500 rounded-full"
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons inside Card */}
                  <div
                    className="pt-3 border-t border-slate-100 space-y-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openTournamentModal(tour.id, 'bracket')}
                        className="py-2 px-2.5 bg-blue-50 hover:bg-blue-100 text-blue-950 border border-blue-200 rounded-xl font-black text-[11px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <GitBranch className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                        <span>Lịch & Sơ Đồ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openTournamentModal(tour.id, 'standings')}
                        className="py-2 px-2.5 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 rounded-xl font-black text-[11px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <BarChart3 className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                        <span>Kết Quả & BXH</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openTournamentModal(tour.id, 'schedule')}
                        className="flex-1 py-2.5 px-3 bg-gradient-to-r from-blue-950 to-indigo-900 hover:from-blue-900 hover:to-indigo-800 text-white font-black text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Mở Chi Tiết Giải Đấu</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setTourToDelete(tour)}
                        className="p-2.5 bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 rounded-xl transition-colors shadow-xs cursor-pointer"
                        title="Xóa giải đấu đã tạo"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Tournament Detail Modal (Schedule, Bracket, Results & Standings) */}
      {activeModalTournament && (
        <TournamentDetailModal
          tournament={activeModalTournament}
          allTournaments={tournaments}
          sport={sports.find((s) => s.id === activeModalTournament.sportId)}
          sports={sports}
          matches={matches}
          registrations={registrations}
          isAdmin={isAdmin}
          initialTab={activeModalTab}
          onClose={() => setActiveModalTourId(null)}
          onOpenMatchEdit={onOpenMatchEdit}
          onDeleteTournament={(tourId) => {
            onDeleteTournament(tourId);
            setActiveModalTourId(null);
          }}
          onGenerateAICommentary={onGenerateAICommentary}
        />
      )}

      {/* Confirm Delete Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(tourToDelete)}
        title="Xác nhận xóa giải đấu"
        message={`Bạn có chắc chắn muốn xóa giải đấu "${tourToDelete?.name || ''}" không?`}
        details="Toàn bộ lịch thi đấu, sơ đồ và kết quả của riêng giải đấu này sẽ bị xóa. Các giải đấu khác và danh sách đội đăng ký vẫn được giữ nguyên."
        onCancel={() => setTourToDelete(null)}
        onConfirm={() => {
          if (tourToDelete) {
            onDeleteTournament(tourToDelete.id);
          }
          setTourToDelete(null);
        }}
      />
    </section>
  );
};
