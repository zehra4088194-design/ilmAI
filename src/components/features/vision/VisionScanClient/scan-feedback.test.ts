import { describe, expect, it } from 'vitest';
import { scanFailureMessage } from './scan-feedback';
describe('scan feedback',()=>{
 it('distinguishes unreadable page and provider failure',()=>{
  expect(scanFailureMessage(422,'SCAN_DOCUMENT_OCR')).toContain('No readable educational text');
  expect(scanFailureMessage(503,'SCAN_DOCUMENT_OCR')).toContain('provider could not complete');
 });
 it('preserves known quota, credit, unsupported language and consent distinctions',()=>{
  expect(scanFailureMessage(429,'SCAN_DOCUMENT_OCR')).toContain('budget');
  expect(scanFailureMessage(402,'SCAN_DOCUMENT_BILLING')).toContain('Not enough');
  expect(scanFailureMessage(503,'SCAN_DOCUMENT_UNSUPPORTED')).toContain('language');
  expect(scanFailureMessage(400,'SCAN_CONSENT')).toContain('permission');
 });
 it('never displays arbitrary upstream response strings',()=>{
  expect(scanFailureMessage(503,'secret-upstream-body')).not.toContain('secret-upstream-body');
  expect(scanFailureMessage(200,{error:'secret'})).not.toContain('secret');
 });
});

it('offers a smaller section for a proven model response limit',()=>{expect(scanFailureMessage(503,'SCAN_DOCUMENT_OUTPUT_LIMIT')).toContain('smaller handwritten section')});
