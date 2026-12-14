import * as XLSX from 'xlsx';
import {
  Lesson,
  LessonSource,
  LessonStatus,
  RescheduleActionType,
  RescheduleLog,
  STUDENT_LEVELS,
  Student,
  StudentLevel,
  StudentStatus,
  StudioDatabase,
  VALIDATION_LIMITS,
} from '../types/studio';
import {
  DAY_LABELS,
  formatSlotCodeLabel,
  getDayOfWeekFromDateStr,
} from './scheduleEngine';
import { createDefaultSettings, makeId, nowISO } from './studioService';

const STATUS_TO_CN: Record<LessonStatus, string> = {
  scheduled: '待上课',
  completed: '已上课',
  rescheduled: '已调出',
  cancelled: '已取消',
};

const CN_TO_STATUS: Record<string, LessonStatus> = {
  待上课: 'scheduled',
  scheduled: 'scheduled',
  已上课: 'completed',
  completed: 'completed',
  已调出: 'rescheduled',
  rescheduled: 'rescheduled',
  已取消: 'cancelled',
  cancelled: 'cancelled',
};

const SOURCE_TO_CN: Record<LessonSource, string> = {
  preferred: '自选时段',
  rescheduled: '调课转入',
  manual: '手动排课',
};

const CN_TO_SOURCE: Record<string, LessonSource> = {
  自选时段: 'preferred',
  preferred: 'preferred',
  调课转入: 'rescheduled',
  rescheduled: 'rescheduled',
  手动排课: 'manual',
  manual: 'manual',
};

const ACTION_TO_CN: Record<RescheduleActionType, string> = {
  reschedule: '调课改期',
  makeup: '另约补课',
  cancel_free: '请假不扣课',
  cancel_deduct: '缺勤扣课',
};

const CN_TO_ACTION: Record<string, RescheduleActionType> = {
  调课改期: 'reschedule',
  reschedule: 'reschedule',
  另约补课: 'makeup',
  makeup: 'makeup',
  请假不扣课: 'cancel_free',
  cancel_free: 'cancel_free',
  缺勤扣课: 'cancel_deduct',
  cancel_deduct: 'cancel_deduct',
};

const DAY_NAME_TO_NUM: Record<string, number> = {
  周一: 1,
  星期一: 1,
  礼拜一: 1,
  周二: 2,
  星期二: 2,
  礼拜二: 2,
  周三: 3,
  星期三: 3,
  礼拜三: 3,
  周四: 4,
  星期四: 4,
  礼拜四: 4,
  周五: 5,
  星期五: 5,
  礼拜五: 5,
  周六: 6,
  星期六: 6,
  礼拜六: 6,
  周日: 7,
  周天: 7,
  星期日: 7,
  星期天: 7,
  礼拜日: 7,
  礼拜天: 7,
};

