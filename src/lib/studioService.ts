import {
  Lesson,
  RescheduleActionType,
  RescheduleLog,
  ScheduleProposalItem,
  Student,
  StudentLevel,
  StudentStatus,
  StudioDatabase,
  StudioSettings,
  VALIDATION_LIMITS,
} from '../types/studio';
import { getDayOfWeekFromDateStr } from './scheduleEngine';

const STORAGE_KEY = 'piano_studio_data_v1';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function nowISO(): string {
  return new Date().toISOString();
}

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function createDefaultSettings(): StudioSettings {
  return {
    studioName: '琴韵钢琴工作室',
    teacherName: '钢琴老师',
    startHour: 9,
    endHour: 21,
    defaultDuration: 45,
    updatedAt: nowISO(),
  };
}

export function createEmptyDatabase(): StudioDatabase {
  return {
    version: 1,
    settings: createDefaultSettings(),
    students: [],
    lessons: [],
    rescheduleLogs: [],
  };
}

export function loadStudioDatabase(): StudioDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const empty = createEmptyDatabase();
      saveStudioDatabase(empty);
      return empty;
    }
    const parsed = JSON.parse(raw) as Partial<StudioDatabase>;
    if (
      parsed &&
      Array.isArray(parsed.students) &&
      Array.isArray(parsed.lessons) &&
      Array.isArray(parsed.rescheduleLogs)
    ) {
      return {
        version: 1,
        settings: parsed.settings || createDefaultSettings(),
        students: parsed.students,
        lessons: parsed.lessons,
        rescheduleLogs: parsed.rescheduleLogs,
      };
    }
  } catch (err) {
    console.warn('Failed to parse local studio storage:', err);
  }
  const fallback = createEmptyDatabase();
  saveStudioDatabase(fallback);
  return fallback;
}

export function saveStudioDatabase(db: StudioDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Failed to save studio data to localStorage:', err);
  }
}

export interface StudentFormInput {
  name: string;
  contact: string;
  level: StudentLevel;
  lessonDuration: number;
  lessonsPerWeek: number;
  purchasedLessons: number;
  lowLessonThreshold: number;
  preferredSlots: string[];
  colorIndex: number;
  status: StudentStatus;
  notes: string;
}

export function upsertStudentInDb(
  db: StudioDatabase,
  existingId: string | null,
  input: StudentFormInput,
): StudioDatabase {
  const ts = nowISO();
  const validSlots = input.preferredSlots
    .filter((s) => /^[1-7]-([01]\d|2[0-3]):[0-5]\d$/.test(s))
    .slice(0, VALIDATION_LIMITS.PREFERRED_SLOTS_MAX);

  const sanitizedName = clampString(input.name, VALIDATION_LIMITS.STUDENT_NAME_MAX);
  const common = {
    name: sanitizedName,
    contact: clampString(input.contact, VALIDATION_LIMITS.CONTACT_MAX),
    level: input.level,
    lessonDuration: [30, 45, 60, 90].includes(input.lessonDuration) ? input.lessonDuration : 45,
    lessonsPerWeek: Math.max(1, Math.min(7, Math.round(input.lessonsPerWeek))),
    purchasedLessons: Math.max(
      0,
      Math.min(VALIDATION_LIMITS.MAX_PURCHASED_LESSONS, Math.round(input.purchasedLessons)),
    ),
    lowLessonThreshold: Math.max(0, Math.min(20, Math.round(input.lowLessonThreshold))),
    preferredSlots: validSlots,
    colorIndex: Math.max(0, Math.min(7, Math.round(input.colorIndex))),
    status: input.status,
    notes: clampString(input.notes, VALIDATION_LIMITS.NOTES_MAX),
    updatedAt: ts,
  };

  if (existingId) {
    return {
      ...db,
      students: db.students.map((s) => (s.id === existingId ? { ...s, ...common } : s)),
      lessons: db.lessons.map((l) =>
        l.studentId === existingId && l.status === 'scheduled'
          ? { ...l, studentName: sanitizedName }
          : l,
      ),
    };
  }

  const newStudent: Student = {
    id: makeId('stu'),
    ...common,
    completedLessons: 0,
    createdAt: ts,
  };

  return {
    ...db,
    students: [...db.students, newStudent],
  };
}

export function topUpStudentInDb(
  db: StudioDatabase,
  studentId: string,
  addLessons: number,
): StudioDatabase {
  const delta = Math.max(1, Math.min(200, Math.round(addLessons)));
  const ts = nowISO();
  return {
    ...db,
    students: db.students.map((s) =>
      s.id === studentId
        ? {
            ...s,
            purchasedLessons: Math.min(VALIDATION_LIMITS.MAX_PURCHASED_LESSONS, s.purchasedLessons + delta),
            updatedAt: ts,
          }
        : s,
    ),
  };
}

