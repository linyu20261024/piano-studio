import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { Student } from '../types/studio';

interface TopUpModalProps {
  student: Student;
  onClose: () => void;
  onTopUp: (student: Student, addLessons: number) => void;
}

export function TopUpModal({ student, onClose, onTopUp }: TopUpModalProps) {
  const [addCount, setAddCount] = useState(10);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currentRemaining = student.purchasedLessons - student.completedLessons;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (addCount <= 0) {
      setErrorMsg('加课数量需大于 0。');
      return;
    }
    onTopUp(student, addCount);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="topup-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200">
          <h2 id="topup-title" className="text-base font-semibold text-slate-900 truncate">
            学员续费加课 · {student.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="关闭弹窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-4 sm:px-6 py-5 space-y-4">
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 flex items-center justify-between font-mono-tabular">
            <span>当前剩余：{currentRemaining} 节</span>
            <span>续费后剩余：{currentRemaining + addCount} 节</span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">选择常用课时包</label>
            <div className="grid grid-cols-4 gap-2">
              {[10, 16, 20, 30].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAddCount(preset)}
                  className={`min-h-[44px] py-2 text-xs font-mono-tabular font-medium rounded-lg border transition-colors cursor-pointer ${
                    addCount === preset
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  +{preset} 节
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">自定义新增课时数</label>
            <input
              type="number"
              min={1}
              max={200}
              value={addCount}
              onChange={(e) => setAddCount(Math.max(1, Number(e.target.value)))}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
            />
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
              {errorMsg}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="flex-1 sm:flex-none min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 cursor-pointer"
            >
              确认增加 {addCount} 课时
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
