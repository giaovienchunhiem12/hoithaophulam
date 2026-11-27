import React, { useState } from 'react';
import { SportCategory, SportId, Match, Registration, TournamentData, Tournament } from '../types/sports';
import { Trash2, Plus, Eye, Trophy, AlertTriangle, X, Calendar } from 'lucide-react';
import { getSportIcon } from '../utils/sportIcons';
import { SportDetailCardModal } from './SportDetailCardModal';

interface SportsGridProps {
  sports: SportCategory[];
  matches: Match[];
  registrations: Registration[];
  tournamentData: TournamentData;
  isAdmin: boolean;
  onSelectSportForRegister: (sportId: SportId) => void;
  onSelectSportForSchedule: (sportId: SportId) => void;
  onDeleteSport: (sportId: SportId) => void;
  onDeleteTournament?: (tournamentId: string) => void;
  onUpdateRegistration: (updatedReg: Registration) => void;
  onDeleteRegistration: (id: string) => void;
  onAddNewMatch: (match: Match) => void;
  onUpdateMatch: (match: Match) => void;
  onDeleteMatch: (id: string) => void;
}

const renderSportIllustrationIcon = (id: SportId) => {
  switch (id) {
    case 'football': return getSportIcon(id, "w-7 h-7 text-emerald-500");
    case 'volleyball': return getSportIcon(id, "w-7 h-7 text-amber-500");
    case 'basketball': return getSportIcon(id, "w-7 h-7 text-orange-500");
    case 'pickleball': return getSportIcon(id, "w-7 h-7 text-lime-500");
    case 'badminton': return getSportIcon(id, "w-7 h-7 text-cyan-500");
    case 'tugofwar': return getSportIcon(id, "w-7 h-7 text-rose-500");
    case 'chess': return getSportIcon(id, "w-7 h-7 text-purple-500");
    case 'xiangqi': return getSportIcon(id, "w-7 h-7 text-yellow-600");
    case 'caro': return getSportIcon(id, "w-7 h-7 text-pink-500");
    default: return getSportIcon(id, "w-7 h-7 text-amber-500");
  }
};

