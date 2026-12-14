export type StudentLevel = '启蒙' | '初级' | '中级' | '高级' | '考级冲刺';
export type StudentStatus = 'active' | 'paused';
export type LessonStatus = 'scheduled' | 'completed' | 'rescheduled' | 'cancelled';
export type LessonSource = 'preferred' | 'rescheduled' | 'manual';
export type RescheduleActionType = 'reschedule' | 'makeup' | 'cancel_free' | 'cancel_deduct';

export const STUDENT_LEVELS: StudentLevel[] = ['启蒙', '初级', '中级', '高级', '考级冲刺'];
export const LESSON_DURATIONS = [30, 45, 60, 90] as const;

export const VALIDATION_LIMITS = {
  STUDIO_NAME_MAX: 80,
  TEACHER_NAME_MAX: 60,
  STUDENT_NAME_MAX: 60,
  CONTACT_MAX: 80,
  NOTES_MAX: 300,
  PREFERRED_SLOTS_MAX: 14,
  PIECE_FOCUS_MAX: 160,
  FEEDBACK_MAX: 300,
  REASON_MAX: 160,
  MAX_PURCHASED_LESSONS: 500,
} as const;

export interface StudioSettings {
  studioName: string;
  teacherName: string;
  startHour: number;
  endHour: number;
  defaultDuration: number;
  updatedAt: string;
}

export interface Student {
  id: string;
  name: string;
  contact: string;
  level: StudentLevel;
  lessonDuration: number;
  lessonsPerWeek: number;
  purchasedLessons: number;
  completedLessons: number;
  lowLessonThreshold: number;
  preferredSlots: string[]; // Format: "1-16:00" (dayOfWeek 1..7 - HH:MM)
  colorIndex: number; // 0..7
  status: StudentStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Lesson {
  id: string;
  studentId: string;
  studentName: string;
  lessonDate: string; // YYYY-MM-DD
  dayOfWeek: number; // 1..7 (Mon..Sun)
  startTime: string; // HH:MM
  durationMinutes: number;
  status: LessonStatus;
  source: LessonSource;
  rescheduledFromId: string;
  rescheduledFromLabel: string;
  rescheduledToLabel: string;
  pieceOrFocus: string;
  teacherFeedback: string;
  completedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface RescheduleLog {
  id: string;
  studentId: string;
  studentName: string;
  originalLessonId: string;
  newLessonId: string;
  actionType: RescheduleActionType;
  fromDate: string;
  fromTime: string;
  toDate: string;
  toTime: string;
  reason: string;
  creditDelta: number;
  createdAt: string;
}

export interface StudioDatabase {
  version: 1;
  settings: StudioSettings;
  students: Student[];
  lessons: Lesson[];
  rescheduleLogs: RescheduleLog[];
}

export interface ScheduleProposalItem {
  tempId: string;
  student: Student;
  lessonDate: string;
  dayOfWeek: number;
  startTime: string;
  durationMinutes: number;
  slotCode: string;
  selected: boolean;
}

export interface UnplacedStudentItem {
  student: Student;
  neededCount: number;
  placedCount: number;
  reason: string;
}

export interface ScheduleProposalResult {
  placed: ScheduleProposalItem[];
  unplaced: UnplacedStudentItem[];
}
