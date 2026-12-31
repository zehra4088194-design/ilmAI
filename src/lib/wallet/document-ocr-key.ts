import 'server-only';
import { z } from 'zod';

/** Independent operator-reviewed binding to one EXISTING shared Gemini credential.
 * The digest pins the credential across pool reorder/replacement; it is not a key.
 * Never accept this binding from a student request or fall back to another slot.
 */
export const DOCUMENT_OCR_EXISTING_KEY='study_gemini_document_ocr_existing_key';
export const documentOcrKeyBindingSchema=z.object({
 keyNumber:z.number().int().min(1).max(10),
 keySha256:z.string().regex(/^[a-f0-9]{64}$/),
}).strict();
export type DocumentOcrKeyBinding=z.infer<typeof documentOcrKeyBindingSchema>;
