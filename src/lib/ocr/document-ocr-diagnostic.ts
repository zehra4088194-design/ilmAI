// Only whitelisted diagnostic values from the private OCR gateway may be
// recorded. Do not log model content, provider errors, images or credentials.
const DOCUMENT_REASONS = new Set([
  'NOT_CONFIGURED', 'UNSUPPORTED_SCAN', 'QUOTA_PAUSED', 'CREDENTIAL_UNAVAILABLE',
  'PROVIDER_QUOTA', 'PROVIDER_HTTP_ERROR', 'MODEL_UNVERIFIED', 'OUTPUT_LIMIT',
  'CANDIDATE_INCOMPLETE', 'INVALID_JSON', 'INVALID_SCHEMA', 'UNREADABLE',
  'INVALID_SUMMARY', 'USAGE_UNVERIFIED', 'PROVIDER_TRANSPORT',
]);
export function documentOcrDiagnostic(value: unknown): {reason:string;providerStatus?:number} {
  if (!value || typeof value !== 'object') return {reason:'UNKNOWN'};
  const {reason,providerStatus}=value as {reason?:unknown;providerStatus?:unknown};
  if (typeof reason!=='string'||!DOCUMENT_REASONS.has(reason)) return {reason:'UNKNOWN'};
  return {reason,...(typeof providerStatus==='number'&&Number.isInteger(providerStatus)&&providerStatus>=400&&providerStatus<=599?{providerStatus}:{})};
}
