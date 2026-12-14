import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Users,
  History,
  BellRing,
  Settings,
  Wand2,
  Plus,
  Download,
} from 'lucide-react';
import { addDays, getMondayOfWeek, getWeekDays } from './lib/scheduleEngine';
import {
  StudentFormInput,
  addManualLessonToDb,
  cancelLessonInDb,
  commitAutoScheduleToDb,
  completeLessonInDb,
  createEmptyDatabase,
  deleteLessonFromDb,
  deleteStudentFromDb,
  loadStudioDatabase,
  rescheduleLessonInDb,
  revertCompletedLessonInDb,
  saveStudioDatabase,
  topUpStudentInDb,
  updateStudioSettingsInDb,
  upsertStudentInDb,
} from './lib/studioService';
import {
  exportStudioWorkbookXlsx,
  importStudioFromExcelFile,
} from './lib/excelService';
import { Lesson, ScheduleProposalItem, Student, StudioDatabase } from './types/studio';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WeeklyTimetableView } from './components/WeeklyTimetableView';
import { StudentsView } from './components/StudentsView';
import { RecordsView } from './components/RecordsView';
import { RemindersView } from './components/RemindersView';
import { StudentModal } from './components/StudentModal';
import { AutoScheduleModal } from './components/AutoScheduleModal';
import { AddLessonModal } from './components/AddLessonModal';
import { LessonActionModal } from './components/LessonActionModal';
import { TopUpModal } from './components/TopUpModal';
import { SettingsModal } from './components/SettingsModal';

type WorkspaceTab = 'timetable' | 'students' | 'records' | 'reminders';

