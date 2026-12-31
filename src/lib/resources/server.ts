import { createAdminClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { extractGoogleDriveFileId } from '@/lib/utils/filePreview';
import type { SubscriptionTier } from '@/types';
import { getR2ObjectStream, getR2Text, parseR2Uri } from '@/lib/storage/r2';

export type ProtectedResourceKind =
  'library' | 'past-paper' | 'college-resource' | 'class-library' | 'university-resource';
export type ResourceMode = 'light' | 'dark';

type ProfileScope = {
  subscription_tier: SubscriptionTier | null;
  board: string | null;
  grade_level: string | null;
  college_id: string | null;
  university_stream: string | null;
  university_degree: string | null;
  university_semester: string | null;
};

const PDF_MAGIC_BYTES = '%PDF-';

// Peeks only the first chunk to confirm the PDF signature, then streams the rest straight through
// untouched — same pattern the R2 branch of fetchProtectedFile already used below. This used to
// buffer the ENTIRE file into an in-memory Blob before returning anything (a real chunk was read
// on every loop iteration, accumulated, and only handed back once the whole response had
// finished), which meant Drive-hosted resources (the majority of library_resources, unlike R2)
// never actually streamed progressively — the client's "start reading pages before the whole file
// arrives" experience was blocked here, not just in the browser. Still enforces the same
// 125MB / signature checks, just without holding the whole file in memory first.
function peekAndPassthroughPdf(response: Response, label = 'PDF'): ReadableStream<Uint8Array> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error(`${label} stream is empty.`);

  let totalBytes = 0;
  let firstChunkChecked = false;

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;
          if (!firstChunkChecked) {
            firstChunkChecked = true;
            const signature = new TextDecoder().decode(value.slice(0, PDF_MAGIC_BYTES.length));
            if (signature !== PDF_MAGIC_BYTES) {
              throw new Error(
                `${label} response is not a PDF file. Check the stored file URL, bucket object, or Drive sharing.`
              );
            }
          }
          totalBytes += value.byteLength;
          if (totalBytes > MAX_PROTECTED_RESOURCE_BYTES) {
            throw new Error('Resource is larger than the 125MB reader limit.');
          }
          controller.enqueue(value);
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
    cancel(reason) {
      void reader.cancel(reason);
    },
  });
}

export type ProtectedResource = {
  id: string;
  kind: ProtectedResourceKind;
  title: string;
  fileType: string;
  sourceUrl: string;
  contextTextUrl: string | null;
  tier: SubscriptionTier;
  // Only set for kind 'library' — the resource's declared content type
  // ('mcq' | 'short' | 'long' | 'numericals' | 'reading'). Used to keep a
  // strictly-MCQ source file's "test from this file" MCQ-only, instead of
  // trusting the AI content-analyzer's own guess at what "could" be
  // generated from the text.
  contentSection?: string | null;
};

const MAX_PROTECTED_RESOURCE_BYTES = 125 * 1024 * 1024;
const MAX_RESOURCE_CONTEXT_BYTES = 5 * 1024 * 1024;
const MAX_AI_CONTEXT_CHARACTERS = 120_000;
const RESOURCE_CONTEXT_BUCKET = 'resource-context';
const STORAGE_CONTEXT_PREFIX = `storage://${RESOURCE_CONTEXT_BUCKET}/`;
const GOOGLE_DRIVE_DOWNLOAD_HOSTS = new Set(['drive.google.com', 'drive.usercontent.google.com']);

function isVisibleForProfile(resource: { board?: string | null; grade_level?: string | null }, profile: ProfileScope) {
  const boardMatches = !resource.board || resource.board === profile.board;
  const gradeMatches = !resource.grade_level || resource.grade_level === profile.grade_level;
  return boardMatches && gradeMatches;
}

const PRIVATE_HOST_BLOCKS = [
  /^10\./,
  /^127\./,
  /^169\.254\./, // link-local, incl. the AWS/GCP/Azure/OpenStack metadata IP 169.254.169.254
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, // CGNAT, incl. Alibaba's 100.100.100.200
  /^0\./, // 0.0.0.0 and the rest of the non-routable 0/8 block
];