export const SportsGrid: React.FC<SportsGridProps> = ({
  sports,
  matches,
  registrations,
  tournamentData,
  isAdmin,
  onSelectSportForRegister,
  onSelectSportForSchedule,
  onDeleteSport,
  onDeleteTournament,
  onUpdateRegistration,
  onDeleteRegistration,
  onAddNewMatch,
  onUpdateMatch,
  onDeleteMatch,
}) => {
  const [activeDetailSport, setActiveDetailSport] = useState<SportCategory | null>(null);
  const [deletingSport, setDeletingSport] = useState<SportCategory | null>(null);
  const [confirmingTourId, setConfirmingTourId] = useState<string | null>(null);
  const [confirmingDeleteAllSport, setConfirmingDeleteAllSport] = useState<boolean>(false);

  const openDeleteModalForSport = (sport: SportCategory) => {
    setDeletingSport(sport);
    setConfirmingTourId(null);
    setConfirmingDeleteAllSport(false);
  };

  const closeDeleteModal = () => {
    setDeletingSport(null);
    setConfirmingTourId(null);
    setConfirmingDeleteAllSport(false);
  };

  const modalSportTournaments: Tournament[] = deletingSport
    ? (tournamentData.tournaments || []).filter((t) => t.sportId === deletingSport.id)
    : [];
  const modalSportMatches: Match[] = deletingSport
    ? matches.filter((m) => m.sportId === deletingSport.id)
    : [];

  return (
    <section className="py-12 bg-white text-slate-900">
      <div className="max-w-full px-4 sm:px-6 lg:px-8 mx-auto space-y-8">
        
        {/* Royal Blue Floating Section Title Bar */}
        <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white rounded-2xl p-6 sm:p-8 border-4 border-amber-400/90 shadow-xl flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-black uppercase tracking-widest text-amber-300 mb-1">
              Danh Mục Môn Thi Đấu & Thẻ Thông Tin Giải Đấu
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white font-sans font-bold tracking-tight">
              09 Môn Thể Thao Học Đường THPT Phú Lâm
            </h2>
            <p className="text-xs sm:text-sm text-blue-100/90 mt-1">
              Mỗi bộ môn có thẻ riêng hiển thị đầy đủ: Danh sách đăng ký, Lịch thi đấu, Cây sơ đồ và Kết quả.
            </p>
          </div>
        </div>

        {/* 9 Sports Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sports.map((sport) => {
            const sportTournaments = (tournamentData.tournaments || []).filter((t) => t.sportId === sport.id);
            const sportRegCount = registrations.filter((r) => r.sportId === sport.id).length;
            const sportMatchCount = matches.filter((m) => m.sportId === sport.id).length;
            const hasTournament = sportMatchCount > 0 || sportTournaments.length > 0;

            return (
              <div
                key={sport.id}
                className={`bg-white rounded-2xl border-2 p-5 flex flex-col justify-between group shadow-md hover:shadow-xl transition-all ${
                  hasTournament 
                    ? 'border-blue-300 hover:border-blue-700' 
                    : 'border-slate-200 opacity-80 hover:opacity-100'
                }`}
              >
                <div>
                  {/* Header Icon + Name */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className={`p-3 rounded-xl border transition-colors shadow-sm ${hasTournament ? 'bg-blue-50 border-blue-200' : 'bg-slate-50 border-slate-200'}`}>
                        {renderSportIllustrationIcon(sport.id)}
                      </div>
                      <div>
                        <h3 className={`text-lg font-black transition-colors font-sans font-bold ${hasTournament ? 'text-blue-950 group-hover:text-blue-700' : 'text-slate-700'}`}>
                          {sport.name}
                        </h3>
                        <div className="text-[11px] font-mono text-slate-500 font-semibold">
                          {sport.englishName}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[11px] font-bold text-blue-900 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200 whitespace-nowrap">
                        {sport.subCategories.length} Hạng Mục
                      </span>
                      {sportTournaments.length > 0 && (
                        <span className="text-[10px] font-black text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 whitespace-nowrap">
                          {sportTournaments.length} Giải đã tạo
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 mt-3 line-clamp-2 leading-relaxed">
                    {sport.description}
                  </p>

                  {/* Badge Stats for each sport card */}
                  <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-slate-100 text-xs font-bold">
                    <div className="bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 flex items-center justify-between">
                      <span className="text-slate-500">Đăng ký:</span>
                      <span className="text-blue-900 font-black">{sportRegCount} đội</span>
                    </div>
                    <div className="bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 flex items-center justify-between">
                      <span className="text-slate-500">Trận đấu:</span>
                      <span className="text-amber-700 font-black">{sportMatchCount} trận</span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2">
                  <button
                    onClick={() => setActiveDetailSport(sport)}
                    className="flex-1 py-2 px-3 bg-gradient-to-r from-blue-950 to-indigo-900 hover:from-blue-900 hover:to-indigo-800 text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-amber-400" />
                    <span>Xem Thẻ Chi Tiết Môn</span>
                  </button>

                  {hasTournament ? (
                    <>
                      <button
                        onClick={() => onSelectSportForSchedule(sport.id)}
                        className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 rounded-xl transition-colors shadow-sm cursor-pointer"
                        title="Quản lý lịch / Sơ đồ"
                      >
                        <Trophy className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openDeleteModalForSport(sport)}
                        className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-xl transition-colors shadow-sm cursor-pointer"
                        title="Xóa giải đấu đã tạo"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => onSelectSportForRegister(sport.id)}
                      className="py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1 shadow-sm cursor-pointer"
                      title="Khởi tạo giải đấu"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Delete Created Tournament(s) Modal for Selected Sport */}
      {deletingSport && (
        <div
          className="fixed inset-0 z-[80] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={closeDeleteModal}
        >
          <div
            className="bg-white rounded-3xl border-2 border-rose-300 shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-rose-600 to-rose-700 px-5 py-4 flex items-center justify-between text-white">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-white/15 rounded-xl">
                  <AlertTriangle className="w-5 h-5 text-amber-200" />
                </div>
                <div>
                  <h3 className="font-black text-base tracking-tight">
                    Xóa Giải Đấu Đã Tạo · {deletingSport.name}
                  </h3>
                  <p className="text-[11px] text-rose-100 font-medium">
                    Chọn xóa từng giải riêng lẻ hoặc xóa toàn bộ giải của môn này
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDeleteModal}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              {modalSportTournaments.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Danh sách giải đấu môn {deletingSport.name} ({modalSportTournaments.length} giải)
                  </div>
                  {modalSportTournaments.map((tour) => {
                    const tourMatchCount = modalSportMatches.filter(
                      (m) => m.tournamentId === tour.id || (!m.tournamentId && modalSportTournaments.length === 1)
                    ).length;
                    const isConfirmingThis = confirmingTourId === tour.id;

                    return (
                      <div
                        key={tour.id}
                        className="p-3.5 rounded-2xl border-2 border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="font-black text-sm text-blue-950 truncate">{tour.name}</div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 font-semibold">
                            {tour.subCategory && (
                              <span className="px-2 py-0.5 bg-white rounded-md border border-slate-200">
                                {tour.subCategory}
                              </span>
                            )}
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-amber-600" />
                              {tour.startDate || '2026-10-12'}
                            </span>
                            <span className="text-amber-700 font-black font-mono">
                              {tourMatchCount} trận
                            </span>
                          </div>
                        </div>

                        {onDeleteTournament && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isConfirmingThis ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setConfirmingTourId(null)}
                                  className="px-2.5 py-1.5 bg-white border border-slate-300 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-100 cursor-pointer"
                                >
                                  Hủy
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteTournament(tour.id);
                                    setConfirmingTourId(null);
                                    if (modalSportTournaments.length <= 1) {
                                      closeDeleteModal();
                                    }
                                  }}
                                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-black text-xs rounded-xl shadow flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Xác nhận xóa</span>
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmingTourId(tour.id);
                                  setConfirmingDeleteAllSport(false);
                                }}
                                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-300 font-black text-xs rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Xóa giải này</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
                  Môn {deletingSport.name} hiện có {modalSportMatches.length} trận đấu đã được tạo. Bạn có thể xóa toàn bộ dữ liệu giải đấu của môn này bên dưới.
                </div>
              )}

              {/* Delete ALL tournaments & matches for this sport */}
              <div className="pt-3 border-t border-slate-200 space-y-2.5">
                <div className="text-[11px] text-slate-500 font-medium">
                  Lưu ý: Xóa giải đấu sẽ xóa toàn bộ lịch thi đấu & kết quả của giải đó, danh sách đội đăng ký vẫn được giữ nguyên.
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={closeDeleteModal}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                  >
                    Đóng
                  </button>

                  {confirmingDeleteAllSport ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmingDeleteAllSport(false)}
                        className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteSport(deletingSport.id);
                          closeDeleteModal();
                        }}
                        className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-black text-xs rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Xác nhận xóa tất cả ({modalSportMatches.length} trận)</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmingDeleteAllSport(true);
                        setConfirmingTourId(null);
                      }}
                      className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-black text-xs rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>
                        {modalSportTournaments.length > 1
                          ? `Xóa toàn bộ giải môn ${deletingSport.name}`
                          : `Xóa giải đấu môn ${deletingSport.name}`}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sport Detail Card Modal */}
      {activeDetailSport && (
        <SportDetailCardModal
          sport={activeDetailSport}
          tournamentData={tournamentData}
          isAdmin={isAdmin}
          onClose={() => setActiveDetailSport(null)}
          onUpdateRegistration={onUpdateRegistration}
          onDeleteRegistration={onDeleteRegistration}
          onAddNewMatch={onAddNewMatch}
          onUpdateMatch={onUpdateMatch}
          onDeleteMatch={onDeleteMatch}
          onDeleteTournament={onDeleteTournament}
          onDeleteSport={onDeleteSport}
        />
      )}
    </section>
  );
};
