import { useMemo, useState, type FormEvent } from 'react';
import {
  X,
  CheckCircle2,
  CalendarClock,
  Ban,
  Trash2,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import { LESSON_DURATIONS, Lesson, Student, VALIDATION_LIMITS } from '../types/studio';
import {
  DAY_LABELS,
  findTimeConflict,
  formatEndTime,
  generateTimeOptions,
} from '../lib/scheduleEngine';

interface LessonActionModalProps {
  lesson: Lesson;
  student: Student | null;
  allLessons: Lesson[];
  startHour: number;
  endHour: number;
  onClose: () => void;
  onCompleteLesson: (lesson: Lesson, pieceOrFocus: string, teacherFeedback: string) => void;
  onRevertCompleted: (lesson: Lesson) => void;
  onRescheduleLesson: (
    lesson: Lesson,
    input: {
      newDate: string;
      newStartTime: string;
      newDuration: number;
      reason: string;
      actionType: 'reschedule' | 'makeup';
    },
  ) => void;
  onCancelLesson: (lesson: Lesson, input: { deductCredit: boolean; reason: string }) => void;
  onDeleteLesson: (lesson: Lesson) => void;
}

type ActionTab = 'complete' | 'reschedule' | 'cancel';

export function LessonActionModal({
  lesson,
  student,
  allLessons,
  startHour,
  endHour,
  onClose,
  onCompleteLesson,
  onRevertCompleted,
  onRescheduleLesson,
  onCancelLesson,
  onDeleteLesson,
}: LessonActionModalProps) {
  const [tab, setTab] = useState<ActionTab>('complete');

  const [pieceOrFocus, setPieceOrFocus] = useState(lesson.pieceOrFocus || '');
  const [teacherFeedback, setTeacherFeedback] = useState(lesson.teacherFeedback || '');

  const [newDate, setNewDate] = useState(lesson.lessonDate);
  const [newTime, setNewTime] = useState(lesson.startTime);
  const [newDuration, setNewDuration] = useState(lesson.durationMinutes);
  const [rescheduleType, setRescheduleType] = useState<'reschedule' | 'makeup'>('reschedule');
  const [rescheduleReason, setRescheduleReason] = useState('');

  const [deductCredit, setDeductCredit] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const timeOptions = useMemo(() => generateTimeOptions(startHour, endHour, 30), [startHour, endHour]);

  const rescheduleConflict = useMemo(() => {
    if (tab !== 'reschedule') return null;
    return findTimeConflict(newDate, newTime, newDuration, allLessons, lesson.id);
  }, [tab, newDate, newTime, newDuration, allLessons, lesson.id]);

  const remainingAfter = student
    ? student.purchasedLessons - student.completedLessons - 1
    : null;

  const isTerminal = lesson.status !== 'scheduled';

  const handleComplete = (e: FormEvent) => {
    e.preventDefault();
    onCompleteLesson(lesson, pieceOrFocus, teacherFeedback);
    onClose();
  };

  const handleReschedule = (e: FormEvent) => {
    e.preventDefault();
    if (rescheduleConflict) {
      setErrorMsg('目标时段已有其他课程，请另选空闲时段。');
      return;
    }
    if (newDate === lesson.lessonDate && newTime === lesson.startTime) {
      setErrorMsg('调课后的日期与时间不能与原课程完全相同。');
      return;
    }
    onRescheduleLesson(lesson, {
      newDate,
      newStartTime: newTime,
      newDuration,
      reason: rescheduleReason.trim() || '双方协商调课',
      actionType: rescheduleType,
    });
    onClose();
  };

  const handleCancel = (e: FormEvent) => {
    e.preventDefault();
    onCancelLesson(lesson, {
      deductCredit,
      reason: cancelReason.trim() || (deductCredit ? '临时缺勤按规则扣课' : '提前请假保留课时'),
    });
    onClose();
  };

  const statusText: Record<Lesson['status'], string> = {
    scheduled: '待上课',
    completed: '已上课',
    rescheduled: '已调课转出',
    cancelled: '已请假取消',
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lesson-action-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between px-5 sm:px-6 py-4 border-b border-slate-200 shrink-0">
          <div className="min-w-0 pr-2">
            <h2 id="lesson-action-title" className="text-base font-semibold text-slate-900 truncate">
              {lesson.studentName} · {DAY_LABELS[lesson.dayOfWeek]} {lesson.lessonDate}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono-tabular">
              {lesson.startTime}–{formatEndTime(lesson.startTime, lesson.durationMinutes)}（
              {lesson.durationMinutes} 分钟） · {statusText[lesson.status]}
              {lesson.rescheduledFromLabel && ` · 原定 ${lesson.rescheduledFromLabel} 调入`}
              {lesson.rescheduledToLabel && ` · 已调至 ${lesson.rescheduledToLabel}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="关闭弹窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isTerminal ? (
          <div className="px-5 sm:px-6 py-5 space-y-4 overflow-y-auto">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl sm:rounded-lg text-sm space-y-2">
              <div className="font-medium text-slate-900">
                当前课次状态：{statusText[lesson.status]}
              </div>
              {lesson.pieceOrFocus && (
                <div className="text-xs text-slate-600">曲目与重点：{lesson.pieceOrFocus}</div>
              )}
              {lesson.teacherFeedback && (
                <div className="text-xs text-slate-600">评语 / 说明：{lesson.teacherFeedback}</div>
              )}
              {lesson.rescheduledToLabel && (
                <div className="text-xs text-amber-800">
                  已于课表中转至新时段：{lesson.rescheduledToLabel}
                </div>
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2">
              {lesson.status === 'completed' ? (
                <button
                  type="button"
                  onClick={() => {
                    onRevertCompleted(lesson);
                    onClose();
                  }}
                  className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  撤回误打卡（退回 1 课时）
                </button>
              ) : (
                <span className="text-xs text-slate-400 text-center sm:text-left">
                  已调出或已取消的记录保留在台账中
                </span>
              )}
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                关闭
              </button>
            </div>
          </div>
        ) : (
          <div className="px-5 sm:px-6 py-5 space-y-5 overflow-y-auto">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl sm:rounded-lg">
              <button
                type="button"
                onClick={() => setTab('complete')}
                className={`min-h-[40px] flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded-lg sm:rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'complete'
                    ? 'bg-white text-teal-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                打卡已上课
              </button>
              <button
                type="button"
                onClick={() => setTab('reschedule')}
                className={`min-h-[40px] flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded-lg sm:rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'reschedule'
                    ? 'bg-white text-amber-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5" />
                调课改期
              </button>
              <button
                type="button"
                onClick={() => setTab('cancel')}
                className={`min-h-[40px] flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded-lg sm:rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'cancel'
                    ? 'bg-white text-rose-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Ban className="w-3.5 h-3.5" />
                请假停课
              </button>
            </div>

            {tab === 'complete' && (
              <form onSubmit={handleComplete} className="space-y-4">
                {student && (
                  <div className="p-3 bg-teal-50/70 border border-teal-200 rounded-xl sm:rounded-lg text-xs text-teal-900 flex items-center justify-between">
                    <span>
                      当前剩余{' '}
                      <strong className="font-mono-tabular">
                        {student.purchasedLessons - student.completedLessons}
                      </strong>{' '}
                      节，打卡后剩余{' '}
                      <strong className="font-mono-tabular">{remainingAfter}</strong> 节
                    </span>
                    {remainingAfter !== null && remainingAfter <= student.lowLessonThreshold && (
                      <span className="text-amber-800 font-medium">将触发预警</span>
                    )}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    本节曲目与教学重点
                  </label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.PIECE_FOCUS_MAX}
                    value={pieceOrFocus}
                    onChange={(e) => setPieceOrFocus(e.target.value)}
                    placeholder="例如：哈农第12条 + 小步舞曲第一段"
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    课后评语与回家练琴作业
                  </label>
                  <textarea
                    rows={3}
                    maxLength={VALIDATION_LIMITS.FEEDBACK_MAX}
                    value={teacherFeedback}
                    onChange={(e) => setTeacherFeedback(e.target.value)}
                    placeholder="记录本节课表现、手型/节奏问题及本周练琴要求..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                  />
                </div>
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-200">
                  {confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteLesson(lesson);
                        onClose();
                      }}
                      className="min-h-[44px] sm:min-h-0 px-3 py-2 text-xs font-medium text-white bg-rose-600 rounded-xl sm:rounded-lg hover:bg-rose-700 cursor-pointer"
                    >
                      确认移除此排课
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1 text-xs text-slate-400 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      删除此排课
                    </button>
                  )}
                  <button
                    type="submit"
                    className="min-h-[44px] sm:min-h-0 px-5 py-2 text-sm font-medium text-white bg-teal-700 rounded-xl sm:rounded-lg hover:bg-teal-800 cursor-pointer"
                  >
                    确认已上课（扣 1 课时）
                  </button>
                </div>
              </form>
            )}

            {tab === 'reschedule' && (
              <form onSubmit={handleReschedule} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">新上课日期</label>
                    <input
                      type="date"
                      required
                      value={newDate}
                      onChange={(e) => setNewDate(e.target.value)}
                      className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:col-span-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">新开始时间</label>
                      <select
                        value={newTime}
                        onChange={(e) => setNewTime(e.target.value)}
                        className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg bg-white font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                      >
                        {timeOptions.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">时长</label>
                      <select
                        value={newDuration}
                        onChange={(e) => setNewDuration(Number(e.target.value))}
                        className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg bg-white font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                      >
                        {LESSON_DURATIONS.map((d) => (
                          <option key={d} value={d}>
                            {d} 分钟
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">变更类型</label>
                  <div className="flex items-center gap-6 text-sm py-1">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="rescheduleType"
                        checked={rescheduleType === 'reschedule'}
                        onChange={() => setRescheduleType('reschedule')}
                        className="text-teal-700"
                      />
                      <span>常规调课改期</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="rescheduleType"
                        checked={rescheduleType === 'makeup'}
                        onChange={() => setRescheduleType('makeup')}
                        className="text-teal-700"
                      />
                      <span>另约补课</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">调课原因说明</label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.REASON_MAX}
                    value={rescheduleReason}
                    onChange={(e) => setRescheduleReason(e.target.value)}
                    placeholder="例如：学员学校活动冲突，家长申请调至周六"
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                  />
                </div>

                {rescheduleConflict && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>
                      目标时段与「{rescheduleConflict.studentName}」（{rescheduleConflict.startTime}–
                      {formatEndTime(rescheduleConflict.startTime, rescheduleConflict.durationMinutes)}
                      ）时间重叠。
                    </span>
                  </div>
                )}

                {errorMsg && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:flex justify-end gap-3 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={!!rescheduleConflict}
                    className="min-h-[44px] sm:min-h-0 px-5 py-2 text-sm font-medium text-white bg-amber-700 rounded-xl sm:rounded-lg hover:bg-amber-800 disabled:opacity-60 cursor-pointer"
                  >
                    确认调课
                  </button>
                </div>
              </form>
            )}

            {tab === 'cancel' && (
              <form onSubmit={handleCancel} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-2">课时扣除规则</label>
                  <div className="space-y-2 text-sm">
                    <label className="flex items-start gap-2.5 p-3 border border-slate-200 rounded-xl sm:rounded-lg cursor-pointer hover:bg-slate-50">
                      <input
                        type="radio"
                        name="deduct"
                        checked={!deductCredit}
                        onChange={() => setDeductCredit(false)}
                        className="mt-0.5 text-teal-700"
                      />
                      <div>
                        <div className="font-medium text-slate-900">正常请假（不扣课时）</div>
                        <div className="text-xs text-slate-500">保留学员剩余课时，仅作停课记录</div>
                      </div>
                    </label>
                    <label className="flex items-start gap-2.5 p-3 border border-slate-200 rounded-xl sm:rounded-lg cursor-pointer hover:bg-slate-50">
                      <input
                        type="radio"
                        name="deduct"
                        checked={deductCredit}
                        onChange={() => setDeductCredit(true)}
                        className="mt-0.5 text-rose-700"
                      />
                      <div>
                        <div className="font-medium text-slate-900">临时爽约 / 逾期取消（扣 1 课时）</div>
                        <div className="text-xs text-slate-500">按琴房约定扣除 1 节课时并记录原因</div>
                      </div>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">请假/停课说明</label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.REASON_MAX}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="例如：感冒发烧请假一次"
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                  />
                </div>

                <div className="grid grid-cols-2 sm:flex justify-end gap-3 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] sm:min-h-0 px-5 py-2 text-sm font-medium text-white bg-rose-700 rounded-xl sm:rounded-lg hover:bg-rose-800 cursor-pointer"
                  >
                    确认请假记录
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