function PianoStudioWorkspace() {
  const [database, setDatabase] = useState<StudioDatabase>(() => loadStudioDatabase());

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('timetable');
  const [mondayDate, setMondayDate] = useState<Date>(() => getMondayOfWeek(new Date()));

  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [autoScheduleOpen, setAutoScheduleOpen] = useState(false);
  const [addLessonInitial, setAddLessonInitial] = useState<{ date: string; time: string } | null>(null);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [topUpStudent, setTopUpStudent] = useState<Student | null>(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    saveStudioDatabase(database);
  }, [database]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const { settings, students, lessons, rescheduleLogs } = database;
  const { startHour, endHour, defaultDuration, studioName, teacherName } = settings;

  const weekDays = useMemo(() => getWeekDays(mondayDate), [mondayDate]);
  const weekDateSet = useMemo(() => new Set(weekDays.map((d) => d.dateStr)), [weekDays]);

  const weekLessons = useMemo(
    () => lessons.filter((l) => weekDateSet.has(l.lessonDate)),
    [lessons, weekDateSet],
  );

  const weekScheduledCount = useMemo(
    () => weekLessons.filter((l) => l.status === 'scheduled').length,
    [weekLessons],
  );

  const totalCompletedCount = useMemo(
    () => lessons.filter((l) => l.status === 'completed').length,
    [lessons],
  );

  const lowBalanceStudents = useMemo(
    () =>
      students.filter(
        (s) => s.status === 'active' && s.purchasedLessons - s.completedLessons <= s.lowLessonThreshold,
      ),
    [students],
  );

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const selectedLesson = useMemo(
    () => (selectedLessonId ? lessons.find((l) => l.id === selectedLessonId) || null : null),
    [lessons, selectedLessonId],
  );

  const handleSaveStudent = (existingId: string | null, input: StudentFormInput) => {
    setDatabase((prev) => upsertStudentInDb(prev, existingId, input));
    showToast(
      existingId
        ? `已更新学员「${input.name}」档案与自选时段`
        : `已添加学员「${input.name}」`,
    );
  };

  const handleDeleteStudent = (student: Student) => {
    setDatabase((prev) => deleteStudentFromDb(prev, student.id));
    showToast(`已移除学员「${student.name}」`);
  };

  const handleTopUp = (student: Student, addLessons: number) => {
    setDatabase((prev) => topUpStudentInDb(prev, student.id, addLessons));
    showToast(`已为「${student.name}」续费增加 ${addLessons} 课时`);
  };

  const handleCommitAutoSchedule = (items: ScheduleProposalItem[]) => {
    setDatabase((prev) => {
      const { nextDb, addedCount } = commitAutoScheduleToDb(prev, items);
      if (addedCount > 0) {
        showToast(`已根据自选时段生成 ${addedCount} 节钢琴课`);
      }
      return nextDb;
    });
  };

  const handleAddManualLesson = (
    student: Student,
    input: {
      lessonDate: string;
      startTime: string;
      durationMinutes: number;
      pieceOrFocus: string;
      source: 'preferred' | 'manual';
    },
  ) => {
    setDatabase((prev) => addManualLessonToDb(prev, student, input));
    showToast(`已为「${student.name}」安排 ${input.lessonDate} ${input.startTime} 的钢琴课`);
  };

  const handleCompleteLesson = (lesson: Lesson, pieceOrFocus: string, teacherFeedback: string) => {
    setDatabase((prev) => completeLessonInDb(prev, lesson, pieceOrFocus, teacherFeedback));
    showToast(`已确认「${lesson.studentName}」完成上课，已上课记录与剩余课时已同步更新`);
  };

  const handleRevertCompleted = (lesson: Lesson) => {
    setDatabase((prev) => revertCompletedLessonInDb(prev, lesson));
    showToast(`已撤回「${lesson.studentName}」的打卡记录并退回 1 课时`);
  };

  const handleRescheduleLesson = (
    lesson: Lesson,
    input: {
      newDate: string;
      newStartTime: string;
      newDuration: number;
      reason: string;
      actionType: 'reschedule' | 'makeup';
    },
  ) => {
    setDatabase((prev) => rescheduleLessonInDb(prev, lesson, input));
    showToast(
      `已完成「${lesson.studentName}」调课：${lesson.lessonDate} ${lesson.startTime} → ${input.newDate} ${input.newStartTime}`,
    );
  };

  const handleCancelLesson = (lesson: Lesson, input: { deductCredit: boolean; reason: string }) => {
    setDatabase((prev) => cancelLessonInDb(prev, lesson, input));
    showToast(
      `已记录「${lesson.studentName}」${input.deductCredit ? '缺勤扣课' : '请假停课'}`,
    );
  };

  const handleDeleteLesson = (lesson: Lesson) => {
    setDatabase((prev) => deleteLessonFromDb(prev, lesson.id));
    showToast(`已删除「${lesson.studentName}」${lesson.lessonDate} ${lesson.startTime} 的排课`);
  };

  const handleImportExcelFile = async (file: File) => {
    try {
      const summary = await importStudioFromExcelFile(file, database);
      setDatabase(summary.nextDb);
      if (summary.mode === 'full_restore') {
        showToast(
          `已恢复 Excel 工作簿：${summary.studentCount} 位学员、${summary.lessonCount} 条排课、${summary.logCount} 条调课记录`,
        );
      } else {
        showToast(`已从 Excel 批量导入 ${summary.studentCount} 位学员档案`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导入 Excel 失败，请检查文件格式');
    }
  };

  const navItems: {
    id: WorkspaceTab;
    label: string;
    mobileLabel: string;
    icon: typeof CalendarDays;
    countText?: string;
  }[] = [
    { id: 'timetable', label: '每周课表', mobileLabel: '课表', icon: CalendarDays },
    {
      id: 'students',
      label: '学员与自选时段',
      mobileLabel: '学员',
      icon: Users,
      countText: students.length > 0 ? String(students.length) : undefined,
    },
    { id: 'records', label: '调课与上课记录', mobileLabel: '记录', icon: History },
    {
      id: 'reminders',
      label: '剩余课时提醒',
      mobileLabel: '提醒',
      icon: BellRing,
      countText: lowBalanceStudents.length > 0 ? String(lowBalanceStudents.length) : undefined,
    },
  ];

  const viewTitles: Record<WorkspaceTab, { title: string; subtitle: string }> = {
    timetable: {
      title: '每周钢琴课表',
      subtitle: '点击空白时段手动排课，或依据学员自选时段一键生成本周课表',
    },
    students: {
      title: '学员档案与自选时段',
      subtitle: '管理每位学员的单节时长、每周课次、课时包与可用时段矩阵',
    },
    records: {
      title: '调课与已上课记录',
      subtitle: '追踪每次调课改期留痕，核对已完结课次并导出 Excel 台账',
    },
    reminders: {
      title: '剩余课时提醒',
      subtitle: '实时监控课时结余预警名单，一键生成微信续费提醒并登记加课',
    },
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* DESKTOP SIDEBAR (hidden on mobile < md) */}
      <aside className="hidden md:flex sticky top-0 left-0 z-30 h-screen w-64 bg-white border-r border-slate-200 flex-col justify-between shrink-0">
        <div>
          <div className="h-16 px-5 flex items-center border-b border-slate-200">
            <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
              {studioName}
            </span>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.countText && (
                    <span
                      className={`text-xs font-mono-tabular ${
                        item.id === 'reminders' ? 'text-amber-700 font-semibold' : 'text-slate-400'
                      }`}
                    >
                      {item.countText}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="text-xs text-slate-500 px-1">
            <div className="font-medium text-slate-800 truncate">{teacherName}</div>
            <div className="text-[11px] text-slate-400 truncate mt-0.5">
              本地保存 · {String(startHour).padStart(2, '0')}:00–{String(endHour).padStart(2, '0')}:00
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              设置与 Excel
            </button>
            <button
              type="button"
              onClick={() => {
                exportStudioWorkbookXlsx(database);
                showToast('已导出工作室 Excel 工作簿 (.xlsx)');
              }}
              className="p-1.5 text-slate-500 hover:text-teal-800 hover:bg-teal-50 rounded-lg transition-colors cursor-pointer"
              title="快速导出 Excel 工作簿 (.xlsx)"
              aria-label="快速导出 Excel 工作簿"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar: non-sticky on mobile so total sticky height <= 15% viewport; sticky on desktop */}
        <header className="h-14 md:h-16 bg-white border-b border-slate-200 px-4 md:px-8 flex items-center justify-between gap-4 md:sticky md:top-0 z-20">
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              {viewTitles[activeTab].title}
            </h1>
            <p className="hidden sm:block text-xs text-slate-500 truncate">
              {viewTitles[activeTab].subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              className="md:hidden min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 bg-slate-100 rounded-lg cursor-pointer"
              aria-label="工作室设置与 Excel 管理"
            >
              <Settings className="w-4 h-4" />
            </button>

            {activeTab === 'timetable' ? (
              <button
                type="button"
                onClick={() => setAutoScheduleOpen(true)}
                disabled={students.length === 0}
                className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                智能排课
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditingStudent(null);
                  setStudentModalOpen(true);
                }}
                className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                新增学员
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8 pb-24 md:pb-8 max-w-[1440px] w-full mx-auto space-y-4 md:space-y-6">
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl md:rounded-xl px-4 py-3">
              <div className="text-[11px] sm:text-xs text-slate-500">本周待上课程</div>
              <div className="text-lg sm:text-xl font-semibold text-slate-900 font-mono-tabular mt-0.5">
                {weekScheduledCount} 节
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl md:rounded-xl px-4 py-3">
              <div className="text-[11px] sm:text-xs text-slate-500">累计已上记录</div>
              <div className="text-lg sm:text-xl font-semibold text-teal-800 font-mono-tabular mt-0.5">
                {totalCompletedCount} 节
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('records')}
              className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl md:rounded-xl px-4 py-3 text-left transition-colors cursor-pointer"
            >
              <div className="text-[11px] sm:text-xs text-slate-500">调课 / 请假留痕</div>
              <div className="text-lg sm:text-xl font-semibold text-slate-900 font-mono-tabular mt-0.5">
                {rescheduleLogs.length} 条
              </div>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reminders')}
              className="bg-white border border-slate-200 hover:border-amber-300 rounded-2xl md:rounded-xl px-4 py-3 text-left transition-colors cursor-pointer"
            >
              <div className="text-[11px] sm:text-xs text-slate-500">剩余课时预警</div>
              <div
                className={`text-lg sm:text-xl font-semibold font-mono-tabular mt-0.5 ${
                  lowBalanceStudents.length > 0 ? 'text-amber-700' : 'text-slate-900'
                }`}
              >
                {lowBalanceStudents.length} 位学员
              </div>
            </button>
          </section>

          {activeTab === 'timetable' && (
            <WeeklyTimetableView
              mondayDate={mondayDate}
              students={students}
              lessons={lessons}
              startHour={startHour}
              endHour={endHour}
              onPrevWeek={() => setMondayDate((prev) => addDays(prev, -7))}
              onCurrentWeek={() => setMondayDate(getMondayOfWeek(new Date()))}
              onNextWeek={() => setMondayDate((prev) => addDays(prev, 7))}
              onOpenAutoSchedule={() => setAutoScheduleOpen(true)}
              onOpenAddLesson={(date, time) => setAddLessonInitial({ date, time })}
              onSelectLesson={(lesson) => setSelectedLessonId(lesson.id)}
              onGoToStudents={() => setActiveTab('students')}
            />
          )}

          {activeTab === 'students' && (
            <StudentsView
              students={students}
              onAddStudent={() => {
                setEditingStudent(null);
                setStudentModalOpen(true);
              }}
              onEditStudent={(stu) => {
                setEditingStudent(stu);
                setStudentModalOpen(true);
              }}
              onTopUpStudent={(stu) => setTopUpStudent(stu)}
              onDeleteStudent={handleDeleteStudent}
              onExportExcel={() => {
                exportStudioWorkbookXlsx(database);
                showToast('已导出全量 Excel 工作簿 (.xlsx)');
              }}
              onImportExcelFile={handleImportExcelFile}
            />
          )}

          {activeTab === 'records' && (
            <RecordsView
              students={students}
              lessons={lessons}
              rescheduleLogs={rescheduleLogs}
              onSelectLesson={(lesson) => setSelectedLessonId(lesson.id)}
            />
          )}

          {activeTab === 'reminders' && (
            <RemindersView
              students={students}
              lessons={lessons}
              onTopUpStudent={(stu) => setTopUpStudent(stu)}
            />
          )}
        </main>
      </div>

      {/* MOBILE BOTTOM THUMB NAVIGATION BAR (56px height, < md) */}
      <nav
        aria-label="移动端主导航"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`h-full flex flex-col items-center justify-center relative cursor-pointer ${
                isActive ? 'text-teal-700' : 'text-slate-500'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {item.id === 'reminders' && lowBalanceStudents.length > 0 && (
                  <span className="absolute -top-1.5 -right-3 text-[10px] font-mono-tabular font-bold text-amber-700">
                    {lowBalanceStudents.length}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-medium mt-0.5 leading-none">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {studentModalOpen && (
        <StudentModal
          student={editingStudent}
          startHour={startHour}
          endHour={endHour}
          defaultDuration={defaultDuration}
          onClose={() => {
            setStudentModalOpen(false);
            setEditingStudent(null);
          }}
          onSubmitStudent={handleSaveStudent}
        />
      )}

      {autoScheduleOpen && (
        <AutoScheduleModal
          mondayDate={mondayDate}
          students={students}
          weekLessons={weekLessons}
          startHour={startHour}
          endHour={endHour}
          onClose={() => setAutoScheduleOpen(false)}
          onCommit={handleCommitAutoSchedule}
        />
      )}

      {addLessonInitial && (
        <AddLessonModal
          students={students}
          allLessons={lessons}
          initialDate={addLessonInitial.date}
          initialTime={addLessonInitial.time}
          startHour={startHour}
          endHour={endHour}
          onClose={() => setAddLessonInitial(null)}
          onAddLesson={handleAddManualLesson}
        />
      )}

      {selectedLesson && (
        <LessonActionModal
          lesson={selectedLesson}
          student={studentMap.get(selectedLesson.studentId) || null}
          allLessons={lessons}
          startHour={startHour}
          endHour={endHour}
          onClose={() => setSelectedLessonId(null)}
          onCompleteLesson={handleCompleteLesson}
          onRevertCompleted={handleRevertCompleted}
          onRescheduleLesson={handleRescheduleLesson}
          onCancelLesson={handleCancelLesson}
          onDeleteLesson={handleDeleteLesson}
        />
      )}

      {topUpStudent && (
        <TopUpModal
          student={topUpStudent}
          onClose={() => setTopUpStudent(null)}
          onTopUp={handleTopUp}
        />
      )}

      {settingsModalOpen && (
        <SettingsModal
          database={database}
          settings={settings}
          onClose={() => setSettingsModalOpen(false)}
          onSaveSettings={(input) => {
            setDatabase((prev) => updateStudioSettingsInDb(prev, input));
            showToast('已更新工作室营业时间与默认设置');
          }}
          onImportExcelFile={handleImportExcelFile}
          onResetEmpty={() => {
            setDatabase(createEmptyDatabase());
            showToast('已清空为空白工作室');
          }}
        />
      )}

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-16 md:bottom-5 left-4 right-4 md:left-auto md:right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-xl md:rounded-lg shadow-lg border border-slate-700 text-center md:text-left"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PianoStudioWorkspace />
    </ErrorBoundary>
  );
}