function parsePreferredSlotsText(raw: string): string[] {
  if (!raw || !raw.trim()) return [];
  const parts = raw
    .split(/[、,，;；\n/]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const codes: string[] = [];
  for (const part of parts) {
    // Format: 1-16:30
    const codeMatch = /^([1-7])-(\d{1,2}):(\d{2})$/.exec(part);
    if (codeMatch) {
      const h = String(Number(codeMatch[2])).padStart(2, '0');
      const code = `${codeMatch[1]}-${h}:${codeMatch[3]}`;
      if (!codes.includes(code)) codes.push(code);
      continue;
    }

    // Format: 周一 16:30 or 周六10:00
    const cnMatch = /^(星期[一二三四五六日天]|礼拜[一二三四五六日天]|周[一二三四五六日天])\s*(\d{1,2}):(\d{2})$/.exec(
      part,
    );
    if (cnMatch) {
      const dayNum = DAY_NAME_TO_NUM[cnMatch[1]];
      if (dayNum) {
        const h = String(Number(cnMatch[2])).padStart(2, '0');
        const code = `${dayNum}-${h}:${cnMatch[3]}`;
        if (!codes.includes(code)) codes.push(code);
      }
    }
  }
  return codes.slice(0, VALIDATION_LIMITS.PREFERRED_SLOTS_MAX);
}

function normalizeDateStr(val: unknown): string {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'number' && val > 20000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const str = String(val ?? '').trim();
  const slashMatch = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(str);
  if (slashMatch) {
    return `${slashMatch[1]}-${slashMatch[2].padStart(2, '0')}-${slashMatch[3].padStart(2, '0')}`;
  }
  return str;
}

function normalizeTimeStr(val: unknown): string {
  if (typeof val === 'number' && val >= 0 && val < 1) {
    const totalMins = Math.round(val * 24 * 60);
    const h = String(Math.floor(totalMins / 60) % 24).padStart(2, '0');
    const m = String(totalMins % 60).padStart(2, '0');
    return `${h}:${m}`;
  }
  const str = String(val ?? '').trim();
  const m = /^(\d{1,2}):(\d{2})/.exec(str);
  if (m) {
    return `${m[1].padStart(2, '0')}:${m[2]}`;
  }
  return str;
}

export function exportStudioWorkbookXlsx(db: StudioDatabase): void {
  const wb = XLSX.utils.book_new();

  const studentRows = db.students.map((s) => ({
    学员ID: s.id,
    姓名: s.name,
    家长联系方式: s.contact,
    钢琴程度: s.level,
    '单节时长(分钟)': s.lessonDuration,
    每周课次: s.lessonsPerWeek,
    已购总课时: s.purchasedLessons,
    已上课时: s.completedLessons,
    剩余课时: s.purchasedLessons - s.completedLessons,
    预警阈值: s.lowLessonThreshold,
    在读状态: s.status === 'paused' ? '暂停' : '在读',
    自选时段: s.preferredSlots.map(formatSlotCodeLabel).join('、'),
    教材与备注: s.notes,
  }));

  const studentHeaders = [
    '学员ID',
    '姓名',
    '家长联系方式',
    '钢琴程度',
    '单节时长(分钟)',
    '每周课次',
    '已购总课时',
    '已上课时',
    '剩余课时',
    '预警阈值',
    '在读状态',
    '自选时段',
    '教材与备注',
  ];
  const wsStudents = XLSX.utils.json_to_sheet(
    studentRows.length > 0 ? studentRows : [Object.fromEntries(studentHeaders.map((h) => [h, '']))],
    { header: studentHeaders },
  );
  if (studentRows.length === 0) {
    // Keep clean header-only sheet
    XLSX.utils.sheet_add_aoa(wsStudents, [studentHeaders], { origin: 'A1' });
    wsStudents['!ref'] = `A1:${XLSX.utils.encode_col(studentHeaders.length - 1)}1`;
  }
  wsStudents['!cols'] = [
    { wch: 20 },
    { wch: 12 },
    { wch: 20 },
    { wch: 10 },
    { wch: 14 },
    { wch: 10 },
    { wch: 12 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 32 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, wsStudents, '学员档案与自选时段');

  const lessonRows = db.lessons.map((l) => ({
    记录ID: l.id,
    学员姓名: l.studentName,
    学员ID: l.studentId,
    上课日期: l.lessonDate,
    星期: DAY_LABELS[l.dayOfWeek] || '',
    开始时间: l.startTime,
    '时长(分钟)': l.durationMinutes,
    状态: STATUS_TO_CN[l.status],
    排课来源: SOURCE_TO_CN[l.source],
    原定时间: l.rescheduledFromLabel,
    调整至: l.rescheduledToLabel,
    曲目与课堂重点: l.pieceOrFocus,
    课后评语: l.teacherFeedback,
    打卡时间: l.completedAt,
  }));

  const lessonHeaders = [
    '记录ID',
    '学员姓名',
    '学员ID',
    '上课日期',
    '星期',
    '开始时间',
    '时长(分钟)',
    '状态',
    '排课来源',
    '原定时间',
    '调整至',
    '曲目与课堂重点',
    '课后评语',
    '打卡时间',
  ];
  const wsLessons = XLSX.utils.json_to_sheet(
    lessonRows.length > 0 ? lessonRows : [],
    { header: lessonHeaders },
  );
  wsLessons['!cols'] = [
    { wch: 20 },
    { wch: 12 },
    { wch: 20 },
    { wch: 12 },
    { wch: 8 },
    { wch: 10 },
    { wch: 12 },
    { wch: 10 },
    { wch: 10 },
    { wch: 18 },
    { wch: 18 },
    { wch: 26 },
    { wch: 28 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, wsLessons, '排课与上课记录');

  const logRows = db.rescheduleLogs.map((log) => ({
    记录ID: log.id,
    学员姓名: log.studentName,
    学员ID: log.studentId,
    原课次ID: log.originalLessonId,
    新课次ID: log.newLessonId,
    变更类型: ACTION_TO_CN[log.actionType],
    原定日期: log.fromDate,
    原定时间: log.fromTime,
    调整后日期: log.toDate,
    调整后时间: log.toTime,
    原因说明: log.reason,
    课时变动: log.creditDelta,
  }));

  const logHeaders = [
    '记录ID',
    '学员姓名',
    '学员ID',
    '原课次ID',
    '新课次ID',
    '变更类型',
    '原定日期',
    '原定时间',
    '调整后日期',
    '调整后时间',
    '原因说明',
    '课时变动',
  ];
  const wsLogs = XLSX.utils.json_to_sheet(logRows, { header: logHeaders });
  wsLogs['!cols'] = [
    { wch: 20 },
    { wch: 12 },
    { wch: 20 },
    { wch: 20 },
    { wch: 20 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
    { wch: 12 },
    { wch: 10 },
    { wch: 28 },
    { wch: 10 },
  ];
  XLSX.utils.book_append_sheet(wb, wsLogs, '调课与请假记录');

  const wsSettings = XLSX.utils.json_to_sheet([
    {
      工作室名称: db.settings.studioName,
      教师称呼: db.settings.teacherName,
      最早排课小时: db.settings.startHour,
      最晚结束小时: db.settings.endHour,
      默认单节时长: db.settings.defaultDuration,
    },
  ]);
  wsSettings['!cols'] = [{ wch: 22 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, wsSettings, '工作室设置');

  XLSX.writeFile(wb, `琴韵排课备份_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportCompletedLessonsXlsx(lessons: Lesson[]): void {
  const wb = XLSX.utils.book_new();
  const headers = [
    '上课日期',
    '星期',
    '开始时间',
    '时长(分钟)',
    '学员姓名',
    '排课来源',
    '原定时间(若调课)',
    '曲目与课堂重点',
    '课后评语',
  ];
  const rows = lessons.map((l) => ({
    上课日期: l.lessonDate,
    星期: DAY_LABELS[l.dayOfWeek] || '',
    开始时间: l.startTime,
    '时长(分钟)': l.durationMinutes,
    学员姓名: l.studentName,
    排课来源: SOURCE_TO_CN[l.source],
    '原定时间(若调课)': l.rescheduledFromLabel || '-',
    曲目与课堂重点: l.pieceOrFocus || '-',
    课后评语: l.teacherFeedback || '-',
  }));

  const ws = XLSX.utils.json_to_sheet(rows, { header: headers });
  ws['!cols'] = [
    { wch: 12 },
    { wch: 8 },
    { wch: 10 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 18 },
    { wch: 28 },
    { wch: 32 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, '已上课记录台账');
  XLSX.writeFile(wb, `钢琴课已上课台账_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function downloadStudentImportTemplateXlsx(): void {
  const wb = XLSX.utils.book_new();
  const headers = [
    '姓名',
    '家长联系方式',
    '钢琴程度',
    '单节时长(分钟)',
    '每周课次',
    '已购总课时',
    '已上课时',
    '预警阈值',
    '在读状态',
    '自选时段',
    '教材与备注',
  ];
  const ws = XLSX.utils.aoa_to_sheet([headers]);
  ws['!cols'] = [
    { wch: 12 },
    { wch: 20 },
    { wch: 12 },
    { wch: 14 },
    { wch: 10 },
    { wch: 12 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 34 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, '学员导入表');

  const guideWs = XLSX.utils.aoa_to_sheet([
    ['字段名称', '填写规则说明'],
    ['姓名', '必填，学员姓名（如：张小琴）'],
    ['家长联系方式', '选填，电话或微信备注'],
    ['钢琴程度', '可选：启蒙 / 初级 / 中级 / 高级 / 考级冲刺（默认 初级）'],
    ['单节时长(分钟)', '可选：30 / 45 / 60 / 90（默认 45）'],
    ['每周课次', '数字 1~5（默认 1）'],
    ['已购总课时', '数字，如 20（默认 20）'],
    ['已上课时', '数字，如 0（默认 0）'],
    ['预警阈值', '剩余课时低于该值时提醒，如 3（默认 3）'],
    ['在读状态', '在读 或 暂停（默认 在读）'],
    ['自选时段', '用顿号或逗号分隔，格式如：周一 16:30、周三 17:00、周六 10:00'],
    ['教材与备注', '选填，当前练习教材或曲目'],
  ]);
  guideWs['!cols'] = [{ wch: 18 }, { wch: 64 }];
  XLSX.utils.book_append_sheet(wb, guideWs, '填写说明');

  XLSX.writeFile(wb, '琴韵排课_学员导入模板.xlsx');
}

export interface ExcelImportSummary {
  nextDb: StudioDatabase;
  mode: 'full_restore' | 'student_batch';
  studentCount: number;
  lessonCount: number;
  logCount: number;
}

export async function importStudioFromExcelFile(
  file: File,
  currentDb: StudioDatabase,
): Promise<ExcelImportSummary> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });

  const sheetNames = wb.SheetNames;
  const studentSheetName =
    sheetNames.find((n) => n.includes('学员')) || sheetNames[0];
  const lessonSheetName = sheetNames.find((n) => n.includes('排课') || n.includes('上课'));
  const logSheetName = sheetNames.find((n) => n.includes('调课') || n.includes('请假'));
  const settingsSheetName = sheetNames.find((n) => n.includes('设置'));

  if (!studentSheetName) {
    throw new Error('Excel 文件中未找到可识别的数据工作表。');
  }

  const ts = nowISO();
  const rawStudentRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wb.Sheets[studentSheetName],
    { defval: '' },
  );

  const parsedStudents: Student[] = [];
  rawStudentRows.forEach((row, idx) => {
    const name = String(row['姓名'] ?? row['学员姓名'] ?? '').trim().slice(0, VALIDATION_LIMITS.STUDENT_NAME_MAX);
    if (!name) return;

    const rawLevel = String(row['钢琴程度'] ?? row['程度'] ?? '').trim() as StudentLevel;
    const level: StudentLevel = STUDENT_LEVELS.includes(rawLevel) ? rawLevel : '初级';

    const rawDuration = Number(row['单节时长(分钟)'] ?? row['单节时长'] ?? row['时长'] ?? 45);
    const lessonDuration = [30, 45, 60, 90].includes(rawDuration) ? rawDuration : 45;

    const lessonsPerWeek = Math.max(1, Math.min(7, Math.round(Number(row['每周课次'] ?? 1) || 1)));
    const purchasedLessons = Math.max(
      0,
      Math.min(VALIDATION_LIMITS.MAX_PURCHASED_LESSONS, Math.round(Number(row['已购总课时'] ?? row['总课时'] ?? 20) || 0)),
    );
    const completedLessons = Math.max(
      0,
      Math.min(VALIDATION_LIMITS.MAX_PURCHASED_LESSONS, Math.round(Number(row['已上课时'] ?? 0) || 0)),
    );
    const lowLessonThreshold = Math.max(
      0,
      Math.min(20, Math.round(Number(row['预警阈值'] ?? 3) || 3)),
    );
    const rawStatus = String(row['在读状态'] ?? row['状态'] ?? '在读').trim();
    const status: StudentStatus = rawStatus === '暂停' || rawStatus === 'paused' ? 'paused' : 'active';
    const preferredSlots = parsePreferredSlotsText(String(row['自选时段'] ?? ''));

    const existingId = String(row['学员ID'] ?? '').trim();
    parsedStudents.push({
      id: existingId || makeId('stu'),
      name,
      contact: String(row['家长联系方式'] ?? row['联系方式'] ?? '').trim().slice(0, VALIDATION_LIMITS.CONTACT_MAX),
      level,
      lessonDuration,
      lessonsPerWeek,
      purchasedLessons,
      completedLessons,
      lowLessonThreshold,
      preferredSlots,
      colorIndex: idx % 8,
      status,
      notes: String(row['教材与备注'] ?? row['备注'] ?? '').trim().slice(0, VALIDATION_LIMITS.NOTES_MAX),
      createdAt: ts,
      updatedAt: ts,
    });
  });

  if (parsedStudents.length === 0 && !lessonSheetName) {
    throw new Error('未能从表格中读取到有效学员（请确认包含「姓名」列且至少有一行数据）。');
  }

  // Full workbook restore when lesson sheet exists
  if (lessonSheetName) {
    const rawLessons = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      wb.Sheets[lessonSheetName],
      { defval: '' },
    );

    const nameToStudentId = new Map(parsedStudents.map((s) => [s.name, s.id]));
    const parsedLessons: Lesson[] = [];

    for (const row of rawLessons) {
      const studentName = String(row['学员姓名'] ?? '').trim();
      const lessonDate = normalizeDateStr(row['上课日期']);
      const startTime = normalizeTimeStr(row['开始时间']);
      if (!studentName || !/^\d{4}-\d{2}-\d{2}$/.test(lessonDate) || !/^\d{2}:\d{2}$/.test(startTime)) {
        continue;
      }
      const studentId = String(row['学员ID'] ?? '').trim() || nameToStudentId.get(studentName) || makeId('stu');
      const status = CN_TO_STATUS[String(row['状态'] ?? '待上课').trim()] || 'scheduled';
      const source = CN_TO_SOURCE[String(row['排课来源'] ?? '手动排课').trim()] || 'manual';
      const durationMinutes = Math.max(15, Math.min(180, Math.round(Number(row['时长(分钟)'] ?? 45) || 45)));

      parsedLessons.push({
        id: String(row['记录ID'] ?? '').trim() || makeId('les'),
        studentId,
        studentName,
        lessonDate,
        dayOfWeek: getDayOfWeekFromDateStr(lessonDate),
        startTime,
        durationMinutes,
        status,
        source,
        rescheduledFromId: '',
        rescheduledFromLabel: String(row['原定时间'] ?? '').trim(),
        rescheduledToLabel: String(row['调整至'] ?? '').trim(),
        pieceOrFocus: String(row['曲目与课堂重点'] ?? '').trim(),
        teacherFeedback: String(row['课后评语'] ?? '').trim(),
        completedAt: String(row['打卡时间'] ?? '').trim(),
        createdAt: ts,
        updatedAt: ts,
      });
    }

    const parsedLogs: RescheduleLog[] = [];
    if (logSheetName) {
      const rawLogs = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        wb.Sheets[logSheetName],
        { defval: '' },
      );
      for (const row of rawLogs) {
        const studentName = String(row['学员姓名'] ?? '').trim();
        const fromDate = normalizeDateStr(row['原定日期']);
        const fromTime = normalizeTimeStr(row['原定时间']);
        if (!studentName || !fromDate || !fromTime) continue;

        parsedLogs.push({
          id: String(row['记录ID'] ?? '').trim() || makeId('log'),
          studentId: String(row['学员ID'] ?? '').trim() || nameToStudentId.get(studentName) || '',
          studentName,
          originalLessonId: String(row['原课次ID'] ?? '').trim() || makeId('les'),
          newLessonId: String(row['新课次ID'] ?? '').trim(),
          actionType: CN_TO_ACTION[String(row['变更类型'] ?? '调课改期').trim()] || 'reschedule',
          fromDate,
          fromTime,
          toDate: normalizeDateStr(row['调整后日期']),
          toTime: normalizeTimeStr(row['调整后时间']),
          reason: String(row['原因说明'] ?? '调课记录').trim(),
          creditDelta: Number(row['课时变动'] ?? 0) || 0,
          createdAt: ts,
        });
      }
    }

    let nextSettings = currentDb.settings || createDefaultSettings();
    if (settingsSheetName) {
      const rawSet = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        wb.Sheets[settingsSheetName],
        { defval: '' },
      );
      if (rawSet[0]) {
        nextSettings = {
          studioName: String(rawSet[0]['工作室名称'] ?? nextSettings.studioName).trim() || nextSettings.studioName,
          teacherName: String(rawSet[0]['教师称呼'] ?? nextSettings.teacherName).trim() || nextSettings.teacherName,
          startHour: Math.max(6, Math.min(14, Number(rawSet[0]['最早排课小时'] ?? nextSettings.startHour) || 9)),
          endHour: Math.max(15, Math.min(23, Number(rawSet[0]['最晚结束小时'] ?? nextSettings.endHour) || 21)),
          defaultDuration: [30, 45, 60, 90].includes(Number(rawSet[0]['默认单节时长']))
            ? Number(rawSet[0]['默认单节时长'])
            : nextSettings.defaultDuration,
          updatedAt: ts,
        };
      }
    }

    return {
      nextDb: {
        version: 1,
        settings: nextSettings,
        students: parsedStudents,
        lessons: parsedLessons,
        rescheduleLogs: parsedLogs,
      },
      mode: 'full_restore',
      studentCount: parsedStudents.length,
      lessonCount: parsedLessons.length,
      logCount: parsedLogs.length,
    };
  }

  // Batch student import mode: merge by name or append new students
  const existingByName = new Map(currentDb.students.map((s) => [s.name, s]));
  const mergedStudents = [...currentDb.students];
  let addedOrUpdated = 0;

  for (const incomingStu of parsedStudents) {
    const match = existingByName.get(incomingStu.name);
    if (match) {
      const idx = mergedStudents.findIndex((s) => s.id === match.id);
      if (idx >= 0) {
        mergedStudents[idx] = {
          ...match,
          ...incomingStu,
          id: match.id,
          colorIndex: match.colorIndex,
          createdAt: match.createdAt,
        };
      }
    } else {
      mergedStudents.push(incomingStu);
    }
    addedOrUpdated++;
  }

  return {
    nextDb: {
      ...currentDb,
      students: mergedStudents,
    },
    mode: 'student_batch',
    studentCount: addedOrUpdated,
    lessonCount: 0,
    logCount: 0,
  };
}