export function deleteStudentFromDb(db: StudioDatabase, studentId: string): StudioDatabase {
  return {
    ...db,
    students: db.students.filter((s) => s.id !== studentId),
    lessons: db.lessons.filter((l) => !(l.studentId === studentId && l.status === 'scheduled')),
  };
}

export function addManualLessonToDb(
  db: StudioDatabase,
  student: Student,
  input: {
    lessonDate: string;
    startTime: string;
    durationMinutes: number;
    pieceOrFocus: string;
    source?: 'preferred' | 'manual';
  },
): StudioDatabase {
  const ts = nowISO();
  const newLesson: Lesson = {
    id: makeId('les'),
    studentId: student.id,
    studentName: student.name,
    lessonDate: input.lessonDate,
    dayOfWeek: getDayOfWeekFromDateStr(input.lessonDate),
    startTime: input.startTime,
    durationMinutes: Math.max(15, Math.min(180, Math.round(input.durationMinutes))),
    status: 'scheduled',
    source: input.source || 'manual',
    rescheduledFromId: '',
    rescheduledFromLabel: '',
    rescheduledToLabel: '',
    pieceOrFocus: clampString(input.pieceOrFocus, VALIDATION_LIMITS.PIECE_FOCUS_MAX),
    teacherFeedback: '',
    completedAt: '',
    createdAt: ts,
    updatedAt: ts,
  };

  return {
    ...db,
    lessons: [...db.lessons, newLesson],
  };
}

export function commitAutoScheduleToDb(
  db: StudioDatabase,
  items: ScheduleProposalItem[],
): { nextDb: StudioDatabase; addedCount: number } {
  const selected = items.filter((i) => i.selected);
  if (selected.length === 0) return { nextDb: db, addedCount: 0 };

  const ts = nowISO();
  const created: Lesson[] = selected.map((item) => ({
    id: makeId('les'),
    studentId: item.student.id,
    studentName: item.student.name,
    lessonDate: item.lessonDate,
    dayOfWeek: item.dayOfWeek,
    startTime: item.startTime,
    durationMinutes: item.durationMinutes,
    status: 'scheduled',
    source: 'preferred',
    rescheduledFromId: '',
    rescheduledFromLabel: '',
    rescheduledToLabel: '',
    pieceOrFocus: clampString(item.student.notes || '', VALIDATION_LIMITS.PIECE_FOCUS_MAX),
    teacherFeedback: '',
    completedAt: '',
    createdAt: ts,
    updatedAt: ts,
  }));

  return {
    nextDb: {
      ...db,
      lessons: [...db.lessons, ...created],
    },
    addedCount: created.length,
  };
}

export function completeLessonInDb(
  db: StudioDatabase,
  lesson: Lesson,
  pieceOrFocus: string,
  teacherFeedback: string,
): StudioDatabase {
  if (lesson.status !== 'scheduled') return db;
  const ts = nowISO();

  return {
    ...db,
    lessons: db.lessons.map((l) =>
      l.id === lesson.id
        ? {
            ...l,
            status: 'completed',
            pieceOrFocus: clampString(pieceOrFocus, VALIDATION_LIMITS.PIECE_FOCUS_MAX),
            teacherFeedback: clampString(teacherFeedback, VALIDATION_LIMITS.FEEDBACK_MAX),
            completedAt: ts.slice(0, 19),
            updatedAt: ts,
          }
        : l,
    ),
    students: db.students.map((s) =>
      s.id === lesson.studentId
        ? { ...s, completedLessons: s.completedLessons + 1, updatedAt: ts }
        : s,
    ),
  };
}

export function revertCompletedLessonInDb(db: StudioDatabase, lesson: Lesson): StudioDatabase {
  if (lesson.status !== 'completed') return db;
  const ts = nowISO();

  return {
    ...db,
    lessons: db.lessons.map((l) =>
      l.id === lesson.id
        ? {
            ...l,
            status: 'scheduled',
            completedAt: '',
            updatedAt: ts,
          }
        : l,
    ),
    students: db.students.map((s) =>
      s.id === lesson.studentId
        ? { ...s, completedLessons: Math.max(0, s.completedLessons - 1), updatedAt: ts }
        : s,
    ),
  };
}

