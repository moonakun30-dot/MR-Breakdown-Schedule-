import {
  BreakdownCategory,
  MRInput,
  MRRecord,
  SpreadsheetMetadata,
  STANDARD_HEADERS,
} from '../types/mr';

const SHEETS_BASE_URL = 'https://sheets.googleapis.com/v4/spreadsheets';

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

export function extractSpreadsheetId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch && urlMatch[1]) {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9-_]{15,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

function columnIndexToLetter(index: number): string {
  let result = '';
  let n = index;
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

function escapeSheetName(sheetTitle: string): string {
  const escaped = sheetTitle.replace(/'/g, "''");
  return `'${escaped}'`;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `Gagal mengakses Google Sheets (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // keep default error message
    }
    throw new SheetsApiError(message, res.status);
  }

  return res.json() as Promise<T>;
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const fields =
    'spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))';
  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets?: Array<{
      properties: {
        sheetId: number;
        title: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(
    `${SHEETS_BASE_URL}/${encodeURIComponent(spreadsheetId)}?fields=${encodeURIComponent(fields)}`,
    accessToken
  );

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Spreadsheet Tanpa Judul',
    spreadsheetUrl:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    sheets: (data.sheets || []).map((s) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
      rowCount: s.properties.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties.gridProperties?.columnCount ?? 26,
    })),
  };
}

export async function createMRSpreadsheet(
  accessToken: string,
  title: string
): Promise<SpreadsheetMetadata> {
  const defaultTabTitle = 'MR_Monitoring';
  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: Array<{
      properties: {
        sheetId: number;
        title: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(SHEETS_BASE_URL, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: title.trim() || 'Monitoring MR Breakdown Schedule & Unschedule',
      },
      sheets: [
        {
          properties: {
            title: defaultTabTitle,
            gridProperties: {
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  const sheetId = created.sheets[0]?.properties.sheetId ?? 0;

  await initializeSheetHeaders(
    accessToken,
    created.spreadsheetId,
    defaultTabTitle,
    sheetId
  );

  return {
    spreadsheetId: created.spreadsheetId,
    title: created.properties.title,
    spreadsheetUrl: created.spreadsheetUrl,
    sheets: created.sheets.map((s) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
      rowCount: s.properties.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties.gridProperties?.columnCount ?? 26,
    })),
  };
}

export async function initializeSheetHeaders(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  sheetId?: number
): Promise<void> {
  const endCol = columnIndexToLetter(STANDARD_HEADERS.length - 1);
  const range = `${escapeSheetName(sheetTitle)}!A1:${endCol}1`;
  await sheetsFetch(
    `${SHEETS_BASE_URL}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values: [[...STANDARD_HEADERS]],
      }),
    }
  );

  if (typeof sheetId === 'number') {
    await sheetsFetch(
      `${SHEETS_BASE_URL}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              repeatCell: {
                range: {
                  sheetId,
                  startRowIndex: 0,
                  endRowIndex: 1,
                  startColumnIndex: 0,
                  endColumnIndex: STANDARD_HEADERS.length,
                },
                cell: {
                  userEnteredFormat: {
                    backgroundColor: { red: 0.06, green: 0.09, blue: 0.16 },
                    textFormat: {
                      foregroundColor: { red: 1, green: 1, blue: 1 },
                      bold: true,
                      fontSize: 10,
                    },
                    horizontalAlignment: 'LEFT',
                    verticalAlignment: 'MIDDLE',
                  },
                },
                fields:
                  'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)',
              },
            },
            {
              updateSheetProperties: {
                properties: {
                  sheetId,
                  gridProperties: { frozenRowCount: 1 },
                },
                fields: 'gridProperties.frozenRowCount',
              },
            },
          ],
        }),
      }
    );
  }
}

export interface ColumnIndexMap {
  kategori: number;
  codeUnit: number;
  noMR: number;
  tanggalInput: number;
  description: number;
  qty: number;
  partNumber: number;
  statusOrder: number;
  statusSupply: number;
  tanggalSupply: number;
  ceklist: number;
  hasChecklistHeader: boolean;
  totalCols: number;
}

const DEFAULT_COLUMN_MAP: ColumnIndexMap = {
  kategori: 0,
  codeUnit: 1,
  noMR: 2,
  tanggalInput: 3,
  description: 4,
  qty: 5,
  partNumber: 6,
  statusOrder: 7,
  statusSupply: 8,
  tanggalSupply: 9,
  ceklist: 10,
  hasChecklistHeader: true,
  totalCols: 11,
};

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function buildColumnMap(headerRow: string[]): {
  map: ColumnIndexMap;
  hasHeaderRow: boolean;
} {
  if (!headerRow || headerRow.length === 0) {
    return { map: DEFAULT_COLUMN_MAP, hasHeaderRow: false };
  }

  const normalized = headerRow.map(normalizeHeader);
  const findCol = (aliases: string[]): number =>
    normalized.findIndex((h) => aliases.some((alias) => h === alias || h.includes(alias)));

  const codeUnit = findCol(['codeunit', 'unitcode', 'unit']);
  const noMR = findCol(['nomr', 'mrno', 'mrnumber', 'nomor']);
  const tanggalInput = findCol(['tanggalinput', 'tglinput', 'inputdate', 'dateinput']);
  const description = findCol(['description', 'desc', 'deskripsi', 'uraian', 'namapart']);
  const qty = findCol(['qty', 'quantity', 'jumlah']);
  const partNumber = findCol(['partnumber', 'partno', 'pn']);
  const statusOrder = findCol(['statusorder', 'orderstatus']);
  const statusSupply = findCol(['statussupply', 'supplystatus']);
  const tanggalSupply = findCol(['tanggalsupply', 'tglsupply', 'supplydate']);
  const kategori = findCol(['kategori', 'category', 'jenis', 'breakdown', 'schedule', 'type']);
  const ceklist = findCol(['checklist', 'ceklist', 'cek', 'checked', 'verifikasi']);

  const matchedCount = [
    codeUnit,
    noMR,
    tanggalInput,
    description,
    qty,
    partNumber,
    statusOrder,
    statusSupply,
    tanggalSupply,
  ].filter((idx) => idx !== -1).length;

  if (matchedCount < 3) {
    return { map: DEFAULT_COLUMN_MAP, hasHeaderRow: false };
  }

  const hasKategoriCol = kategori !== -1;
  const hasChecklistHeader = ceklist !== -1;
  const baseMaxIdx = Math.max(
    headerRow.length - 1,
    kategori,
    codeUnit,
    noMR,
    tanggalInput,
    description,
    qty,
    partNumber,
    statusOrder,
    statusSupply,
    tanggalSupply,
    ceklist
  );
  const ceklistCol = hasChecklistHeader ? ceklist : baseMaxIdx + 1;
  const totalCols = Math.max(baseMaxIdx + 1, ceklistCol + 1);

  return {
    hasHeaderRow: true,
    map: {
      kategori: hasKategoriCol ? kategori : -1,
      codeUnit: codeUnit !== -1 ? codeUnit : 0,
      noMR: noMR !== -1 ? noMR : 1,
      tanggalInput: tanggalInput !== -1 ? tanggalInput : 2,
      description: description !== -1 ? description : 3,
      qty: qty !== -1 ? qty : 4,
      partNumber: partNumber !== -1 ? partNumber : 5,
      statusOrder: statusOrder !== -1 ? statusOrder : 6,
      statusSupply: statusSupply !== -1 ? statusSupply : 7,
      tanggalSupply: tanggalSupply !== -1 ? tanggalSupply : 8,
      ceklist: ceklistCol,
      hasChecklistHeader,
      totalCols,
    },
  };
}

function parseCategory(raw: string | undefined): BreakdownCategory {
  if (!raw) return 'Unschedule';
  const norm = raw.trim().toLowerCase();
  if (norm === 'schedule' || norm === 'scheduled' || norm.startsWith('sched')) {
    return 'Schedule';
  }
  return 'Unschedule';
}

function parseChecklist(raw: string | undefined): boolean {
  if (!raw) return false;
  const norm = raw.trim().toLowerCase();
  return (
    norm === 'true' ||
    norm === '1' ||
    norm === 'ya' ||
    norm === 'yes' ||
    norm === 'v' ||
    norm === '✓' ||
    norm === 'checked' ||
    norm === 'selesai'
  );
}

export async function readMRRecords(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<{
  records: MRRecord[];
  headers: string[];
  hasHeaderRow: boolean;
  columnMap: ColumnIndexMap;
}> {
  const range = `${escapeSheetName(sheetTitle)}!A1:Z`;
  const res = await sheetsFetch<{
    range: string;
    values?: string[][];
  }>(
    `${SHEETS_BASE_URL}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
    accessToken
  );

  const rows = res.values || [];
  if (rows.length === 0) {
    return {
      records: [],
      headers: [],
      hasHeaderRow: false,
      columnMap: DEFAULT_COLUMN_MAP,
    };
  }

  const firstRow = rows[0] || [];
  const { map, hasHeaderRow } = buildColumnMap(firstRow);
  const dataStartIndex = hasHeaderRow ? 1 : 0;

  const records: MRRecord[] = [];
  for (let i = dataStartIndex; i < rows.length; i++) {
    const row = rows[i] || [];
    const hasContent = row.some((cell) => String(cell ?? '').trim() !== '');
    if (!hasContent) continue;

    const getCell = (colIdx: number) =>
      colIdx >= 0 && colIdx < row.length ? String(row[colIdx] ?? '').trim() : '';

    records.push({
      rowNumber: i + 1,
      kategori: map.kategori >= 0 ? parseCategory(getCell(map.kategori)) : 'Unschedule',
      codeUnit: getCell(map.codeUnit),
      noMR: getCell(map.noMR),
      tanggalInput: getCell(map.tanggalInput),
      description: getCell(map.description),
      qty: getCell(map.qty) || '0',
      partNumber: getCell(map.partNumber),
      statusOrder: getCell(map.statusOrder) || 'P1',
      statusSupply: getCell(map.statusSupply) || 'Waiting Part',
      tanggalSupply: getCell(map.tanggalSupply),
      ceklist: parseChecklist(getCell(map.ceklist)),
    });
  }

  return {
    records,
    headers: hasHeaderRow ? firstRow : [],
    hasHeaderRow,
    columnMap: map,
  };
}

