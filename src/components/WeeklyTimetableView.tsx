import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Wand2,
  CheckCircle2,
  ArrowRightLeft,
  CalendarPlus,
} from 'lucide-react';
import { Lesson, Student } from '../types/studio';
import {
  DAY_LABELS,
  DAY_SHORT_LABELS,
  STUDENT_PALETTE,
  formatDateISO,
  formatEndTime,
  getWeekDays,
  timeToMinutes,
} from '../lib/scheduleEngine';

interface WeeklyTimetableViewProps {
  mondayDate: Date;
  students: Student[];
  lessons: Lesson[];
  startHour: number;
  endHour: number;
  onPrevWeek: () => void;
  onCurrentWeek: () => void;
  onNextWeek: () => void;
  onOpenAutoSchedule: () => void;
  onOpenAddLesson: (dateStr: string, startTime: string) => void;
  onSelectLesson: (lesson: Lesson) => void;
  onGoToStudents: () => void;
}

const HOUR_HEIGHT = 64;

export function WeeklyTimetableView({
  mondayDate,
  students,
  lessons,
  startHour,
  endHour,
  onPrevWeek,
  onCurrentWeek,
  onNextWeek,
  onOpenAutoSchedule,
  onOpenAddLesson,
  onSelectLesson,
  onGoToStudents,
}: WeeklyTimetableViewProps) {
  const weekDays = useMemo(() => getWeekDays(mondayDate), [mondayDate]);
  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const todayStr = formatDateISO(new Date());

  const [selectedMobileDay, setSelectedMobileDay] = useState<string>(() => {
    const hasToday = weekDays.some((d) => d.dateStr === todayStr);
    return hasToday ? todayStr : weekDays[0].dateStr;
  });

  // Ensure selectedMobileDay stays inside the visible week when switching weeks
  const activeMobileDate = weekDays.some((d) => d.dateStr === selectedMobileDay)
    ? selectedMobileDay
    : weekDays.some((d) => d.dateStr === todayStr)
    ? todayStr
    : weekDays[0].dateStr;

  const hours = useMemo(
    () => Array.from({ length: endHour - startHour }, (_, i) => startHour + i),
    [startHour, endHour],
  );

  const weekLessons = useMemo(() => {
    const dateSet = new Set(weekDays.map((d) => d.dateStr));
    return lessons.filter((l) => dateSet.has(l.lessonDate));
  }, [lessons, weekDays]);

  const lessonsByDate = useMemo(() => {
    const map = new Map<string, Lesson[]>();
    for (const d of weekDays) {
      map.set(d.dateStr, []);
    }
    for (const l of weekLessons) {
      const list = map.get(l.lessonDate);
      if (list) list.push(l);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [weekDays, weekLessons]);

  const scheduledCount = weekLessons.filter((l) => l.status === 'scheduled').length;
  const completedCount = weekLessons.filter((l) => l.status === 'completed').length;
  const rescheduledCount = weekLessons.filter((l) => l.status === 'rescheduled').length;
  const gridTotalHeight = hours.length * HOUR_HEIGHT;

  const mobileDayLessons = lessonsByDate.get(activeMobileDate) || [];
  const activeMobileDayInfo = weekDays.find((d) => d.dateStr === activeMobileDate) || weekDays[0];

  const statusLabel: Record<Lesson['status'], string> = {
    scheduled: '待上课',
    completed: '已上课',
    rescheduled: '已调出',
    cancelled: '已请假',
  };

  return (
    <div className="space-y-4">
      {/* Week Switcher & Actions Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl md:rounded-xl px-4 md:px-5 py-3.5 space-y-3 md:space-y-0 md:flex md:flex-wrap md:items-center md:justify-between md:gap-4">
        <div className="flex items-center justify-between md:justify-start gap-3">
          <div className="inline-flex items-center border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
            <button
              type="button"
              onClick={onPrevWeek}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer"
              aria-label="上一周"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onCurrentWeek}
              className="min-h-[40px] px-3 text-xs font-medium text-slate-700 hover:bg-white border-x border-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              本周
            </button>
            <button
              type="button"
              onClick={onNextWeek}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer"
              aria-label="下一周"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="text-xs sm:text-sm font-semibold text-slate-900 font-mono-tabular whitespace-nowrap">
            {weekDays[0].shortDate} – {weekDays[6].shortDate}
          </div>

          <div className="hidden xl:flex items-center gap-2 text-xs text-slate-500 pl-2 border-l border-slate-200 font-mono-tabular">
            <span>待上 {scheduledCount} 节</span>
            <span aria-hidden="true">·</span>
            <span>已上 {completedCount} 节</span>
            {rescheduledCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>调出 {rescheduledCount} 节</span>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 md:flex items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              onOpenAddLesson(
                activeMobileDate,
                `${String(Math.max(startHour, 16)).padStart(2, '0')}:00`,
              )
            }
            disabled={students.length === 0}
            className="min-h-[44px] md:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-xl md:rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            手动排课
          </button>
          <button
            type="button"
            onClick={onOpenAutoSchedule}
            disabled={students.length === 0}
            className="min-h-[44px] md:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-xl md:rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            按时段生成课表
          </button>
        </div>
      </div>

      {students.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl md:rounded-xl p-8 md:p-10 text-center">
          <p className="text-sm font-medium text-slate-900">当前工作室还没有学员</p>
          <p className="text-xs text-slate-500 mt-1.5 mb-5 leading-relaxed">
            前往「学员与自选时段」添加学员或导入 Excel 表格后，即可按自选时段一键生成周课表。
          </p>
          <button
            type="button"
            onClick={onGoToStudents}
            className="min-h-[44px] px-5 py-2 text-xs font-medium text-white bg-teal-700 rounded-xl md:rounded-lg hover:bg-teal-800 cursor-pointer"
          >
            前往学员管理 / Excel 导入
          </button>
        </div>
      ) : (
        <>
          {/* MOBILE: Day Strip + Agenda Card List (< md) */}
          <div className="md:hidden space-y-3">
            <div className="grid grid-cols-7 gap-1 bg-white border border-slate-200 rounded-2xl p-1.5">
              {weekDays.map((d) => {
                const isSelected = d.dateStr === activeMobileDate;
                const isToday = d.dateStr === todayStr;
                const activeCount = (lessonsByDate.get(d.dateStr) || []).filter(
                  (l) => l.status === 'scheduled' || l.status === 'completed',
                ).length;

                return (
                  <button
                    key={d.dateStr}
                    type="button"
                    onClick={() => setSelectedMobileDay(d.dateStr)}
                    className={`min-h-[54px] flex flex-col items-center justify-center rounded-xl py-1.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-teal-700 text-white'
                        : isToday
                        ? 'bg-teal-50 text-teal-900'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-[11px] font-medium">
                      {DAY_SHORT_LABELS[d.dayOfWeek]}
                    </span>
                    <span className="text-xs font-mono-tabular font-semibold mt-0.5">
                      {d.dateStr.slice(8)}
                    </span>
                    <span
                      className={`text-[10px] font-mono-tabular mt-0.5 ${
                        isSelected
                          ? 'text-teal-100'
                          : activeCount > 0
                          ? 'text-teal-700 font-semibold'
                          : 'text-slate-300'
                      }`}
                    >
                      {activeCount > 0 ? `${activeCount}节` : '·'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  {activeMobileDayInfo.label} · {activeMobileDayInfo.dateStr}
                </span>
                <span className="text-xs text-slate-500 font-mono-tabular">
                  {mobileDayLessons.length} 条记录
                </span>
              </div>

              {mobileDayLessons.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-3">
                  <p className="text-sm text-slate-500">这一天暂未安排钢琴课</p>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenAddLesson(
                        activeMobileDate,
                        `${String(Math.max(startHour, 16)).padStart(2, '0')}:00`,
                      )
                    }
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-teal-800 bg-teal-50 rounded-xl hover:bg-teal-100 cursor-pointer"
                  >
                    <CalendarPlus className="w-4 h-4" />
                    在本天手动排课
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {mobileDayLessons.map((lesson) => {
                    const stu = studentMap.get(lesson.studentId);
                    const pal = STUDENT_PALETTE[(stu?.colorIndex ?? 0) % STUDENT_PALETTE.length];
                    const isCompleted = lesson.status === 'completed';
                    const isOut = lesson.status === 'rescheduled' || lesson.status === 'cancelled';

                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => onSelectLesson(lesson)}
                        className="w-full min-h-[68px] px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-sm mt-1.5 shrink-0"
                            style={{ backgroundColor: isOut ? '#94a3b8' : pal.dot }}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-sm font-semibold ${
                                  isOut ? 'line-through text-slate-400' : 'text-slate-900'
                                }`}
                              >
                                {lesson.studentName}
                              </span>
                              <span
                                className={`text-xs ${
                                  isCompleted
                                    ? 'text-emerald-700 font-medium'
                                    : isOut
                                    ? 'text-slate-400'
                                    : 'text-teal-700'
                                }`}
                              >
                                · {statusLabel[lesson.status]}
                              </span>
                            </div>
                            <div className="text-xs font-mono-tabular text-slate-500 mt-0.5">
                              {lesson.startTime}–
                              {formatEndTime(lesson.startTime, lesson.durationMinutes)}（
                              {lesson.durationMinutes} 分钟）
                            </div>
                            {lesson.pieceOrFocus && (
                              <div className="text-xs text-slate-400 mt-1 truncate">
                                {lesson.pieceOrFocus}
                              </div>
                            )}
                          </div>
                        </div>

                        <span className="text-xs font-medium text-teal-800 bg-teal-50 px-3 py-2 rounded-lg shrink-0 whitespace-nowrap">
                          {lesson.status === 'scheduled' ? '打卡 / 调课' : '详情'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* DESKTOP: 7-Column Hourly Grid (hidden on < md) */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <div className="min-w-[880px]">
                <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-slate-50">
                  <div className="py-3 px-2 text-center text-[11px] font-medium text-slate-400 border-r border-slate-200">
                    时段
                  </div>
                  {weekDays.map((d) => {
                    const isToday = d.dateStr === todayStr;
                    const dayTotal = (lessonsByDate.get(d.dateStr) || []).filter(
                      (l) => l.status === 'scheduled' || l.status === 'completed',
                    ).length;
                    return (
                      <div
                        key={d.dateStr}
                        className={`py-2.5 px-2.5 border-r last:border-r-0 border-slate-200 ${
                          isToday ? 'bg-teal-50/60' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-xs font-semibold ${
                              isToday ? 'text-teal-800' : 'text-slate-800'
                            }`}
                          >
                            {d.label}
                          </span>
                          <span className="text-[11px] font-mono-tabular text-slate-500">
                            {d.shortDate}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 font-mono-tabular">
                          {dayTotal > 0 ? `${dayTotal} 节课` : '空闲'}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] relative">
                  <div
                    className="border-r border-slate-200 bg-slate-50/40"
                    style={{ height: gridTotalHeight }}
                  >
                    {hours.map((hour) => (
                      <div
                        key={hour}
                        style={{ height: HOUR_HEIGHT }}
                        className="px-2 pt-1.5 text-right text-[11px] font-mono-tabular text-slate-400 border-b border-slate-100"
                      >
                        {String(hour).padStart(2, '0')}:00
                      </div>
                    ))}
                  </div>

                  {weekDays.map((d) => {
                    const dayList = lessonsByDate.get(d.dateStr) || [];
                    const isToday = d.dateStr === todayStr;
                    return (
                      <div
                        key={d.dateStr}
                        style={{ height: gridTotalHeight }}
                        className={`relative border-r last:border-r-0 border-slate-200 ${
                          isToday ? 'bg-teal-50/20' : 'bg-white'
                        }`}
                      >
                        {hours.map((hour) => {
                          const slotTime = `${String(hour).padStart(2, '0')}:00`;
                          return (
                            <button
                              key={hour}
                              type="button"
                              onClick={() => onOpenAddLesson(d.dateStr, slotTime)}
                              style={{ height: HOUR_HEIGHT }}
                              className="w-full block border-b border-slate-100 hover:bg-slate-50/90 transition-colors text-left group cursor-pointer"
                              aria-label={`${d.label} ${slotTime} 添加排课`}
                            >
                              <span className="opacity-0 group-hover:opacity-100 text-[11px] text-slate-400 px-2 pt-1 block transition-opacity">
                                + 排课
                              </span>
                            </button>
                          );
                        })}

                        {dayList.map((lesson) => {
                          const startMin = timeToMinutes(lesson.startTime);
                          const offsetMin = startMin - startHour * 60;
                          if (offsetMin < 0 || offsetMin >= (endHour - startHour) * 60) {
                            return null;
                          }
                          const topPx = (offsetMin / 60) * HOUR_HEIGHT + 2;
                          const heightPx = Math.max(
                            38,
                            (lesson.durationMinutes / 60) * HOUR_HEIGHT - 4,
                          );
                          const stu = studentMap.get(lesson.studentId);
                          const pal =
                            STUDENT_PALETTE[(stu?.colorIndex ?? 0) % STUDENT_PALETTE.length];

                          const isCompleted = lesson.status === 'completed';
                          const isRescheduledOut = lesson.status === 'rescheduled';
                          const isCancelled = lesson.status === 'cancelled';

                          let cardClasses = `${pal.bg} ${pal.border} ${pal.text}`;
                          if (isCompleted) {
                            cardClasses =
                              'bg-emerald-50/90 border-emerald-300 text-emerald-950';
                          } else if (isRescheduledOut || isCancelled) {
                            cardClasses =
                              'bg-slate-100 border-slate-200 text-slate-400 opacity-75';
                          }

                          return (
                            <button
                              key={lesson.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectLesson(lesson);
                              }}
                              style={{ top: `${topPx}px`, height: `${heightPx}px` }}
                              className={`absolute left-1 right-1 z-10 rounded-md border px-2 py-1 text-left overflow-hidden transition-shadow hover:shadow-sm cursor-pointer flex flex-col justify-between ${cardClasses}`}
                            >
                              <div className="flex items-center justify-between gap-1 min-w-0">
                                <span
                                  className={`text-xs font-semibold truncate ${
                                    isRescheduledOut || isCancelled ? 'line-through' : ''
                                  }`}
                                >
                                  {lesson.studentName}
                                </span>
                                {isCompleted && (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                )}
                                {lesson.source === 'rescheduled' &&
                                  lesson.status === 'scheduled' && (
                                    <ArrowRightLeft className="w-3 h-3 text-amber-700 shrink-0" />
                                  )}
                              </div>

                              <div className="text-[11px] font-mono-tabular leading-tight truncate opacity-85">
                                {lesson.startTime}–
                                {formatEndTime(lesson.startTime, lesson.durationMinutes)}
                                {isCompleted && ' · 已上课'}
                                {isRescheduledOut && ' · 已调出'}
                                {isCancelled && ' · 已请假'}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
