import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { X, Download, Upload, FileSpreadsheet, Trash2 } from 'lucide-react';
import { LESSON_DURATIONS, StudioDatabase, StudioSettings, VALIDATION_LIMITS } from '../types/studio';
import {
  downloadStudentImportTemplateXlsx,
  exportStudioWorkbookXlsx,
} from '../lib/excelService';

interface SettingsModalProps {
  database: StudioDatabase;
  settings: StudioSettings;
  onClose: () => void;
  onSaveSettings: (input: {
    studioName: string;
    teacherName: string;
    startHour: number;
    endHour: number;
    defaultDuration: number;
  }) => void;
  onImportExcelFile: (file: File) => void;
  onResetEmpty: () => void;
}

export function SettingsModal({
  database,
  settings,
  onClose,
  onSaveSettings,
  onImportExcelFile,
  onResetEmpty,
}: SettingsModalProps) {
  const [studioName, setStudioName] = useState(settings.studioName);
  const [teacherName, setTeacherName] = useState(settings.teacherName);
  const [startHour, setStartHour] = useState(settings.startHour);
  const [endHour, setEndHour] = useState(settings.endHour);
  const [defaultDuration, setDefaultDuration] = useState(settings.defaultDuration);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (endHour <= startHour) {
      setErrorMsg('结束营业时间必须晚于开始时间。');
      return;
    }
    onSaveSettings({
      studioName,
      teacherName,
      startHour,
      endHour,
      defaultDuration,
    });
    onClose();
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onImportExcelFile(file);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-lg overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200 shrink-0">
          <h2 id="settings-modal-title" className="text-base font-semibold text-slate-900">
            工作室设置与 Excel 数据管理
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="关闭弹窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">琴房 / 工作室名称</label>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.STUDIO_NAME_MAX}
                value={studioName}
                onChange={(e) => setStudioName(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">授课教师称呼</label>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.TEACHER_NAME_MAX}
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">最早排课</label>
                <select
                  value={startHour}
                  onChange={(e) => setStartHour(Number(e.target.value))}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg bg-white font-mono-tabular"
                >
                  {[7, 8, 9, 10, 11, 12, 13, 14].map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}:00
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">最晚结束</label>
                <select
                  value={endHour}
                  onChange={(e) => setEndHour(Number(e.target.value))}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg bg-white font-mono-tabular"
                >
                  {[18, 19, 20, 21, 22, 23].map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}:00
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">默认时长</label>
                <select
                  value={defaultDuration}
                  onChange={(e) => setDefaultDuration(Number(e.target.value))}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm border border-slate-300 rounded-xl sm:rounded-lg bg-white font-mono-tabular"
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

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Excel (.xlsx) 数据导入与导出</h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                数据默认保存在当前手机或电脑浏览器本地。导出为 Excel 工作簿可在微信/文件传输助手备份，或在其他设备导入恢复。
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => exportStudioWorkbookXlsx(database)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-xl sm:rounded-lg hover:bg-teal-100 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                导出全部数据 (.xlsx)
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                导入 Excel 恢复 / 批量录入
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={downloadStudentImportTemplateXlsx}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl sm:rounded-lg cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                下载学员导入空白模板
              </button>

              {confirmClear ? (
                <button
                  type="button"
                  onClick={() => {
                    onResetEmpty();
                    onClose();
                  }}
                  className="min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-rose-600 rounded-xl sm:rounded-lg hover:bg-rose-700 cursor-pointer"
                >
                  确认清空本地全部数据
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-xl sm:rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  清空为空白工作室
                </button>
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 sm:flex justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="min-h-[44px] sm:min-h-0 px-5 py-2 text-sm font-medium text-white bg-teal-700 rounded-xl sm:rounded-lg hover:bg-teal-800 cursor-pointer"
            >
              保存设置
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
