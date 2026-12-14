import type {
  Lesson,
  ScheduleProposalItem,
  ScheduleProposalResult,
  Student,
  UnplacedStudentItem,
} from '../types/studio';

export const DAY_LABELS: Record<number, string> = {
  1: '周一',
  2: '周二',
  3: '周三',
  4: '周四',
  5: '周五',
  6: '周六',
  7: '周日',
};

export const DAY_SHORT_LABELS: Record<number, string> = {
  1: '一',
  2: '二',
  3: '三',
  4: '四',
  5: '五',
  6: '六',
  7: '日',
};

export const STUDENT_PALETTE = [
  { bg: 'bg-teal-50', border: 'border-teal-200', text: 'text-teal-900', dot: '#0F766E' },
  { bg: 'bg-sky-50', border: 'border-sky-200', text: 'text-sky-900', dot: '#0369A1' },
  { bg: 'bg-indigo-50', border: 'border-indigo-200', text: 'text-indigo-900', dot: '#4338CA' },
  { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-900', dot: '#B45309' },
  { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-900', dot: '#047857' },
  { bg: 'bg-rose-50', border: 'border-rose-200', text: 'text-rose-900', dot: '#BE123C' },
  { bg: 'bg-violet-50', border: 'border-violet-200', text: 'text-violet-900', dot: '#6D28D9' },
  { bg: 'bg-slate-100', border: 'border-slate-300', text: 'text-slate-900', dot: '#334155' },
];

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODateLocal(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getMondayOfWeek(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay(); // 0 Sun .. 6 Sat
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function getDayOfWeekFromDateStr(dateStr: string): number {
  const d = parseISODateLocal(dateStr);
  const jsDay = d.getDay();
  return jsDay === 0 ? 7 : jsDay;
}

export function getWeekDays(mondayDate: Date): { dayOfWeek: number; dateStr: string; shortDate: string; label: string }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(mondayDate, i);
    const dateStr = formatDateISO(d);
    const shortDate = `${d.getMonth() + 1}/${d.getDate()}`;
    return {
      dayOfWeek: i + 1,
      dateStr,
      shortDate,
      label: DAY_LABELS[i + 1],
    };
  });
}

export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatEndTime(startTime: string, durationMinutes: number): string {
  return minutesToTime(timeToMinutes(startTime) + durationMinutes);
}

export function parseSlotCode(slotCode: string): { dayOfWeek: number; startTime: string } | null {
  const match = /^([1-7])-(([01]\d|2[0-3]):[0-5]\d)$/.exec(slotCode.trim());
  if (!match) return null;
  return {
    dayOfWeek: Number(match[1]),
    startTime: match[2],
  };
}

export function formatSlotCodeLabel(slotCode: string): string {
  const parsed = parseSlotCode(slotCode);
  if (!parsed) return slotCode;
  return `${DAY_LABELS[parsed.dayOfWeek]} ${parsed.startTime}`;
}

export function generateTimeOptions(startHour = 9, endHour = 21, stepMinutes = 30): string[] {
  const result: string[] = [];
  for (let mins = startHour * 60; mins < endHour * 60; mins += stepMinutes) {
    result.push(minutesToTime(mins));
  }
  return result;
}

export function intervalsOverlap(startA: number, durA: number, startB: number, durB: number): boolean {
  const endA = startA + durA;
  const endB = startB + durB;
  return startA < endB && startB < endA;
}

export function findTimeConflict(
  candidateDate: string,
  candidateStart: string,
  candidateDuration: number,
  lessons: Lesson[],
  ignoreLessonId?: string,
): Lesson | null {
  const cStart = timeToMinutes(candidateStart);
  for (const lesson of lessons) {
    if (lesson.id === ignoreLessonId) continue;
    if (lesson.status === 'rescheduled' || lesson.status === 'cancelled') continue;
    if (lesson.lessonDate !== candidateDate) continue;
    const lStart = timeToMinutes(lesson.startTime);
    if (intervalsOverlap(cStart, candidateDuration, lStart, lesson.durationMinutes)) {
      return lesson;
    }
  }
  return null;
}

/**
 * Constraint-satisfaction auto-scheduler:
 * Places active students into their self-selected preferredSlots for a target week.
 * Uses Most-Constrained-First ordering so students with fewer preferred options get priority.
 */
export function generateWeeklyScheduleProposal(
  students: Student[],
  existingWeekLessons: Lesson[],
  mondayDate: Date,
  startHour: number,
  endHour: number,
): ScheduleProposalResult {
  const weekDays = getWeekDays(mondayDate);
  const dayToDate = new Map(weekDays.map((w) => [w.dayOfWeek, w.dateStr]));

  // Active intervals already occupying the week (scheduled or completed lessons)
  const occupiedSlots: { lessonDate: string; startMin: number; dur: number; studentId: string }[] = existingWeekLessons
    .filter((l) => l.status === 'scheduled' || l.status === 'completed')
    .map((l) => ({
      lessonDate: l.lessonDate,
      startMin: timeToMinutes(l.startTime),
      dur: l.durationMinutes,
      studentId: l.studentId,
    }));

  // Count how many active/completed lessons each student already has this week
  const existingCountByStudent = new Map<string, number>();
  const existingDaysByStudent = new Map<string, Set<number>>();
  for (const l of existingWeekLessons) {
    if (l.status === 'scheduled' || l.status === 'completed') {
      existingCountByStudent.set(l.studentId, (existingCountByStudent.get(l.studentId) || 0) + 1);
      if (!existingDaysByStudent.has(l.studentId)) {
        existingDaysByStudent.set(l.studentId, new Set());
      }
      existingDaysByStudent.get(l.studentId)!.add(l.dayOfWeek);
    }
  }

  interface CandidateUnit {
    student: Student;
    unitIndex: number;
    validOptions: { dayOfWeek: number; lessonDate: string; startTime: string; startMin: number; slotCode: string }[];
  }

  const activeStudents = students.filter((s) => s.status === 'active');
  const unitsToSchedule: CandidateUnit[] = [];
  const unplacedMap = new Map<string, UnplacedStudentItem>();

  for (const student of activeStudents) {
    const alreadyCount = existingCountByStudent.get(student.id) || 0;
    const needed = Math.max(0, student.lessonsPerWeek - alreadyCount);
    if (needed === 0) continue;

    // Filter student's preferred slots within studio hours and not colliding with fixed existing lessons
    const parsedOptions = student.preferredSlots
      .map((code) => {
        const parsed = parseSlotCode(code);
        if (!parsed) return null;
        const lessonDate = dayToDate.get(parsed.dayOfWeek);
        if (!lessonDate) return null;
        const startMin = timeToMinutes(parsed.startTime);
        if (startMin < startHour * 60 || startMin + student.lessonDuration > endHour * 60) {
          return null;
        }
        const collidesExisting = occupiedSlots.some(
          (occ) =>
            occ.lessonDate === lessonDate &&
            intervalsOverlap(startMin, student.lessonDuration, occ.startMin, occ.dur),
        );
        if (collidesExisting) return null;
        return {
          dayOfWeek: parsed.dayOfWeek,
          lessonDate,
          startTime: parsed.startTime,
          startMin,
          slotCode: code,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startMin - b.startMin);

    if (student.preferredSlots.length === 0) {
      unplacedMap.set(student.id, {
        student,
        neededCount: needed,
        placedCount: 0,
        reason: '尚未设置自选可用时段',
      });
      continue;
    }

    if (parsedOptions.length === 0) {
      unplacedMap.set(student.id, {
        student,
        neededCount: needed,
        placedCount: 0,
        reason: '自选时段均与已有课表冲突或超出琴房营业时间',
      });
      continue;
    }

    for (let u = 0; u < needed; u++) {
      unitsToSchedule.push({
        student,
        unitIndex: u,
        validOptions: parsedOptions,
      });
    }
  }

  // Sort most-constrained first (fewest valid options, then fewer remaining lessons)
  unitsToSchedule.sort((a, b) => {
    if (a.validOptions.length !== b.validOptions.length) {
      return a.validOptions.length - b.validOptions.length;
    }
    return a.student.name.localeCompare(b.student.name, 'zh-CN');
  });

  const placed: ScheduleProposalItem[] = [];
  const placedCountByStudent = new Map<string, number>();

  for (const unit of unitsToSchedule) {
    const usedDays = existingDaysByStudent.get(unit.student.id) || new Set<number>();

    // Prefer a day where the student doesn't already have a lesson that week
    const nonSameDayOptions = unit.validOptions.filter(
      (opt) =>
        !usedDays.has(opt.dayOfWeek) &&
        !occupiedSlots.some(
          (occ) =>
            occ.lessonDate === opt.lessonDate &&
            intervalsOverlap(opt.startMin, unit.student.lessonDuration, occ.startMin, occ.dur),
        ),
    );

    const anyFreeOptions = unit.validOptions.filter(
      (opt) =>
        !occupiedSlots.some(
          (occ) =>
            occ.lessonDate === opt.lessonDate &&
            intervalsOverlap(opt.startMin, unit.student.lessonDuration, occ.startMin, occ.dur),
        ),
    );

    const chosen = nonSameDayOptions[0] || anyFreeOptions[0];
    if (chosen) {
      occupiedSlots.push({
        lessonDate: chosen.lessonDate,
        startMin: chosen.startMin,
        dur: unit.student.lessonDuration,
        studentId: unit.student.id,
      });
      if (!existingDaysByStudent.has(unit.student.id)) {
        existingDaysByStudent.set(unit.student.id, new Set());
      }
      existingDaysByStudent.get(unit.student.id)!.add(chosen.dayOfWeek);

      placedCountByStudent.set(unit.student.id, (placedCountByStudent.get(unit.student.id) || 0) + 1);
      placed.push({
        tempId: `${unit.student.id}_${unit.unitIndex}_${chosen.slotCode}`,
        student: unit.student,
        lessonDate: chosen.lessonDate,
        dayOfWeek: chosen.dayOfWeek,
        startTime: chosen.startTime,
        durationMinutes: unit.student.lessonDuration,
        slotCode: chosen.slotCode,
        selected: true,
      });
    } else {
      const existing = unplacedMap.get(unit.student.id);
      const alreadyPlaced = placedCountByStudent.get(unit.student.id) || 0;
      const totalNeeded = Math.max(0, unit.student.lessonsPerWeek - (existingCountByStudent.get(unit.student.id) || 0));
      unplacedMap.set(unit.student.id, {
        student: unit.student,
        neededCount: totalNeeded,
        placedCount: existing ? existing.placedCount : alreadyPlaced,
        reason: '自选时段与其他学员排课冲突，建议补充备选时段或手动调剂',
      });
    }
  }

  // Update placedCount accurately for partially placed students
  const unplaced: UnplacedStudentItem[] = [];
  for (const item of unplacedMap.values()) {
    const pCount = placedCountByStudent.get(item.student.id) || 0;
    if (pCount < item.neededCount) {
      unplaced.push({
        ...item,
        placedCount: pCount,
      });
    }
  }

  placed.sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime));

  return { placed, unplaced };
}
