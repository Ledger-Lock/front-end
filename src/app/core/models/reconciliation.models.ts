export type DiscrepancyType =
  'MISSING_IN_LEDGERLOCK' | 'MISSING_IN_BILLER_FILE' | 'STATUS_MISMATCH' | 'AMOUNT_MISMATCH';

export interface ReconciliationDiscrepancy {
  paymentReference: string;
  type: DiscrepancyType;
  ledgerLockAmount: number | null;
  billerAmount: number | null;
  ledgerLockStatus: string | null;
  billerStatus: string | null;
  detail: string;
}

export interface ReconciliationReportView {
  id: string;
  billerId: string;
  billerCode: string;
  settlementDate: string;
  totalBillerRecords: number;
  matchedCount: number;
  discrepancyCount: number;
  discrepancies: ReconciliationDiscrepancy[];
  createdAt: string;
}

export interface ReconciliationReportQuery {
  billerCode?: string;
  settlementDate?: string;
}
