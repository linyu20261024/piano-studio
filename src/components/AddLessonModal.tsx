import { useMemo, useState, type FormEvent } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { LESSON_DURATIONS, Lesson, Student, VALIDATION_LIMITS } from '../types/studio';
import {
  addDays,
  findTimeConflict,
  formatDateISO,
  formatEndTime,
  formatSlotCodeLabel,
  generateTimeOptions,
  getDayOfWeekFromDateStr,
  getMondayOfWeek,
  parseISODateLocal,
  parseSlotCode,
} from '../lib/scheduleEngine';

interface AddLessonModalProps {
  students: Student[];
  allLessons: Lesson[];
  initialDate: string;
  initialTime: string;
  startHour: number;
  endHour: number;
  onClose: () => void;
  onAddLesson: (
    student: Student,
    input: {
      lessonDate: string;
      startTime: string;
      durationMinutes: number;
      pieceOrFocus: string;
      source: 'preferred' | 'manual';
    },
  ) => void;
}

export function AddLessonModal({
  students,
  allLessons,
  initialDate,
  initialTime,
  startHour,
  endHour,
  onClose,
  onAddLesson,
}: AddLessonModalProps) {
  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'active'),
    [students],
  );
  const [studentId, setStudentId] = useState(activeStudents[0]?.id || students[0]?.id || '');
  const selectedStudent = students.find((s) => s.id === studentId) || null;

  const [lessonDate, setLessonDate] = useState(initialDate);
  const [startTime, setStartTime] = useState(initialTime);
  const [durationMinutes, setDurationMinutes] = useState<number>(
    selectedStudent?.lessonDuration || 45,
  );
  const [pieceOrFocus, setPieceOrFocus] = useState(selectedStudent?.notes || '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const timeOptions = useMemo(() => generateTimeOptions(startHour, endHour, 30), [startHour, endHour]);

  const handleStudentChange = (newId: string) => {
    setStudentId(newId);
    const stu = students.find((s) => s.id === newId);
    if (stu) {
      setDurationMinutes(stu.lessonDuration);
      setPieceOrFocus(stu.notes || '');
    }
  };

  const applyPreferredSlot = (slotCode: string) => {
    const parsed = parseSlotCode(slotCode);
    if (!parsed) return;
    const baseMonday = getMondayOfWeek(parseISODateLocal(lessonDate));
    const targetDate = formatDateISO(addDays(baseMonday, parsed.dayOfWeek - 1));
    setLessonDate(targetDate);
    setStartTime(parsed.startTime);
  };

  const conflict = useMemo(
    () => findTimeConflict(lessonDate, startTime, durationMinutes, allLessons),
    [lessonDate, startTime, durationMinutes, allLessons],
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) {
      setErrorMsg('请先添加学员后再排课。');
      return;
    }
    if (conflict) {
      setErrorMsg(
        `该时间与「${conflict.studentName}」（${conflict.startTime}–${formatEndTime(
          conflict.startTime,
          conflict.durationMinutes,
        )}）重叠，请换一个时段。`,
      );
      return;
    }

    const slotCode = `${getDayOfWeekFromDateStr(lessonDate)}-${startTime}`;
    const isPreferred = selectedStudent.preferredSlots.includes(slotCode);
    onAddLesson(selectedStudent, {
      lessonDate,
      startTime,
      durationMinutes,
      pieceOrFocus,
      source: isPreferred ? 'preferred' : 'manual',
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-lesson-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 shrink-0">
          <h2 id="add-lesson-title" className="text-base font-semibold text-slate-900">
            手动排课 / 临时加课
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="关闭弹窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">选择学员</label>
            <select
              value={studentId}
              onChange={(e) => handleStudentChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}（{s.level} · 剩余 {s.purchasedLessons - s.completedLessons} 节）
                </option>
              ))}
            </select>
          </div>

          {selectedStudent && selectedStudent.preferredSlots.length > 0 && (
            <div>
              <span className="block text-xs font-medium text-slate-500 mb-1.5">
                快速套用该学员本周自选时段：
              </span>
              <div className="flex flex-wrap gap-2">
                {selectedStudent.preferredSlots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => applyPreferredSlot(slot)}
                    className="min-h-[38px] px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {formatSlotCodeLabel(slot)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">上课日期</label>
              <input
                type="date"
                required
                value={lessonDate}
                onChange={(e) => setLessonDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>

            <div className="grid grid-cols-2 sm:contents gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">开始时间</label>
                <select
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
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
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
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
            <label className="block text-xs font-medium text-slate-700 mb-1.5">曲目与课程重点</label>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.PIECE_FOCUS_MAX}
              value={pieceOrFocus}
              onChange={(e) => setPieceOrFocus(e.target.value)}
              placeholder="例如：音阶练习、新曲视奏"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
            />
          </div>

          {conflict && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                时段冲突提醒：当前日期该时段已有「{conflict.studentName}」的课程（
                {conflict.startTime}–{formatEndTime(conflict.startTime, conflict.durationMinutes)}）。
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={!!conflict || !selectedStudent}
              className="flex-1 sm:flex-none min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
            >
              确认排课
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