function serializeMRInput(input: MRInput, map: ColumnIndexMap): string[] {
  const row = new Array<string>(map.totalCols).fill('');
  if (map.kategori >= 0) row[map.kategori] = input.kategori;
  if (map.codeUnit >= 0) row[map.codeUnit] = input.codeUnit.trim();
  if (map.noMR >= 0) row[map.noMR] = input.noMR.trim();
  if (map.tanggalInput >= 0) row[map.tanggalInput] = input.tanggalInput.trim();
  if (map.description >= 0) row[map.description] = input.description.trim();
  if (map.qty >= 0) row[map.qty] = String(input.qty).trim();
  if (map.partNumber >= 0) row[map.partNumber] = input.partNumber.trim();
  if (map.statusOrder >= 0) row[map.statusOrder] = input.statusOrder.trim();
  if (map.statusSupply >= 0) row[map.statusSupply] = input.statusSupply.trim();
  if (map.tanggalSupply >= 0) row[map.tanggalSupply] = input.tanggalSupply.trim();
  if (map.ceklist >= 0) row[map.ceklist] = input.ceklist ? 'TRUE' : 'FALSE';
  return row;
}

async function ensureChecklistHeaderIfNeeded(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  map: ColumnIndexMap
): Promise<void> {
  if (map.hasChecklistHeader || map.ceklist < 0) return;
  const colLetter = columnIndexToLetter(map.ceklist);
  const headerRange = `${escapeSheetName(sheetTitle)}!${colLetter}1`;
  await sheetsFetch(
    `${SHEETS_BASE_URL}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(headerRange)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range: headerRange,
        majorDimension: 'ROWS',
        values: [['Checklist']],
      }),
    }
  );
}

export async function appendMRRecord(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  input: MRInput,
  map: ColumnIndexMap = DEFAULT_COLUMN_MAP
): Promise<void> {
  await ensureChecklistHeaderIfNeeded(accessToken, spreadsheetId, sheetTitle, map);
  const endCol = columnIndexToLetter(map.totalCols - 1);
  const range = `${escapeSheetName(sheetTitle)}!A:${endCol}`;
  const rowValues = serializeMRInput(input, map);

  await sheetsFetch(
    `${SHEETS_BASE_URL}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values: [rowValues],
      }),
    }
  );
}

export async function updateMRRecord(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  rowNumber: number,
  input: MRInput,
  map: ColumnIndexMap = DEFAULT_COLUMN_MAP
): Promise<void> {
  await ensureChecklistHeaderIfNeeded(accessToken, spreadsheetId, sheetTitle, map);
  const endCol = columnIndexToLetter(map.totalCols - 1);
  const range = `${escapeSheetName(sheetTitle)}!A${rowNumber}:${endCol}${rowNumber}`;
  const rowValues = serializeMRInput(input, map);

  await sheetsFetch(
    `${SHEETS_BASE_URL}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values: [rowValues],
      }),
    }
  );
}

export async function deleteMRRecord(
  accessToken: string,
  spreadsheetId: string,
  sheetId: number,
  rowNumber: number
): Promise<void> {
  await sheetsFetch(
    `${SHEETS_BASE_URL}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: rowNumber - 1,
                endIndex: rowNumber,
              },
            },
          },
        ],
      }),
    }
  );
}