function isPrivateAddress(host: string) {
  if (PRIVATE_HOST_BLOCKS.some((block) => block.test(host))) return true;
  if (/^(?:\d+|0x[0-9a-f]+)$/i.test(host)) return true; // 2130706433 / 0x7f000001 style loopback
  if (host.includes(':')) {
    if (host === '::' || host === '::1' || /^f[cd]/i.test(host) || /^fe[89ab]/i.test(host)) return true;
    const mapped = host.match(/(\d{1,3}(?:\.\d{1,3}){3})$/);
    if (mapped && isPrivateAddress(mapped[1]!)) return true;
  }
  return false;
}

// Checks the literal host only. A public hostname that resolves to an internal address, or an
// https redirect that lands on one, still gets through — closing that needs DNS-pinned fetches,
// which the Drive confirmation-URL redirect below cannot survive.
function safeRemoteUrl(url: string) {
  const driveId = extractGoogleDriveFileId(url);
  if (driveId) return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(driveId)}`;

  const parsed = new URL(url);
  if (parsed.protocol !== 'https:') throw new Error('Only HTTPS resource URLs are allowed.');
  // URL keeps the brackets on an IPv6 literal host, so 'hostname === "::1"' never matched.
  const hostname = parsed.hostname.toLowerCase().replace(/^\[([^[\]]*)\]$/, '$1');
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.goog' ||
    hostname.endsWith('.metadata.goog') ||
    hostname === 'instance-data' ||
    isPrivateAddress(hostname)
  ) {
    throw new Error('Private network resource URLs are not allowed.');
  }
  return parsed.toString();
}

function isGoogleDriveDownloadUrl(url: string) {
  try {
    return GOOGLE_DRIVE_DOWNLOAD_HOSTS.has(new URL(url).hostname.toLowerCase());
  } catch {
    return false;
  }
}

function getGoogleDriveConfirmationUrl(response: Response, html: string) {
  const action = html.match(/<form\b[^>]*\baction=["']([^"']+)["'][^>]*>/i)?.[1];
  const confirmationUrl = action ? new URL(action, response.url) : null;

  if (confirmationUrl && isGoogleDriveDownloadUrl(confirmationUrl.toString())) {
    for (const input of html.match(/<input\b[^>]*>/gi) || []) {
      const name = input.match(/\bname=["']([^"']+)["']/i)?.[1];
      const value = input.match(/\bvalue=["']([^"']*)["']/i)?.[1];
      if (name && value !== undefined) confirmationUrl.searchParams.set(name, value);
    }

    return confirmationUrl.toString();
  }

  for (const hrefMatch of html.matchAll(/\bhref=["']([^"']*(?:uc\?|download\?)[^"']*)["']/gi)) {
    const candidate = new URL(hrefMatch[1]!.replace(/&amp;/g, '&'), response.url);
    if (isGoogleDriveDownloadUrl(candidate.toString())) return candidate.toString();
  }

  return null;
}

function universityResourceStem(title: string) {
  return title
    .replace(/_(?:Dark|Light)\.pdf$/i, '')
    .replace(/_content\.txt$/i, '')
    .replace(/\.(?:pdf|txt)$/i, '')
    .trim()
    .toLowerCase();
}

async function getUniversityProtectedResource(
  resourceId: string,
  mode: ResourceMode,
  profile: ProfileScope
): Promise<ProtectedResource | null> {
  const admin = createServiceClient() as any;
  const { data: seed, error: seedError } = await admin
    .from('university_subject_resources')
    .select('id, subject_id, resource_type, title, url')
    .eq('id', resourceId)
    .maybeSingle();
  // A failed read is not "this resource does not exist" — callers render null as a 404 / a
  // permanent "Resource no longer exists" job failure, so a hiccup must surface as an error.
  if (seedError) throw new Error(`University resource lookup failed: ${seedError.message || 'unknown error'}`);
  if (!seed?.url || !seed.subject_id) return null;

  const { data: siblings, error: siblingsError } = await admin
    .from('university_subject_resources')
    .select('id, subject_id, resource_type, title, url, sort_order')
    .eq('subject_id', seed.subject_id)
    .eq('resource_type', seed.resource_type);
  if (siblingsError)
    throw new Error(`University resource family lookup failed: ${siblingsError.message || 'unknown error'}`);

  const stem = universityResourceStem(seed.title);
  const family = (siblings || []).filter((row: any) => universityResourceStem(row.title) === stem);
  const pdfRows = family.filter(
    (row: any) => /\.pdf$/i.test(row.title) && typeof row.url === 'string' && row.url.length > 0
  );
  if (!pdfRows.length) return null;

  const light =
    pdfRows.find((row: any) => /_Light\.pdf$/i.test(row.title)) ||
    pdfRows.find((row: any) => !/_Dark\.pdf$/i.test(row.title));
  const dark = pdfRows.find((row: any) => /_Dark\.pdf$/i.test(row.title)) || light;
  const textRow = family.find((row: any) => /_content\.txt$/i.test(row.title) || /\.txt$/i.test(row.title));
  const sourceUrl = mode === 'dark' ? dark?.url || light?.url : light?.url || dark?.url;
  if (!sourceUrl) return null;

  const displayTitle = (light?.title || dark?.title || seed.title)
    .replace(/_(?:Light|Dark)\.pdf$/i, '')
    .replace(/\.(?:pdf|txt)$/i, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    id: seed.id,
    kind: 'university-resource',
    title: displayTitle,
    fileType: 'pdf',
    sourceUrl,
    contextTextUrl: textRow?.url || null,
    tier: (profile.subscription_tier as SubscriptionTier) || 'FREE',
  };
}

export async function getProtectedResource(
  userId: string,
  kind: ProtectedResourceKind,
  resourceId: string,
  mode: ResourceMode
): Promise<ProtectedResource | null> {
  // Class Library is open, platform-wide content — no board/grade/subscription scoping and no
  // profile lookup needed at all (its RLS already "grants SELECT to everyone"), unlike every
  // other kind below. Handled first so it never depends on the signed-in user having a profile row.
  if (kind === 'class-library') return getClassLibraryProtectedResource(resourceId);

  const admin = (await createAdminClient()) as any;
  const pdfAdmin = createServiceClient() as any;
  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select(
      'subscription_tier, board, grade_level, college_id, university_stream, university_degree, university_semester'
    )
    .eq('id', userId)
    .maybeSingle();
  if (profileError) throw new Error(`Profile lookup failed: ${profileError.message || 'unknown error'}`);
  if (!profile) return null;

  if (kind === 'university-resource') return getUniversityProtectedResource(resourceId, mode, profile);

  if (kind === 'library') {
    const { data: resource } = await pdfAdmin
      .from('library_resources')
      .select(
        'id, title, board, grade_level, drive_url, light_file_url, dark_file_url, file_type, context_text_url, content_section'
      )
      .eq('id', resourceId)
      .maybeSingle();
    if (!resource || !isVisibleForProfile(resource, profile)) return null;
    const sourceUrl =
      mode === 'dark'
        ? resource.dark_file_url || resource.light_file_url || resource.drive_url
        : resource.light_file_url || resource.drive_url || resource.dark_file_url;
    if (!sourceUrl) return null;
    return {
      id: resource.id,
      kind,
      title: resource.title,
      fileType: resource.file_type || 'pdf',
      sourceUrl,
      contextTextUrl: resource.context_text_url || null,
      tier: (profile.subscription_tier as SubscriptionTier) || 'FREE',
      contentSection: resource.content_section || null,
    };
  }

  if (kind === 'past-paper') {
    const { data: paper } = await pdfAdmin
      .from('past_papers')
      .select('id, board, grade_level, year, paper_type, file_url, context_text_url, subjects(name)')
      .eq('id', resourceId)
      .maybeSingle();
    if (!paper || !isVisibleForProfile(paper, profile)) return null;
    return {
      id: paper.id,
      kind,
      title: `${paper.subjects?.name || 'Past Paper'} - ${paper.year} ${paper.paper_type}`,
      fileType: 'pdf',
      sourceUrl: paper.file_url,
      contextTextUrl: paper.context_text_url || null,
      tier: (profile.subscription_tier as SubscriptionTier) || 'FREE',
    };
  }

  const { data: resource } = await pdfAdmin
    .from('college_resources')
    .select(
      'id, college_id, title, resource_type, stream, degree_name, semester, file_url, light_file_url, dark_file_url, context_text_url'
    )
    .eq('id', resourceId)
    .maybeSingle();
  if (!resource || !profile.college_id || resource.college_id !== profile.college_id) return null;
  const normalize = (value: string | null | undefined) => value?.trim().toLowerCase() || '';
  const scopedValues = [
    [profile.university_stream, resource.stream],
    [profile.university_degree, resource.degree_name],
    [profile.university_semester, resource.semester],
  ];
  if (
    scopedValues.some(
      ([studentValue, resourceValue]) =>
        normalize(studentValue) && normalize(resourceValue) && normalize(studentValue) !== normalize(resourceValue)
    )
  ) {
    return null;
  }
  const sourceUrl =
    mode === 'dark'
      ? resource.dark_file_url || resource.light_file_url || resource.file_url
      : resource.light_file_url || resource.file_url || resource.dark_file_url;
  if (!sourceUrl) return null;
  return {
    id: resource.id,
    kind,
    title: resource.title,
    fileType: 'pdf',
    sourceUrl,
    contextTextUrl: resource.context_text_url || null,
    tier: (profile.subscription_tier as SubscriptionTier) || 'FREE',
  };
}

// Shared by getProtectedResource (signed-in) and getPublicResource (logged-out) — Class Library
// has exactly one access rule ("anyone"), so both entry points resolve identically.
async function getClassLibraryProtectedResource(resourceId: string): Promise<ProtectedResource | null> {
  const supabase = createServiceClient() as any;
  const { data: resource } = await supabase
    .from('class_library_subject_resources')
    .select('id, resource_type, title, url')
    .eq('id', resourceId)
    .maybeSingle();
  // video_lecture rows are YouTube/embed links, never a document — the reader never requests
  // these (the UI keeps them as a plain external link), but guard here too in case it ever does.
  if (!resource?.url || resource.resource_type === 'video_lecture') return null;
  return {
    id: resource.id,
    kind: 'class-library',
    title: resource.title,
    fileType: 'pdf',
    sourceUrl: resource.url,
    contextTextUrl: null,
    tier: 'FREE',
  };
}

/** Public read-only catalog access. No profile scope, downloads, or college files. */
export async function getPublicResource(
  kind: Extract<ProtectedResourceKind, 'library' | 'past-paper' | 'class-library'>,
  resourceId: string,
  mode: ResourceMode
): Promise<ProtectedResource | null> {
  const pdfAdmin = createServiceClient() as any;
  if (kind === 'class-library') return getClassLibraryProtectedResource(resourceId);
  if (kind === 'library') {
    const { data: resource } = await pdfAdmin
      .from('library_resources')
      .select('id, title, drive_url, light_file_url, dark_file_url, file_type, context_text_url')
      .eq('id', resourceId)
      .maybeSingle();
    if (!resource) return null;
    const sourceUrl =
      mode === 'dark'
        ? resource.dark_file_url || resource.light_file_url || resource.drive_url
        : resource.light_file_url || resource.drive_url || resource.dark_file_url;
    if (!sourceUrl) return null;
    return {
      id: resource.id,
      kind,
      title: resource.title,
      fileType: resource.file_type || 'pdf',
      sourceUrl,
      contextTextUrl: resource.context_text_url || null,
      tier: 'FREE',
    };
  }

  const { data: paper } = await pdfAdmin
    .from('past_papers')
    .select('id, year, paper_type, file_url, context_text_url, subjects(name)')
    .eq('id', resourceId)
    .maybeSingle();
  if (!paper?.file_url) return null;
  return {
    id: paper.id,
    kind,
    title: `${paper.subjects?.name || 'Past Paper'} - ${paper.year} ${paper.paper_type}`,
    fileType: 'pdf',
    sourceUrl: paper.file_url,
    contextTextUrl: paper.context_text_url || null,
    tier: 'FREE',
  };
}

// True only for a Range header that starts at byte 0 (or is absent entirely) — the only case
// where the response body's first bytes are actually the file's first bytes, so the "%PDF-"
// signature check below is meaningful. A range like "bytes=524288-1048575" (pdf.js fetching a
// page in the middle of the document) starts mid-file; there is nothing to check a signature
// against, and treating those bytes as if they should start with "%PDF-" would reject every
// valid mid-file range request.
function rangeStartsAtZero(range?: string | null) {
  if (!range) return true;
  const match = range.match(/^bytes=0-/);
  return Boolean(match);
}

export async function fetchProtectedFile(resource: Pick<ProtectedResource, 'sourceUrl' | 'fileType'>, range?: string | null) {
  if (resource.sourceUrl.startsWith('r2://')) {
    const parsed = parseR2Uri(resource.sourceUrl);
    if (!parsed) throw new Error('Invalid stored PDF path.');
    const storedFile = await getR2ObjectStream(parsed.key, undefined, parsed.bucket, range || undefined);
    if (!storedFile) throw new Error('Stored PDF file is missing.');
    if (storedFile.contentLength && storedFile.contentLength > MAX_PROTECTED_RESOURCE_BYTES) {
      throw new Error('Resource is larger than the 125MB reader limit.');
    }
    const isPartial = storedFile.status === 206 && Boolean(storedFile.contentRange);
    // Peek only the first chunk to confirm the PDF signature, then stream the rest straight
    // through untouched — this is what lets the reader start receiving pages immediately instead
    // of waiting for the entire file to land on the server first (see getR2ObjectStream). Skipped
    // for a range that doesn't start at byte 0 — see rangeStartsAtZero.
    const reader = storedFile.body.getReader();
    const shouldCheckSignature = resource.fileType === 'pdf' && rangeStartsAtZero(isPartial ? range : null);
    const { done, value: firstChunk } = await reader.read();
    if (shouldCheckSignature) {
      const signature = new TextDecoder().decode((firstChunk || new Uint8Array()).slice(0, PDF_MAGIC_BYTES.length));
      if (signature !== PDF_MAGIC_BYTES) {
        throw new Error('Stored PDF object is not a PDF file. Check the bucket object key/content.');
      }
    }
    const passthrough = new ReadableStream<Uint8Array>({
      async start(controller) {
        if (firstChunk) controller.enqueue(firstChunk);
        if (done) {
          controller.close();
          return;
        }
        try {
          while (true) {
            const next = await reader.read();
            if (next.done) break;
            if (next.value) controller.enqueue(next.value);
          }
          controller.close();
        } catch (error) {
          controller.error(error);
        }
      },
      cancel(reason) {
        void reader.cancel(reason);
      },
    });
    return new Response(passthrough, {
      status: isPartial ? 206 : 200,
      headers: {
        'content-type': storedFile.contentType || 'application/pdf',
        'accept-ranges': 'bytes',
        ...(storedFile.contentLength ? { 'content-length': String(storedFile.contentLength) } : {}),
        ...(isPartial && storedFile.contentRange ? { 'content-range': storedFile.contentRange } : {}),
      },
    });
  }

  const requestInit: RequestInit = {
    redirect: 'follow',
    cache: 'no-store',
    headers: {
      'user-agent': 'ilm-ai-protected-reader/1.0',
      // Best-effort — Google's Drive download servers generally honor Range too, so a page-jump
      // in a Drive-hosted PDF gets the same on-demand fetch instead of always pulling the whole
      // file. If Drive (or a redirect target that isn't Drive) ignores it, the response just
      // comes back 200 with the full body and the code below falls back to that transparently.
      ...(range ? { range } : {}),
    },
    signal: AbortSignal.timeout(45_000),
  };
  let response = await fetch(safeRemoteUrl(resource.sourceUrl), requestInit);
  if (!response.ok && response.status !== 206) throw new Error(`Resource fetch failed (${response.status}).`);

  const contentType = response.headers.get('content-type')?.toLowerCase() || '';
  if (contentType.includes('text/html') && isGoogleDriveDownloadUrl(response.url)) {
    const confirmationUrl = getGoogleDriveConfirmationUrl(response, await response.text());
    if (!confirmationUrl) throw new Error('Google Drive requires a download confirmation that could not be resolved.');
    response = await fetch(confirmationUrl, requestInit);
    if (!response.ok && response.status !== 206) throw new Error(`Resource fetch failed (${response.status}).`);
  }

  if (response.headers.get('content-type')?.toLowerCase().includes('text/html')) {
    throw new Error(
      'Drive returned an HTML page instead of the file. Make the file public with "Anyone with the link".'
    );
  }
  const contentLength = Number(response.headers.get('content-length') || 0);
  if (contentLength > MAX_PROTECTED_RESOURCE_BYTES) {
    throw new Error('Resource is larger than the 125MB reader limit.');
  }
  const isPartial = response.status === 206 && Boolean(response.headers.get('content-range'));
  if (resource.fileType === 'pdf') {
    // Streams progressively now (see peekAndPassthroughPdf) — the one tradeoff versus the old
    // fully-buffered version is that a bad signature/oversize error surfaces as a mid-stream abort
    // rather than a clean pre-flight error response, since the HTTP response has already started
    // by the time the first chunk is checked. Acceptable: that's an admin content-configuration
    // mistake (wrong file linked), not a normal user-facing path. Skipped entirely for a
    // mid-file range response — see rangeStartsAtZero.
    const body = rangeStartsAtZero(isPartial ? range : null) ? peekAndPassthroughPdf(response) : response.body!;
    return new Response(body, {
      status: isPartial ? 206 : 200,
      headers: {
        'content-type': 'application/pdf',
        'accept-ranges': 'bytes',
        ...(contentLength ? { 'content-length': String(contentLength) } : {}),
        ...(isPartial ? { 'content-range': response.headers.get('content-range')! } : {}),
      },
    });
  }
  return response;
}

async function fetchCompanionContext(resource: ProtectedResource) {
  if (!resource.contextTextUrl) return null;
  if (resource.contextTextUrl.startsWith('r2://')) {
    const parsed = parseR2Uri(resource.contextTextUrl);
    if (!parsed) throw new Error('Invalid R2 context path.');
    const storedText = await getR2Text(parsed.key, parsed.bucket);
    if (!storedText) throw new Error('Stored R2 context file is missing.');
    const text = normalizeContextText(storedText);
    if (text.length < 50) throw new Error('Stored context file has too little readable text.');
    return text;
  }
  if (resource.contextTextUrl.startsWith(STORAGE_CONTEXT_PREFIX)) {
    const path = resource.contextTextUrl.slice(STORAGE_CONTEXT_PREFIX.length);
    if (!path || path.includes('..')) throw new Error('Invalid stored context path.');
    const pdfAdmin = createServiceClient() as any;
    const { data, error } = await pdfAdmin.storage.from(RESOURCE_CONTEXT_BUCKET).download(path);
    if (error || !data) throw new Error(`Stored context file could not be loaded: ${error?.message || 'missing file'}`);
    const text = normalizeContextText(await data.text());
    if (text.length < 50) throw new Error('Stored context file has too little readable text.');
    return text;
  }
  const requestInit: RequestInit = {
    redirect: 'follow',
    cache: 'no-store',
    headers: { 'user-agent': 'ilm-ai-context-reader/1.0', accept: 'text/plain' },
    signal: AbortSignal.timeout(30_000),
  };
  let response = await fetch(safeRemoteUrl(resource.contextTextUrl), requestInit);
  if (!response.ok) throw new Error(`Context file fetch failed (${response.status}).`);

  const initialContentType = response.headers.get('content-type')?.toLowerCase() || '';
  if (initialContentType.includes('text/html') && isGoogleDriveDownloadUrl(response.url)) {
    const confirmationUrl = getGoogleDriveConfirmationUrl(response, await response.text());
    if (!confirmationUrl) throw new Error('Google Drive context download confirmation could not be resolved.');
    response = await fetch(confirmationUrl, requestInit);
    if (!response.ok) throw new Error(`Context file fetch failed (${response.status}).`);
  }

  const contentType = response.headers.get('content-type')?.toLowerCase() || '';
  if (contentType.includes('text/html')) {
    throw new Error(
      'The context URL returned an HTML page instead of a .txt file. Set Drive sharing to Anyone with the link.'
    );
  }
  const contentLength = Number(response.headers.get('content-length') || 0);
  if (contentLength > MAX_RESOURCE_CONTEXT_BYTES) {
    throw new Error('The context .txt file exceeds 5 MB. Split it into smaller text files.');
  }

  const text = (await response.text())
    .replace(/^\uFEFF/, '')
    .replace(/\0/g, '')
    .trim();
  if (/^\s*(?:<!doctype\s+html|<html\b)/i.test(text)) {
    throw new Error('The context URL returned a Google Drive HTML page instead of a .txt file.');
  }
  if (text.length < 50) throw new Error('The context .txt file does not contain enough readable text.');
  return text.slice(0, MAX_AI_CONTEXT_CHARACTERS);
}

function normalizeContextText(value: string) {
  return value
    .replace(/^\uFEFF/, '')
    .replace(/\0/g, '')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, MAX_AI_CONTEXT_CHARACTERS);
}

export async function fetchResourceContext(resource: ProtectedResource) {
  if (!resource.contextTextUrl) {
    throw new Error('This resource has no companion .txt file. Attach its extracted text before using AI tools.');
  }

  const companionContext = await fetchCompanionContext(resource);
  if (!companionContext) {
    throw new Error('The companion .txt file could not be read. PDF files are never sent to AI as a fallback.');
  }
  return companionContext;
}

export async function getResourceForProcessing(
  kind: ProtectedResourceKind,
  resourceId: string
): Promise<ProtectedResource | null> {
  // Class Library has no AI-context/background-processing pipeline (no context_text_url column
  // at all) — this function exists for the other three kinds' AI tools queue only.
  if (kind === 'class-library') return null;
  const pdfAdmin = createServiceClient() as any;
  if (kind === 'university-resource') {
    const profile = {
      subscription_tier: 'PRO' as SubscriptionTier,
      board: null,
      grade_level: null,
      college_id: null,
      university_stream: null,
      university_degree: null,
      university_semester: null,
    } satisfies ProfileScope;
    return getUniversityProtectedResource(resourceId, 'light', profile);
  }
  if (kind === 'library') {
    const { data } = await pdfAdmin
      .from('library_resources')
      .select('id, title, drive_url, light_file_url, dark_file_url, file_type, context_text_url')
      .eq('id', resourceId)
      .maybeSingle();
    if (!data) return null;
    const sourceUrl = data.dark_file_url || data.drive_url || data.light_file_url;
    if (!sourceUrl) return null;
    return {
      id: data.id,
      kind,
      title: data.title,
      fileType: data.file_type || 'pdf',
      sourceUrl,
      contextTextUrl: data.context_text_url || null,
      tier: 'PRO',
    };
  }
  if (kind === 'past-paper') {
    const { data } = await pdfAdmin
      .from('past_papers')
      .select('id, year, paper_type, file_url, context_text_url, subjects(name)')
      .eq('id', resourceId)
      .maybeSingle();
    if (!data?.file_url) return null;
    return {
      id: data.id,
      kind,
      title: `${data.subjects?.name || 'Past Paper'} - ${data.year} ${data.paper_type}`,
      fileType: 'pdf',
      sourceUrl: data.file_url,
      contextTextUrl: data.context_text_url || null,
      tier: 'PRO',
    };
  }
  const { data } = await pdfAdmin
    .from('college_resources')
    .select('id, title, resource_type, file_url, light_file_url, dark_file_url, context_text_url')
    .eq('id', resourceId)
    .maybeSingle();
  if (!data) return null;
  const sourceUrl = data.dark_file_url || data.file_url || data.light_file_url;
  if (!sourceUrl) return null;
  return {
    id: data.id,
    kind,
    title: data.title,
    fileType: data.resource_type || 'pdf',
    sourceUrl,
    contextTextUrl: data.context_text_url || null,
    tier: 'PRO',
  };
}
