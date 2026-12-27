/**
 * Print adapter contract separating invoice/receipt formatting from billing logic.
 * Supports browser print & thermal receipt templates in Phase 3.
 */
export type PrintPaperFormat = "a4" | "thermal_80mm" | "thermal_58mm";

export interface PrintableDocument {
  title: string;
  format: PrintPaperFormat;
  htmlContent: string;
}

export interface PrintAdapter {
  print(document: PrintableDocument): Promise<void>;
}
