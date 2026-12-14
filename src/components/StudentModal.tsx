import { useMemo, useState, type FormEvent } from 'react';
import { X, Check } from 'lucide-react';
import {
  LESSON_DURATIONS,
  STUDENT_LEVELS,
  Student,
  StudentLevel,
  StudentStatus,
  VALIDATION_LIMITS,
} from '../types/studio';
import {
  DAY_SHORT_LABELS,
  STUDENT_PALETTE,
  formatSlotCodeLabel,
  generateTimeOptions,
} from '../lib/scheduleEngine';
import { StudentFormInput } from '../lib/studioService';

interface StudentModalProps {
  student: Student | null;
  startHour: number;
  endHour: number;
  defaultDuration: number;
  onClose: () => void;
  onSubmitStudent: (existingId: string | null, input: StudentFormInput) => void;
}

export function StudentModal({
  student,
  startHour,
  endHour,
  defaultDuration,
  onClose,
  onSubmitStudent,
}: StudentModalProps) {
  const [name, setName] = useState(student?.name || '');
  const [contact, setContact] = useState(student?.contact || '');
  const [level, setLevel] = useState<StudentLevel>(student?.level || '初级');
  const [lessonDuration, setLessonDuration] = useState<number>(student?.lessonDuration || defaultDuration);
  const [lessonsPerWeek, setLessonsPerWeek] = useState<number>(student?.lessonsPerWeek || 1);
  const [purchasedLessons, setPurchasedLessons] = useState<number>(student?.purchasedLessons ?? 20);
  const [lowLessonThreshold, setLowLessonThreshold] = useState<number>(student?.lowLessonThreshold ?? 3);
  const [preferredSlots, setPreferredSlots] = useState<string[]>(student?.preferredSlots || []);
  const [colorIndex, setColorIndex] = useState<number>(student?.colorIndex ?? Math.floor(Math.random() * 7));
  const [status, setStatus] = useState<StudentStatus>(student?.status || 'active');
  const [notes, setNotes] = useState(student?.notes || '');
  const [mobileDayTab, setMobileDayTab] = useState<number>(6); // Default Sat for quick mobile selection
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const timeOptions = useMemo(() => generateTimeOptions(startHour, endHour, 30), [startHour, endHour]);

  const toggleSlot = (day: number, time: string) => {
    const code = `${day}-${time}`;
    setErrorMsg(null);
    setPreferredSlots((prev) => {
      if (prev.includes(code)) {
        return prev.filter((item) => item !== code);
      }
      if (prev.length >= VALIDATION_LIMITS.PREFERRED_SLOTS_MAX) {
        setErrorMsg(`每位学员最多选择 ${VALIDATION_LIMITS.PREFERRED_SLOTS_MAX} 个自选时段。`);
        return prev;
      }
      return [...prev, code].sort();
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg('请输入学员姓名。');
      return;
    }

    onSubmitStudent(student ? student.id : null, {
      name: trimmedName,
      contact: contact.trim(),
      level,
      lessonDuration,
      lessonsPerWeek,
      purchasedLessons,
      lowLessonThreshold,
      preferredSlots,
      colorIndex,
      status,
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2 id="student-modal-title" className="text-base font-semibold text-slate-900">
              {student ? `编辑学员 · ${student.name}` : '新增钢琴学员与自选时段'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              配置单节时长、每周课次、课时包总量及周一至周日的自选可用时段
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="关闭弹窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                学员姓名 <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.STUDENT_NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="请输入学员姓名"
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                家长联系方式 / 备注
              </label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.CONTACT_MAX}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="例如：微信名或手机号"
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">钢琴程度</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as StudentLevel)}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              >
                {STUDENT_LEVELS.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">在读状态</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as StudentStatus)}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              >
                <option value="active">在读（参与排课）</option>
                <option value="paused">暂停停课</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">单节时长</label>
              <select
                value={lessonDuration}
                onChange={(e) => setLessonDuration(Number(e.target.value))}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg bg-white font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              >
                {LESSON_DURATIONS.map((dur) => (
                  <option key={dur} value={dur}>
                    {dur} 分钟
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">每周课次</label>
              <select
                value={lessonsPerWeek}
                onChange={(e) => setLessonsPerWeek(Number(e.target.value))}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg bg-white font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    每周 {n} 节
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">购买总课时</label>
              <input
                type="number"
                min={0}
                max={VALIDATION_LIMITS.MAX_PURCHASED_LESSONS}
                value={purchasedLessons}
                onChange={(e) => setPurchasedLessons(Math.max(0, Number(e.target.value)))}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">预警阈值</label>
              <input
                type="number"
                min={0}
                max={20}
                value={lowLessonThreshold}
                onChange={(e) => setLowLessonThreshold(Math.max(0, Number(e.target.value)))}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                教材曲目与教学重点备注
              </label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.NOTES_MAX}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="例如：当前教材曲目、考级进度或手型提醒"
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">课表色系标识</label>
              <div className="flex items-center gap-2 py-1">
                {STUDENT_PALETTE.map((pal, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setColorIndex(idx)}
                    className={`w-9 h-9 sm:w-7 sm:h-7 rounded-lg sm:rounded-md border flex items-center justify-center transition-transform cursor-pointer ${pal.bg} ${pal.border} ${
                      colorIndex === idx ? 'ring-2 ring-teal-700 ring-offset-1 scale-105' : ''
                    }`}
                    aria-label={`选择色系 ${idx + 1}`}
                  >
                    {colorIndex === idx && <Check className="w-3.5 h-3.5 text-slate-800" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  自选可用上课时段（最多 {VALIDATION_LIMITS.PREFERRED_SLOTS_MAX} 个）
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  已选{' '}
                  <span className="font-mono-tabular font-semibold text-teal-700">
                    {preferredSlots.length}
                  </span>{' '}
                  个时段
                  {preferredSlots.length > 0 && (
                    <>
                      {' · '}
                      {preferredSlots.map(formatSlotCodeLabel).join('、')}
                    </>
                  )}
                </p>
              </div>
              {preferredSlots.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPreferredSlots([])}
                  className="text-xs text-slate-500 hover:text-rose-700 underline underline-offset-2 cursor-pointer py-1"
                >
                  清空已选时段
                </button>
              )}
            </div>

            {/* MOBILE THUMB-FRIENDLY DAY + TIME BUTTONS (< md) */}
            <div className="md:hidden space-y-3">
              <div className="grid grid-cols-7 gap-1 bg-slate-100 p-1 rounded-xl">
                {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                  const dayCount = preferredSlots.filter((s) => s.startsWith(`${day}-`)).length;
                  const active = mobileDayTab === day;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setMobileDayTab(day)}
                      className={`min-h-[44px] flex flex-col items-center justify-center rounded-lg text-xs font-medium cursor-pointer ${
                        active ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      <span>周{DAY_SHORT_LABELS[day]}</span>
                      {dayCount > 0 && (
                        <span className="text-[10px] font-mono-tabular text-teal-700 font-semibold">
                          {dayCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto p-1">
                {timeOptions.map((time) => {
                  const code = `${mobileDayTab}-${time}`;
                  const active = preferredSlots.includes(code);
                  return (
                    <button
                      key={time}
                      type="button"
                      onClick={() => toggleSlot(mobileDayTab, time)}
                      className={`min-h-[44px] rounded-xl font-mono-tabular text-xs font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {time}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* DESKTOP 7-DAY MATRIX (>= md) */}
            <div className="hidden md:block border border-slate-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto max-h-64">
                <table className="w-full border-collapse text-xs">
                  <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 text-left font-medium text-slate-500 w-20 border-r border-slate-200">
                        开始时间
                      </th>
                      {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                        <th
                          key={day}
                          className="py-2 px-2 text-center font-medium text-slate-700 border-r last:border-r-0 border-slate-200"
                        >
                          周{DAY_SHORT_LABELS[day]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {timeOptions.map((time) => (
                      <tr key={time} className="hover:bg-slate-50/60">
                        <td className="py-1.5 px-3 font-mono-tabular text-slate-600 border-r border-slate-200 bg-slate-50/40">
                          {time}
                        </td>
                        {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                          const code = `${day}-${time}`;
                          const active = preferredSlots.includes(code);
                          return (
                            <td
                              key={day}
                              className="p-1 border-r last:border-r-0 border-slate-100 text-center"
                            >
                              <button
                                type="button"
                                onClick={() => toggleSlot(day, time)}
                                className={`w-full py-1.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-teal-700 text-white'
                                    : 'bg-white hover:bg-slate-100 text-slate-400 hover:text-slate-700'
                                }`}
                              >
                                {active ? '可选' : '·'}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 sm:flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="min-h-[44px] sm:min-h-0 px-5 py-2 text-sm font-medium text-white bg-teal-700 rounded-xl sm:rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {student ? '保存修改' : '确认添加学员'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
