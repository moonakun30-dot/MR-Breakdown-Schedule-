import { MRRecord } from '../types/mr';

export interface PartHistorySuggestion {
  partNumber: string;
  latestDescription: string;
  descriptions: string[];
  orderCount: number;
  latestDate: string;
}

export interface PartHistoryCatalog {
  list: PartHistorySuggestion[];
  byPartNumber: Map<string, PartHistorySuggestion>;
}

export function buildPartHistoryCatalog(
  records: MRRecord[]
): PartHistoryCatalog {
  const sorted = [...records].sort((a, b) => {
    const dateCmp = (b.tanggalInput || '').localeCompare(a.tanggalInput || '');
    if (dateCmp !== 0) return dateCmp;
    return b.rowNumber - a.rowNumber;
  });

  const byPartNumber = new Map<string, PartHistorySuggestion>();

  for (const r of sorted) {
    const pn = (r.partNumber || '').trim().toUpperCase();
    const desc = (r.description || '').trim();
    if (!pn || !desc) continue;

    let entry = byPartNumber.get(pn);
    if (!entry) {
      entry = {
        partNumber: pn,
        latestDescription: desc,
        descriptions: [desc],
        orderCount: 1,
        latestDate: r.tanggalInput || '',
      };
      byPartNumber.set(pn, entry);
    } else {
      entry.orderCount += 1;
      if (
        !entry.descriptions.some(
          (d) => d.toLowerCase() === desc.toLowerCase()
        )
      ) {
        entry.descriptions.push(desc);
      }
      if (r.tanggalInput && (!entry.latestDate || r.tanggalInput > entry.latestDate)) {
        entry.latestDate = r.tanggalInput;
      }
    }
  }

  const list = Array.from(byPartNumber.values()).sort((a, b) => {
    if (b.orderCount !== a.orderCount) return b.orderCount - a.orderCount;
    return a.partNumber.localeCompare(b.partNumber, 'id');
  });

  return { list, byPartNumber };
}
