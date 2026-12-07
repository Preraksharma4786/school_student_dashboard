export function calculatePercentage(marksObtained: number, maxMarks: number): number {
  if (!Number.isFinite(marksObtained) || !Number.isFinite(maxMarks) || maxMarks <= 0) {
    throw new Error('Invalid marks values: maxMarks must be greater than 0.');
  }
  if (marksObtained < 0 || marksObtained > maxMarks) {
    throw new Error('Marks obtained must be between 0 and maximum marks.');
  }
  return Math.round((marksObtained / maxMarks) * 1000) / 10;
}

/**
 * Computes CBSE Class 10 style positional grade from percentage.
 */
export function calculateBoardGrade(percentage: number): string {
  if (percentage >= 91) return 'A1';
  if (percentage >= 81) return 'A2';
  if (percentage >= 71) return 'B1';
  if (percentage >= 61) return 'B2';
  if (percentage >= 51) return 'C1';
  if (percentage >= 41) return 'C2';
  if (percentage >= 33) return 'D';
  return 'E';
}

export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatIsoDate(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}
