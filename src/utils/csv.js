const fs = require('fs');
const path = require('path');

// Ensure downloads directory exists
const downloadsDir = path.join(__dirname, '../../downloads');
if (!fs.existsSync(downloadsDir)) {
  fs.mkdirSync(downloadsDir, { recursive: true });
}

/**
 * Escape a single CSV field per RFC 4180.
 */
function csvEscape(value) {
  const str = value === undefined || value === null ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Build a CSV string from a list of columns.
 * Each column is { header: string, values: string[] }.
 * Row 1 = headers, subsequent rows = values top to bottom (ragged columns
 * are padded with empty cells).
 */
function columnsToCsv(columns) {
  const headerRow = columns.map((col) => csvEscape(col.header)).join(',');

  const maxRows = columns.reduce((max, col) => Math.max(max, col.values.length), 0);

  const bodyRows = [];
  for (let i = 0; i < maxRows; i += 1) {
    const row = columns.map((col) => csvEscape(col.values[i] ?? ''));
    bodyRows.push(row.join(','));
  }

  return [headerRow, ...bodyRows].join('\r\n');
}

function sendCsv(res, csv, filename) {
  // Save CSV file to downloads folder
  const filePath = path.join(downloadsDir, filename);
  fs.writeFileSync(filePath, csv);
  console.log(`CSV file saved to: ${filePath}`);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(csv);
}

module.exports = { csvEscape, columnsToCsv, sendCsv };
