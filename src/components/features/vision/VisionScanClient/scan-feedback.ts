/** Only fixed local copy may reach scan failure UI; never display raw upstream errors. */
export function scanFailureMessage(status: number, code: unknown): string {
  if (status === 401) return 'Sign in again before scanning.';
  if (status === 402) return 'Not enough available AI credits for this scan.';
  if (status === 429) return 'The scan limit or daily provider budget has been reached. Please try later.';
  if (status === 422 || code === 'NO_TEXT') return 'No readable educational text was found. Try a clear page with visible writing or type the text.';
  if (code === 'SCAN_DOCUMENT_UNSUPPORTED' || code === 'SCAN_LANGUAGE') return 'This scan type or language is not configured.';
  if (code === 'SCAN_CONSENT') return 'Confirm permission to send the image before scanning.';
  if (code === 'SCAN_DOCUMENT_BILLING' || code === 'SCAN_BILLING') return 'Scan billing or configuration is unavailable. Please contact support.';
  if (code === 'SCAN_STORAGE' || code === 'SCAN_DATABASE') return 'Scan history could not be saved. Please contact support.';
  if (status === 400) return 'Check that the image is a supported, clear JPG, PNG or WebP under 4 MB.';
  if (code === 'SCAN_DOCUMENT_OUTPUT_LIMIT') return 'This scan was too long for the text-reading model. Try a smaller handwritten section.';
  if (code === 'SCAN_DOCUMENT_OCR' || code === 'SCAN_OCR' || status >= 500) return 'The text-reading provider could not complete the scan. Please retry later or type the text.';
  return 'The scan could not be processed. Please retry or type the text.';
}
