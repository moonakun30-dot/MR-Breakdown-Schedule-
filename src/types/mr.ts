export type BreakdownCategory = 'Schedule' | 'Unschedule';

export const STATUS_ORDER_OPTIONS = ['P1', 'Backlog'] as const;

export const STATUS_SUPPLY_OPTIONS = ['Supply', 'Waiting Part'] as const;

export function isSuppliedStatus(status: string): boolean {
  const s = status.trim().toLowerCase();
  return s === 'supply' || s === 'supplied';
}

export interface MRInput {
  kategori: BreakdownCategory;
  codeUnit: string;
  noMR: string;
  tanggalInput: string;
  description: string;
  qty: string;
  partNumber: string;
  statusOrder: string;
  statusSupply: string;
  tanggalSupply: string;
  ceklist: boolean;
}

export interface MRRecord extends MRInput {
  rowNumber: number;
}

export interface SheetTabInfo {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SheetTabInfo[];
}

export interface SavedSpreadsheetConfig {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  sheetTitle: string;
  sheetId: number;
}

export const STANDARD_HEADERS = [
  'Kategori',
  'Code Unit',
  'No MR',
  'Tanggal Input',
  'Description',
  'Qty',
  'Part Number',
  'Status Order',
  'Status Supply',
  'Tanggal Supply',
  'Checklist',
] as const;

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createEmptyMRInput(
  defaultCategory: BreakdownCategory = 'Unschedule',
  defaultCodeUnit = ''
): MRInput {
  return {
    kategori: defaultCategory,
    codeUnit: defaultCodeUnit,
    noMR: '',
    tanggalInput: getTodayISO(),
    description: '',
    qty: '1',
    partNumber: '',
    statusOrder: 'P1',
    statusSupply: 'Waiting Part',
    tanggalSupply: '',
    ceklist: false,
  };
}