export function rescheduleLessonInDb(
  db: StudioDatabase,
  originalLesson: Lesson,
  input: {
    newDate: string;
    newStartTime: string;
    newDuration: number;
    reason: string;
    actionType: 'reschedule' | 'makeup';
  },
): StudioDatabase {
  if (originalLesson.status !== 'scheduled') return db;
  const ts = nowISO();
  const newLessonId = makeId('les');
  const fromLabel = `${originalLesson.lessonDate} ${originalLesson.startTime}`;
  const toLabel = `${input.newDate} ${input.newStartTime}`;

  const newLesson: Lesson = {
    id: newLessonId,
    studentId: originalLesson.studentId,
    studentName: originalLesson.studentName,
    lessonDate: input.newDate,
    dayOfWeek: getDayOfWeekFromDateStr(input.newDate),
    startTime: input.newStartTime,
    durationMinutes: Math.max(15, Math.min(180, Math.round(input.newDuration))),
    status: 'scheduled',
    source: 'rescheduled',
    rescheduledFromId: originalLesson.id,
    rescheduledFromLabel: fromLabel,
    rescheduledToLabel: '',
    pieceOrFocus: originalLesson.pieceOrFocus,
    teacherFeedback: '',
    completedAt: '',
    createdAt: ts,
    updatedAt: ts,
  };

  const log: RescheduleLog = {
    id: makeId('log'),
    studentId: originalLesson.studentId,
    studentName: originalLesson.studentName,
    originalLessonId: originalLesson.id,
    newLessonId,
    actionType: input.actionType,
    fromDate: originalLesson.lessonDate,
    fromTime: originalLesson.startTime,
    toDate: input.newDate,
    toTime: input.newStartTime,
    reason: clampString(input.reason, VALIDATION_LIMITS.REASON_MAX) || '双方协商调课',
    creditDelta: 0,
    createdAt: ts,
  };

  return {
    ...db,
    lessons: [
      ...db.lessons.map((l) =>
        l.id === originalLesson.id
          ? {
              ...l,
              status: 'rescheduled' as const,
              rescheduledToLabel: toLabel,
              updatedAt: ts,
            }
          : l,
      ),
      newLesson,
    ],
    rescheduleLogs: [log, ...db.rescheduleLogs],
  };
}

export function cancelLessonInDb(
  db: StudioDatabase,
  originalLesson: Lesson,
  input: {
    deductCredit: boolean;
    reason: string;
  },
): StudioDatabase {
  if (originalLesson.status !== 'scheduled') return db;
  const ts = nowISO();
  const actionType: RescheduleActionType = input.deductCredit ? 'cancel_deduct' : 'cancel_free';

  const log: RescheduleLog = {
    id: makeId('log'),
    studentId: originalLesson.studentId,
    studentName: originalLesson.studentName,
    originalLessonId: originalLesson.id,
    newLessonId: '',
    actionType,
    fromDate: originalLesson.lessonDate,
    fromTime: originalLesson.startTime,
    toDate: '',
    toTime: '',
    reason: clampString(input.reason, VALIDATION_LIMITS.REASON_MAX) || '学员请假停课',
    creditDelta: input.deductCredit ? -1 : 0,
    createdAt: ts,
  };

  return {
    ...db,
    lessons: db.lessons.map((l) =>
      l.id === originalLesson.id
        ? {
            ...l,
            status: 'cancelled',
            teacherFeedback: clampString(input.reason, VALIDATION_LIMITS.FEEDBACK_MAX),
            updatedAt: ts,
          }
        : l,
    ),
    students: input.deductCredit
      ? db.students.map((s) =>
          s.id === originalLesson.studentId
            ? { ...s, completedLessons: s.completedLessons + 1, updatedAt: ts }
            : s,
        )
      : db.students,
    rescheduleLogs: [log, ...db.rescheduleLogs],
  };
}

export function deleteLessonFromDb(db: StudioDatabase, lessonId: string): StudioDatabase {
  return {
    ...db,
    lessons: db.lessons.filter((l) => l.id !== lessonId),
  };
}

export function updateStudioSettingsInDb(
  db: StudioDatabase,
  input: {
    studioName: string;
    teacherName: string;
    startHour: number;
    endHour: number;
    defaultDuration: number;
  },
): StudioDatabase {
  return {
    ...db,
    settings: {
      studioName: clampString(input.studioName, VALIDATION_LIMITS.STUDIO_NAME_MAX) || '琴韵钢琴工作室',
      teacherName: clampString(input.teacherName, VALIDATION_LIMITS.TEACHER_NAME_MAX) || '钢琴老师',
      startHour: Math.max(6, Math.min(14, Math.round(input.startHour))),
      endHour: Math.max(15, Math.min(23, Math.round(input.endHour))),
      defaultDuration: [30, 45, 60, 90].includes(input.defaultDuration) ? input.defaultDuration : 45,
      updatedAt: nowISO(),
    },
  };
}

export function buildWeChatReminderText(student: Student): string {
  const remaining = student.purchasedLessons - student.completedLessons;
  if (remaining <= 0) {
    return `【钢琴课时提醒】${student.name}家长您好，截至目前已累计完成 ${student.completedLessons} 节钢琴课，原定 ${student.purchasedLessons} 课时已全部上完（当前结余 ${remaining} 节）。为保证后续排课与练习节奏，如需续报新课时包请随时联系我确认，谢谢！`;
  }
  return `【钢琴课时提醒】${student.name}家长您好，截至目前已累计完成 ${student.completedLessons} 节钢琴课（总计 ${student.purchasedLessons} 节），当前剩余 ${remaining} 课时。特此提前提醒，如需续报课时包欢迎提前告知，方便为您预留固定上课时段，谢谢！`;
}
