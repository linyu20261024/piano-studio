import { useMemo, useState } from 'react';
import { Download, Search, CheckCircle2, ArrowRightLeft } from 'lucide-react';
import { Lesson, RescheduleLog, Student } from '../types/studio';
import { DAY_LABELS, formatEndTime } from '../lib/scheduleEngine';
import { exportCompletedLessonsXlsx } from '../lib/excelService';

interface RecordsViewProps {
  students: Student[];
  lessons: Lesson[];
  rescheduleLogs: RescheduleLog[];
  onSelectLesson: (lesson: Lesson) => void;
}

type RecordsTab = 'completed' | 'reschedules';

export function RecordsView({
  students,
  lessons,
  rescheduleLogs,
  onSelectLesson,
}: RecordsViewProps) {
  const [tab, setTab] = useState<RecordsTab>('completed');
  const [studentFilter, setStudentFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('');
  const [search, setSearch] = useState('');

  const lessonById = useMemo(() => new Map(lessons.map((l) => [l.id, l])), [lessons]);

  const completedLessons = useMemo(() => {
    return lessons
      .filter((l) => l.status === 'completed')
      .filter((l) => (studentFilter === 'all' ? true : l.studentId === studentFilter))
      .filter((l) => (monthFilter ? l.lessonDate.startsWith(monthFilter) : true))
      .filter((l) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          l.studentName.toLowerCase().includes(q) ||
          l.pieceOrFocus.toLowerCase().includes(q) ||
          l.teacherFeedback.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => `${b.lessonDate}${b.startTime}`.localeCompare(`${a.lessonDate}${a.startTime}`));
  }, [lessons, studentFilter, monthFilter, search]);

  const filteredLogs = useMemo(() => {
    return rescheduleLogs
      .filter((log) => (studentFilter === 'all' ? true : log.studentId === studentFilter))
      .filter((log) => (monthFilter ? log.fromDate.startsWith(monthFilter) : true))
      .filter((log) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          log.studentName.toLowerCase().includes(q) ||
          log.reason.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => `${b.fromDate}${b.fromTime}`.localeCompare(`${a.fromDate}${a.fromTime}`));
  }, [rescheduleLogs, studentFilter, monthFilter, search]);

  const totalCompletedMinutes = useMemo(
    () => completedLessons.reduce((acc, l) => acc + l.durationMinutes, 0),
    [completedLessons],
  );

  const actionLabels: Record<RescheduleLog['actionType'], string> = {
    reschedule: '调课改期',
    makeup: '另约补课',
    cancel_free: '请假不扣课',
    cancel_deduct: '缺勤扣 1 课',
  };

  const sourceLabels: Record<Lesson['source'], string> = {
    preferred: '自选时段',
    rescheduled: '调课转入',
    manual: '手动排课',
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="grid grid-cols-2 md:flex items-center gap-1 p-1 bg-slate-100 rounded-xl md:rounded-lg">
          <button
            type="button"
            onClick={() => setTab('completed')}
            className={`min-h-[40px] md:min-h-0 px-3.5 py-1.5 text-xs font-medium rounded-lg md:rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'completed'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            已上课记录 ({completedLessons.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('reschedules')}
            className={`min-h-[40px] md:min-h-0 px-3.5 py-1.5 text-xs font-medium rounded-lg md:rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'reschedules'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            调课与请假 ({filteredLogs.length})
          </button>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <select
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value)}
            className="min-h-[44px] md:min-h-0 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl md:rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
          >
            <option value="all">全部学员</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="min-h-[44px] md:min-h-0 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl md:rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
            aria-label="按月份筛选"
          />

          <div className="relative col-span-2 sm:col-span-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索曲目、评语或原因..."
              className="pl-8 pr-3 py-2 min-h-[44px] md:min-h-0 text-xs bg-white border border-slate-200 rounded-xl md:rounded-lg w-full sm:w-44 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
            />
          </div>

          {tab === 'completed' && completedLessons.length > 0 && (
            <button
              type="button"
              onClick={() => exportCompletedLessonsXlsx(completedLessons)}
              className="col-span-2 sm:col-span-1 min-h-[44px] md:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-xl md:rounded-lg hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              导出 Excel 台账
            </button>
          )}
        </div>
      </div>

      {tab === 'completed' ? (
        <div className="bg-white border border-slate-200 rounded-2xl md:rounded-xl overflow-hidden">
          <div className="px-4 md:px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium text-slate-800">已上课记录台账</span>
            <span className="font-mono-tabular">
              共 {completedLessons.length} 节 · {(totalCompletedMinutes / 60).toFixed(1)} 小时
            </span>
          </div>

          {completedLessons.length === 0 ? (
            <div className="py-12 px-6 text-center">
              <CheckCircle2 className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-800">暂无符合条件的已上课记录</p>
              <p className="text-xs text-slate-500 mt-1">
                在周课表中点击任意课程并选择「打卡已上课」，系统会自动沉淀到此处并扣减剩余课时。
              </p>
            </div>
          ) : (
            <>
              {/* MOBILE CARDS (< md) */}
              <div className="md:hidden divide-y divide-slate-100">
                {completedLessons.map((lesson) => (
                  <div key={lesson.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {lesson.studentName}
                        </div>
                        <div className="text-xs font-mono-tabular text-slate-500 mt-0.5">
                          {lesson.lessonDate} · {DAY_LABELS[lesson.dayOfWeek]} · {lesson.startTime}–
                          {formatEndTime(lesson.startTime, lesson.durationMinutes)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectLesson(lesson)}
                        className="min-h-[36px] px-2.5 text-xs text-slate-600 bg-slate-100 rounded-lg shrink-0 cursor-pointer"
                      >
                        详情/撤回
                      </button>
                    </div>
                    <div className="text-xs text-slate-500">
                      来源：{sourceLabels[lesson.source]}
                      {lesson.rescheduledFromLabel && (
                        <span className="text-amber-700 font-mono-tabular">
                          {' '}
                          · 原定 {lesson.rescheduledFromLabel}
                        </span>
                      )}
                    </div>
                    {(lesson.pieceOrFocus || lesson.teacherFeedback) && (
                      <div className="text-xs text-slate-700 bg-slate-50 rounded-xl p-2.5 space-y-1">
                        {lesson.pieceOrFocus && <div>曲目：{lesson.pieceOrFocus}</div>}
                        {lesson.teacherFeedback && (
                          <div className="text-slate-500">评语：{lesson.teacherFeedback}</div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* DESKTOP TABLE (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-white">
                      <th className="py-3 px-4">上课日期与时段</th>
                      <th className="py-3 px-4">学员</th>
                      <th className="py-3 px-4">排课来源</th>
                      <th className="py-3 px-4">曲目与课堂重点</th>
                      <th className="py-3 px-4">课后评语</th>
                      <th className="py-3 px-4 text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {completedLessons.map((lesson) => (
                      <tr key={lesson.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono-tabular whitespace-nowrap">
                          <div className="text-slate-900 font-medium">
                            {lesson.lessonDate} · {DAY_LABELS[lesson.dayOfWeek]}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {lesson.startTime}–
                            {formatEndTime(lesson.startTime, lesson.durationMinutes)}（
                            {lesson.durationMinutes} 分钟）
                          </div>
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {lesson.studentName}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          <div>{sourceLabels[lesson.source]}</div>
                          {lesson.rescheduledFromLabel && (
                            <div className="text-amber-700 font-mono-tabular mt-0.5">
                              原定 {lesson.rescheduledFromLabel}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 max-w-xs">
                          {lesson.pieceOrFocus || '—'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 max-w-sm">
                          {lesson.teacherFeedback || '—'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectLesson(lesson)}
                            className="text-xs text-slate-500 hover:text-teal-800 hover:underline cursor-pointer"
                          >
                            查看 / 撤回
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl md:rounded-xl overflow-hidden">
          <div className="px-4 md:px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium text-slate-800">调课与请假变更记录</span>
            <span className="font-mono-tabular">共 {filteredLogs.length} 条记录</span>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="py-12 px-6 text-center">
              <ArrowRightLeft className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-800">暂无调课或请假记录</p>
              <p className="text-xs text-slate-500 mt-1">
                当学员需要临时改期或请假时，在周课表点击对应课次进行「调课改期」即可自动留痕。
              </p>
            </div>
          ) : (
            <>
              {/* MOBILE CARDS (< md) */}
              <div className="md:hidden divide-y divide-slate-100">
                {filteredLogs.map((log) => {
                  const linkedNewLesson = log.newLessonId
                    ? lessonById.get(log.newLessonId)
                    : null;
                  let followStatus = '—';
                  if (linkedNewLesson) {
                    if (linkedNewLesson.status === 'completed') followStatus = '调课后已完成上课';
                    else if (linkedNewLesson.status === 'scheduled') followStatus = '待上课';
                    else if (linkedNewLesson.status === 'rescheduled') followStatus = '再次调出';
                    else if (linkedNewLesson.status === 'cancelled') followStatus = '已取消';
                  }

                  return (
                    <div key={log.id} className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-semibold text-slate-900">
                            {log.studentName}
                          </span>
                          <span
                            className={`text-xs ml-2 ${
                              log.actionType === 'cancel_deduct'
                                ? 'text-rose-700 font-medium'
                                : log.actionType === 'cancel_free'
                                ? 'text-slate-500'
                                : 'text-amber-700 font-medium'
                            }`}
                          >
                            · {actionLabels[log.actionType]}
                          </span>
                        </div>
                        {linkedNewLesson && linkedNewLesson.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => onSelectLesson(linkedNewLesson)}
                            className="min-h-[36px] px-3 text-xs font-medium text-teal-800 bg-teal-50 rounded-lg cursor-pointer"
                          >
                            打卡 / 办理
                          </button>
                        )}
                      </div>

                      <div className="text-xs font-mono-tabular text-slate-600">
                        原定：{log.fromDate} {log.fromTime}
                        {log.toDate ? ` → 调至：${log.toDate} ${log.toTime}` : ''}
                      </div>

                      <div className="text-xs text-slate-500">
                        原因：{log.reason}
                        {followStatus !== '—' && ` · 状态：${followStatus}`}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* DESKTOP TABLE (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-white">
                      <th className="py-3 px-4">学员</th>
                      <th className="py-3 px-4">变更类型</th>
                      <th className="py-3 px-4">原定时间</th>
                      <th className="py-3 px-4">调整后时间</th>
                      <th className="py-3 px-4">新课次状态</th>
                      <th className="py-3 px-4">原因说明</th>
                      <th className="py-3 px-4 text-right">课时变动 / 操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredLogs.map((log) => {
                      const linkedNewLesson = log.newLessonId
                        ? lessonById.get(log.newLessonId)
                        : null;
                      let followStatus = '—';
                      if (linkedNewLesson) {
                        if (linkedNewLesson.status === 'completed') followStatus = '调课后已完成上课';
                        else if (linkedNewLesson.status === 'scheduled') followStatus = '待上课';
                        else if (linkedNewLesson.status === 'rescheduled') followStatus = '再次调出';
                        else if (linkedNewLesson.status === 'cancelled') followStatus = '已取消';
                      }

                      return (
                        <tr key={log.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                            {log.studentName}
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            <span
                              className={
                                log.actionType === 'cancel_deduct'
                                  ? 'text-rose-700 font-medium'
                                  : log.actionType === 'cancel_free'
                                  ? 'text-slate-600'
                                  : 'text-amber-700 font-medium'
                              }
                            >
                              {actionLabels[log.actionType]}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs font-mono-tabular text-slate-600 whitespace-nowrap">
                            {log.fromDate} {log.fromTime}
                          </td>
                          <td className="py-3 px-4 text-xs font-mono-tabular text-slate-900 whitespace-nowrap">
                            {log.toDate ? `${log.toDate} ${log.toTime}` : '—'}
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            <span
                              className={
                                linkedNewLesson?.status === 'completed'
                                  ? 'text-emerald-700 font-medium'
                                  : 'text-slate-600'
                              }
                            >
                              {followStatus}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                            {log.reason}
                          </td>
                          <td className="py-3 px-4 text-right text-xs font-mono-tabular whitespace-nowrap">
                            {linkedNewLesson && linkedNewLesson.status === 'scheduled' ? (
                              <button
                                type="button"
                                onClick={() => onSelectLesson(linkedNewLesson)}
                                className="text-teal-700 hover:underline font-sans font-medium cursor-pointer"
                              >
                                打卡 / 办理
                              </button>
                            ) : log.creditDelta === 0 ? (
                              <span className="text-slate-400">0</span>
                            ) : (
                              <span className="text-rose-700 font-semibold">
                                {log.creditDelta} 节
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
