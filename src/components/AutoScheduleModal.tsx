import { useMemo, useState } from 'react';
import { X, Wand2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Lesson, ScheduleProposalItem, Student } from '../types/studio';
import {
  DAY_LABELS,
  formatEndTime,
  formatSlotCodeLabel,
  generateWeeklyScheduleProposal,
  getWeekDays,
} from '../lib/scheduleEngine';

interface AutoScheduleModalProps {
  mondayDate: Date;
  students: Student[];
  weekLessons: Lesson[];
  startHour: number;
  endHour: number;
  onClose: () => void;
  onCommit: (items: ScheduleProposalItem[]) => void;
}

export function AutoScheduleModal({
  mondayDate,
  students,
  weekLessons,
  startHour,
  endHour,
  onClose,
  onCommit,
}: AutoScheduleModalProps) {
  const initialProposal = useMemo(
    () => generateWeeklyScheduleProposal(students, weekLessons, mondayDate, startHour, endHour),
    [students, weekLessons, mondayDate, startHour, endHour],
  );

  const [items, setItems] = useState<ScheduleProposalItem[]>(initialProposal.placed);

  const weekDays = useMemo(() => getWeekDays(mondayDate), [mondayDate]);
  const weekRangeLabel = `${weekDays[0].shortDate} – ${weekDays[6].shortDate}`;

  const toggleItem = (tempId: string) => {
    setItems((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, selected: !item.selected } : item)),
    );
  };

  const selectedCount = items.filter((i) => i.selected).length;

  const handleCommit = () => {
    if (selectedCount === 0) return;
    onCommit(items);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auto-schedule-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-4 border-b border-slate-200 shrink-0">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <Wand2 className="w-4 h-4 text-teal-700 shrink-0 mt-1 sm:mt-0" />
            <div className="min-w-0">
              <h2 id="auto-schedule-title" className="text-base font-semibold text-slate-900">
                智能排课（{weekRangeLabel}）
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                优先满足可选时段较少的学员，自动避开本周已排课与时间重叠
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            aria-label="关闭弹窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
          {items.length === 0 && initialProposal.unplaced.length === 0 ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="w-8 h-8 text-teal-700 mx-auto mb-2.5" />
              <p className="text-sm font-medium text-slate-900">
                本周所有在读学员的课次已排满，无需新增排课
              </p>
              <p className="text-xs text-slate-500 mt-1">
                如需加课或调整，可直接点击周课表空白时段手动添加或点击已有课程调课。
              </p>
            </div>
          ) : (
            <>
              {items.length > 0 && (
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <h3 className="text-sm font-semibold text-slate-900">
                      待生成预览（{selectedCount} / {items.length} 节）
                    </h3>
                    <div className="flex items-center gap-3 text-xs shrink-0">
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.map((i) => ({ ...i, selected: true })))}
                        className="min-h-[36px] px-2 text-teal-700 hover:underline cursor-pointer"
                      >
                        全选
                      </button>
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.map((i) => ({ ...i, selected: false })))}
                        className="min-h-[36px] px-2 text-slate-500 hover:underline cursor-pointer"
                      >
                        全不选
                      </button>
                    </div>
                  </div>

                  <div className="border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-100">
                    {items.map((item) => (
                      <label
                        key={item.tempId}
                        className={`flex items-start sm:items-center justify-between gap-3 px-3.5 sm:px-4 py-3 text-sm cursor-pointer transition-colors ${
                          item.selected ? 'bg-white hover:bg-slate-50' : 'bg-slate-50/70 opacity-60'
                        }`}
                      >
                        <div className="flex items-start sm:items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={() => toggleItem(item.tempId)}
                            className="w-5 h-5 mt-0.5 sm:mt-0 rounded border-slate-300 text-teal-700 focus:ring-teal-600 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900">
                              {item.student.name}
                              <span className="text-xs font-normal text-slate-500 ml-1.5">
                                {item.student.level} · {item.durationMinutes}分钟
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              匹配：{formatSlotCodeLabel(item.slotCode)}
                              {item.student.preferredSlots.length > 1 &&
                                `（共 ${item.student.preferredSlots.length} 个备选）`}
                            </div>
                          </div>
                        </div>

                        <div className="text-right font-mono-tabular shrink-0">
                          <div className="text-xs font-semibold text-teal-800">
                            {DAY_LABELS[item.dayOfWeek]} {item.lessonDate.slice(5)}
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">
                            {item.startTime}–{formatEndTime(item.startTime, item.durationMinutes)}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {initialProposal.unplaced.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-amber-800 flex items-center gap-1.5 mb-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    未能自动排入的学员（{initialProposal.unplaced.length} 位）
                  </h3>
                  <div className="border border-amber-200 bg-amber-50/50 rounded-lg divide-y divide-amber-100">
                    {initialProposal.unplaced.map((u) => (
                      <div key={u.student.id} className="px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-4">
                        <div>
                          <span className="font-semibold text-slate-900 text-sm">{u.student.name}</span>
                          <span className="text-slate-500 ml-2">
                            本周需排 {u.neededCount} 节 · 已排 {u.placedCount} 节
                          </span>
                          <p className="text-amber-800 mt-1">{u.reason}</p>
                        </div>
                        <div className="sm:text-right text-slate-500 shrink-0 sm:max-w-[200px]">
                          {u.student.preferredSlots.length > 0
                            ? `自选：${u.student.preferredSlots.map(formatSlotCodeLabel).join('、')}`
                            : '未配置自选时段'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-4 sm:px-6 py-4 border-t border-slate-200 bg-slate-50/60 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-none min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            关闭
          </button>
          {items.length > 0 && (
            <button
              type="button"
              onClick={handleCommit}
              disabled={selectedCount === 0}
              className="flex-1 sm:flex-none min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              确认生成 {selectedCount} 节课程
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
