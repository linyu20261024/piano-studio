import { useMemo, useState } from 'react';
import { BellRing, Copy, Check, Coins } from 'lucide-react';
import { Lesson, Student } from '../types/studio';
import { buildWeChatReminderText } from '../lib/studioService';

interface RemindersViewProps {
  students: Student[];
  lessons: Lesson[];
  onTopUpStudent: (student: Student) => void;
}

type ReminderFilter = 'alerts' | 'depleted' | 'all';

export function RemindersView({
  students,
  lessons,
  onTopUpStudent,
}: RemindersViewProps) {
  const [filter, setFilter] = useState<ReminderFilter>('alerts');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'active'),
    [students],
  );

  const scheduledCountByStudent = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of lessons) {
      if (l.status === 'scheduled') {
        map.set(l.studentId, (map.get(l.studentId) || 0) + 1);
      }
    }
    return map;
  }, [lessons]);

  const sortedAndFiltered = useMemo(() => {
    return activeStudents
      .filter((s) => {
        const remaining = s.purchasedLessons - s.completedLessons;
        if (filter === 'depleted') return remaining <= 0;
        if (filter === 'alerts') return remaining <= s.lowLessonThreshold;
        return true;
      })
      .sort((a, b) => {
        const remA = a.purchasedLessons - a.completedLessons;
        const remB = b.purchasedLessons - b.completedLessons;
        return remA - remB;
      });
  }, [activeStudents, filter]);

  const alertCount = activeStudents.filter(
    (s) => s.purchasedLessons - s.completedLessons <= s.lowLessonThreshold,
  ).length;
  const depletedCount = activeStudents.filter(
    (s) => s.purchasedLessons - s.completedLessons <= 0,
  ).length;

  const handleCopy = async (student: Student) => {
    const text = buildWeChatReminderText(student);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(student.id);
      setTimeout(() => setCopiedId((prev) => (prev === student.id ? null : prev)), 2000);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setCopiedId(student.id);
      setTimeout(() => setCopiedId((prev) => (prev === student.id ? null : prev)), 2000);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl md:rounded-xl px-3.5 sm:px-5 py-3.5">
          <div className="text-[11px] sm:text-xs text-slate-500">在读学员</div>
          <div className="text-lg sm:text-2xl font-semibold text-slate-900 font-mono-tabular mt-1">
            {activeStudents.length} 位
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl md:rounded-xl px-3.5 sm:px-5 py-3.5">
          <div className="text-[11px] sm:text-xs text-slate-500">预警提醒</div>
          <div className="text-lg sm:text-2xl font-semibold text-amber-700 font-mono-tabular mt-1">
            {alertCount} 位
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl md:rounded-xl px-3.5 sm:px-5 py-3.5">
          <div className="text-[11px] sm:text-xs text-slate-500">已耗尽</div>
          <div className="text-lg sm:text-2xl font-semibold text-rose-700 font-mono-tabular mt-1">
            {depletedCount} 位
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="grid grid-cols-3 sm:flex items-center gap-1 p-1 bg-slate-100 rounded-xl md:rounded-lg w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setFilter('alerts')}
            className={`min-h-[40px] md:min-h-0 px-3 py-1.5 text-xs font-medium rounded-lg md:rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'alerts'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            待续费 ({alertCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('depleted')}
            className={`min-h-[40px] md:min-h-0 px-3 py-1.5 text-xs font-medium rounded-lg md:rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'depleted'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            已耗尽 ({depletedCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`min-h-[40px] md:min-h-0 px-3 py-1.5 text-xs font-medium rounded-lg md:rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'all'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            全部 ({activeStudents.length})
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl md:rounded-xl overflow-hidden">
        {sortedAndFiltered.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <BellRing className="w-7 h-7 text-teal-700 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-900">
              {filter === 'all' ? '暂无在读学员' : '当前所有在读学员课时充足'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              当学员剩余课时低于各自设定的预警阈值时，会自动出现在本提醒列表中。
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {sortedAndFiltered.map((student) => {
              const remaining = student.purchasedLessons - student.completedLessons;
              const pendingScheduled = scheduledCountByStudent.get(student.id) || 0;
              const isDepleted = remaining <= 0;
              const isLow = remaining <= student.lowLessonThreshold;
              const progressPct =
                student.purchasedLessons > 0
                  ? Math.min(
                      100,
                      Math.round((student.completedLessons / student.purchasedLessons) * 100),
                    )
                  : 100;
              const isCopied = copiedId === student.id;

              return (
                <div
                  key={student.id}
                  className="px-4 sm:px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{student.name}</span>
                        <span className="text-xs text-slate-500">
                          {student.level}
                          {student.contact ? ` · ${student.contact}` : ''}
                        </span>
                        {isDepleted ? (
                          <span className="text-xs font-medium text-rose-700">· 需立即续费</span>
                        ) : isLow ? (
                          <span className="text-xs font-medium text-amber-700">
                            · 低于 {student.lowLessonThreshold} 节阈值
                          </span>
                        ) : null}
                      </div>

                      <div className="lg:hidden text-right font-mono-tabular shrink-0">
                        <span
                          className={`text-base font-semibold ${
                            isDepleted
                              ? 'text-rose-700'
                              : isLow
                              ? 'text-amber-700'
                              : 'text-teal-700'
                          }`}
                        >
                          剩 {remaining} 节
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 max-w-md">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isDepleted
                              ? 'bg-rose-600'
                              : isLow
                              ? 'bg-amber-500'
                              : 'bg-teal-600'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono-tabular text-slate-600 whitespace-nowrap">
                        已上 {student.completedLessons} / 总 {student.purchasedLessons} 节
                      </span>
                    </div>

                    <div className="text-xs text-slate-500">
                      当前排课待上：<span className="font-mono-tabular">{pendingScheduled}</span> 节
                      {pendingScheduled > remaining && (
                        <span className="text-rose-700 ml-1.5">
                          （待上课次已超过结余，建议确认续费）
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 lg:flex items-center gap-2.5 lg:gap-4 shrink-0">
                    <div className="hidden lg:block text-right font-mono-tabular pr-2">
                      <div className="text-xs text-slate-500">剩余课时</div>
                      <div
                        className={`text-lg font-semibold ${
                          isDepleted
                            ? 'text-rose-700'
                            : isLow
                            ? 'text-amber-700'
                            : 'text-teal-700'
                        }`}
                      >
                        {remaining} 节
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopy(student)}
                      className="min-h-[44px] lg:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-xl lg:rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-teal-700" />
                          已复制提醒
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          复制微信提醒
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onTopUpStudent(student)}
                      className="min-h-[44px] lg:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 rounded-xl lg:rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      续费加课
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
