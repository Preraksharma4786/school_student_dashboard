import { Router } from 'express';
import { getPublicSettings } from '../db.js';
import { buildHodReportData } from '../services/analytics.js';
import { escapeCsvCell } from '../utils/grading.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createReportsRouter() {
  const router = Router();

  router.get('/summary', asyncHandler(async (req, res) => {
    const studentId = req.query.studentId ? Number(req.query.studentId) : undefined;
    const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined;
    const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined;
    const settings = await getPublicSettings();

    const report = await buildHodReportData({
      studentId: studentId && Number.isInteger(studentId) ? studentId : undefined,
      dateFrom,
      dateTo,
      lowScoreThreshold: settings.low_score_threshold,
    });

    res.json({
      report,
      institution_name: settings.institution_name,
      teacher_name: settings.teacher_name,
    });
  }));

  router.get('/export.csv', asyncHandler(async (req, res) => {
    const studentId = req.query.studentId ? Number(req.query.studentId) : undefined;
    const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined;
    const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined;
    const settings = await getPublicSettings();

    const report = await buildHodReportData({
      studentId: studentId && Number.isInteger(studentId) ? studentId : undefined,
      dateFrom,
      dateTo,
      lowScoreThreshold: settings.low_score_threshold,
    });

    const lines: string[] = [];
    lines.push(['Class 10 Board Academic Report', settings.institution_name].map(escapeCsvCell).join(','));
    lines.push(['Prepared By', settings.teacher_name].map(escapeCsvCell).join(','));
    lines.push(
      ['Scope', report.selected_student ? `${report.selected_student.name} (${report.selected_student.roll_no})` : 'Overall Hostel Class 10 Batch']
        .map(escapeCsvCell)
        .join(',')
    );
    lines.push(
      ['Date Range', `${report.date_from || 'All'} to ${report.date_to || 'Present'}`]
        .map(escapeCsvCell)
        .join(',')
    );
    lines.push(
      [
        'Overall Average %',
        report.kpis.overall_average_percentage ?? 'N/A',
        'Total Tests',
        report.kpis.total_tests,
        'Low-Score Alerts',
        report.kpis.low_score_count,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    lines.push('');

    lines.push('STUDENT STANDING SUMMARY');
    lines.push(
      [
        'Roll/ID',
        'Student Name',
        'Target %',
        'Tests',
        'Average %',
        'Latest %',
        'Highest %',
        'Lowest %',
        'Status',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    for (const st of report.student_standing) {
      lines.push(
        [
          st.roll_no,
          st.name,
          st.target_score,
          st.test_count,
          st.average_percentage ?? '',
          st.latest_percentage ?? '',
          st.highest_percentage ?? '',
          st.lowest_percentage ?? '',
          st.risk_status,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
    lines.push('');

    lines.push('SUBJECT-WISE STANDING');
    lines.push(
      ['Subject', 'Code', 'Tests', 'Average %', 'Highest %', 'Lowest %', 'Below Threshold']
        .map(escapeCsvCell)
        .join(',')
    );
    for (const sub of report.subject_standing) {
      lines.push(
        [
          sub.subject_name,
          sub.subject_code,
          sub.test_count,
          sub.average_percentage ?? '',
          sub.highest_percentage ?? '',
          sub.lowest_percentage ?? '',
          sub.below_threshold_count,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
    lines.push('');

    lines.push('TEST RECORDS');
    lines.push(
      [
        'Date',
        'Roll/ID',
        'Student',
        'Subject',
        'Topic/Chapter',
        'Marks Obtained',
        'Max Marks',
        'Percentage',
        'Grade',
        'Remarks',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    for (const t of report.tests) {
      lines.push(
        [
          t.test_date,
          t.student_roll_no,
          t.student_name,
          t.subject_name,
          t.topic,
          t.marks_obtained,
          t.max_marks,
          t.percentage,
          t.grade,
          t.remarks,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }

    const csvBody = lines.join('\r\n');
    const filename = `class10_hod_report_${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvBody);
  }));

  return router;
}
