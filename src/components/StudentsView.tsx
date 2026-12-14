import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Coins,
  Clock,
  FileSpreadsheet,
  Upload,
  Download,
} from 'lucide-react';
import { Student } from '../types/studio';
import { STUDENT_PALETTE, formatSlotCodeLabel } from '../lib/scheduleEngine';
import { downloadStudentImportTemplateXlsx } from '../lib/excelService';

interface StudentsViewProps {
  students: Student[];
  onAddStudent: () => void;
  onEditStudent: (student: Student) => void;
  onTopUpStudent: (student: Student) => void;
  onDeleteStudent: (student: Student) => void;
  onExportExcel: () => void;
  onImportExcelFile: (file: File) => void;
}

type StudentFilter = 'all' | 'active' | 'low' | 'paused';

export function StudentsView({
  students,
  onAddStudent,
  onEditStudent,
  onTopUpStudent,
  onDeleteStudent,
  onExportExcel,
  onImportExcelFile,
}: StudentsViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StudentFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportExcelFile(file);
    }
    e.target.value = '';
  };

  const filtered = useMemo(() => {
    return students
      .filter((s) => {
        const remaining = s.purchasedLessons - s.completedLessons;
        if (filter === 'active' && s.status !== 'active') return false;
        if (filter === 'paused' && s.status !== 'paused') return false;
        if (filter === 'low' && (s.status !== 'active' || remaining > s.lowLessonThreshold)) return false;

        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const hit =
            s.name.toLowerCase().includes(q) ||
            s.level.toLowerCase().includes(q) ||
            s.notes.toLowerCase().includes(q) ||
            s.contact.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  }, [students, filter, search]);

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleFileChange}
        className="hidden"
      />

      {students.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl md:rounded-xl p-8 md:p-12 text-center max-w-2xl mx-auto my-4 md:my-8">
          <Clock className="w-8 h-8 text-teal-700 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900">还没有录入钢琴学员</h3>
          <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">
            您可以直接点击添加第一位学员并勾选自选时段，或下载空白 Excel 模板批量录入后一键导入。
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              onClick={onAddStudent}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-xl md:rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              添加第一位学员
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl md:rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              导入 Excel 表格
            </button>
            <button
              type="button"
              onClick={downloadStudentImportTemplateXlsx}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-600 bg-slate-100 rounded-xl md:rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              下载空白模板
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl md:rounded-lg overflow-x-auto">
              {(
                [
                  { id: 'all', label: `全部 (${students.length})` },
                  {
                    id: 'active',
                    label: `在读 (${students.filter((s) => s.status === 'active').length})`,
                  },
                  {
                    id: 'low',
                    label: `预警 (${
                      students.filter(
                        (s) =>
                          s.status === 'active' &&
                          s.purchasedLessons - s.completedLessons <= s.lowLessonThreshold,
                      ).length
                    })`,
                  },
                  {
                    id: 'paused',
                    label: `暂停 (${students.filter((s) => s.status === 'paused').length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[40px] md:min-h-0 px-3 py-1.5 text-xs font-medium rounded-lg md:rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索姓名、程度或曲目..."
                  className="pl-9 pr-3 py-2 min-h-[44px] md:min-h-0 text-sm bg-white border border-slate-200 rounded-xl md:rounded-lg w-full sm:w-48 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                />
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] md:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-xl md:rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="从 Excel 批量导入或恢复"
              >
                <Upload className="w-3.5 h-3.5" />
                导入 Excel
              </button>

              <button
                type="button"
                onClick={onExportExcel}
                className="min-h-[44px] md:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-xl md:rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="导出全量 Excel 工作簿 (.xlsx)"
              >
                <Download className="w-3.5 h-3.5" />
                导出 Excel
              </button>

              <button
                type="button"
                onClick={onAddStudent}
                className="min-h-[44px] md:min-h-0 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-xl md:rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                新增学员
              </button>
            </div>
          </div>

          {/* MOBILE CARD LIST (< md) */}
          <div className="md:hidden space-y-3">
            {filtered.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl py-10 text-center text-sm text-slate-500">
                当前筛选条件下没有匹配的学员。
              </div>
            ) : (
              filtered.map((student) => {
                const remaining = student.purchasedLessons - student.completedLessons;
                const isLow =
                  student.status === 'active' && remaining <= student.lowLessonThreshold;
                const isDepleted = remaining <= 0;
                const pal = STUDENT_PALETTE[student.colorIndex % STUDENT_PALETTE.length];

                return (
                  <div
                    key={student.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm mt-1.5 shrink-0"
                          style={{ backgroundColor: pal.dot }}
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                            <span>{student.name}</span>
                            {student.status === 'paused' && (
                              <span className="text-xs font-normal text-slate-400">· 已暂停</span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {student.level} · {student.lessonDuration}分钟/节 · 每周
                            {student.lessonsPerWeek}节
                          </div>
                          {student.contact && (
                            <div className="text-xs text-slate-400 mt-0.5">{student.contact}</div>
                          )}
                        </div>
                      </div>

                      <div className="text-right font-mono-tabular shrink-0">
                        <div
                          className={`text-base font-semibold ${
                            isDepleted
                              ? 'text-rose-700'
                              : isLow
                              ? 'text-amber-700'
                              : 'text-teal-700'
                          }`}
                        >
                          剩 {remaining} 节
                        </div>
                        <div className="text-[11px] text-slate-400">
                          已上 {student.completedLessons}/{student.purchasedLessons}
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3 py-2.5">
                      <span className="text-slate-400">自选时段：</span>
                      {student.preferredSlots.length > 0 ? (
                        <span>{student.preferredSlots.map(formatSlotCodeLabel).join(' · ')}</span>
                      ) : (
                        <span className="text-amber-700">尚未配置，点击下方编辑</span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onTopUpStudent(student)}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-xl cursor-pointer"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        续费
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditStudent(student)}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        编辑时段
                      </button>
                      {confirmDeleteId === student.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteStudent(student);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[44px] inline-flex items-center justify-center text-xs font-medium text-white bg-rose-600 rounded-xl cursor-pointer"
                        >
                          确认删除
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(student.id)}
                          className="min-h-[44px] inline-flex items-center justify-center gap-1 text-xs font-medium text-slate-500 bg-white border border-slate-200 hover:text-rose-700 rounded-xl cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          删除
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* DESKTOP TABLE (hidden on < md) */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">学员信息</th>
                    <th className="py-3 px-4">课次配置</th>
                    <th className="py-3 px-4">自选可用时段</th>
                    <th className="py-3 px-4 text-right">已上 / 总课时</th>
                    <th className="py-3 px-4 text-right">剩余课时</th>
                    <th className="py-3 px-4 text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                        当前筛选条件下没有匹配的学员。
                      </td>
                    </tr>
                  ) : (
                    filtered.map((student) => {
                      const remaining = student.purchasedLessons - student.completedLessons;
                      const isLow =
                        student.status === 'active' && remaining <= student.lowLessonThreshold;
                      const isDepleted = remaining <= 0;
                      const pal = STUDENT_PALETTE[student.colorIndex % STUDENT_PALETTE.length];

                      return (
                        <tr key={student.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-4 align-top">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-2.5 h-2.5 rounded-sm shrink-0"
                                style={{ backgroundColor: pal.dot }}
                                aria-hidden="true"
                              />
                              <div>
                                <div className="font-semibold text-slate-900 flex items-center gap-2">
                                  <span>{student.name}</span>
                                  {student.status === 'paused' && (
                                    <span className="text-xs font-normal text-slate-400">
                                      · 已暂停
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-slate-500 mt-0.5">
                                  {student.level}
                                  {student.contact ? ` · ${student.contact}` : ''}
                                </div>
                                {student.notes && (
                                  <div className="text-xs text-slate-400 mt-1 max-w-xs truncate">
                                    {student.notes}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 align-top text-xs text-slate-600 font-mono-tabular whitespace-nowrap">
                            <div>{student.lessonDuration} 分钟/节</div>
                            <div className="text-slate-400 mt-0.5">
                              每周 {student.lessonsPerWeek} 节
                            </div>
                          </td>

                          <td className="py-3.5 px-4 align-top max-w-xs">
                            {student.preferredSlots.length === 0 ? (
                              <button
                                type="button"
                                onClick={() => onEditStudent(student)}
                                className="text-xs text-amber-700 hover:underline cursor-pointer"
                              >
                                未设置自选时段，点击配置
                              </button>
                            ) : (
                              <div className="text-xs text-slate-700 leading-relaxed">
                                {student.preferredSlots.map(formatSlotCodeLabel).join(' · ')}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4 align-top text-right font-mono-tabular text-slate-700 whitespace-nowrap">
                            {student.completedLessons} / {student.purchasedLessons}
                          </td>

                          <td className="py-3.5 px-4 align-top text-right font-mono-tabular whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                isDepleted
                                  ? 'text-rose-700'
                                  : isLow
                                  ? 'text-amber-700'
                                  : 'text-teal-700'
                              }`}
                            >
                              {remaining} 节
                            </span>
                            {isLow && (
                              <div className="text-[11px] text-amber-700 mt-0.5">
                                {isDepleted
                                  ? '课时已耗尽'
                                  : `低于 ${student.lowLessonThreshold} 节预警`}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => onTopUpStudent(student)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                title="续费加课"
                              >
                                <Coins className="w-3.5 h-3.5" />
                                续费
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditStudent(student)}
                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                                title="编辑资料与自选时段"
                                aria-label={`编辑 ${student.name}`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              {confirmDeleteId === student.id ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteStudent(student);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2 py-1 text-xs font-medium text-white bg-rose-600 rounded-md hover:bg-rose-700 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  确认删除
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(student.id)}
                                  className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                                  title="删除学员"
                                  aria-label={`删除 ${student.name}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
