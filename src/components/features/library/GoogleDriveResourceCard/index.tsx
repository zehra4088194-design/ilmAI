'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  DownloadCloud,
  Eye,
  FileType2,
  HardDriveDownload,
  Loader2,
  Maximize2,
  Printer,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/hooks/auth/useAuth';
import { usePlatformSettings } from '@/hooks/usePlatformSettings';
import { saveProtectedResourceOffline } from '@/lib/offline/resources';
import { useOfflineSaved } from '@/hooks/offline/useOfflineSaved';
import { ProtectedResourceReader } from '@/components/features/resources/ProtectedResourceReader';
import { ResourceAiTools } from '@/components/features/resources/ResourceAiTools';
import { getGoogleDriveThumbnailUrl } from '@/lib/utils/filePreview';
import { isDarkThemeId } from '@/lib/constants/themes';
import { resolvePdfThemeMode } from '@/lib/platform-settings/shared';
import { getGoogleDriveDownloadUrl } from '@/lib/constants';
import { ResourceMistakeReportForm } from '@/components/features/resources/ResourceMistakeReportForm';
import { getStoreStudyNotePath } from '@/lib/library/storeStudyNoteEligibility';

export interface DriveResourceData {
  id: string;
  title: string;
  description?: string | null;
  // A pairing scheme is an exam-format reference (marks per section, question counts) — there is
  // no "content" in it to summarize or build a comprehension test from, so the AI Summary /
  // Test-from-this-file / chapter-MCQ tools below are hidden for it and shown for every other
  // resource type as before.
  resourceType?: 'text_book' | 'notes' | 'pairing_scheme' | 'guess_paper';
  fileType?: string | null;
  subjectName?: string | null;
  subjectColor?: string | null;
  chapterName?: string | null;
  bookTitle?: string | null;
  hasContextText?: boolean;
  savedQuestionsReady?: boolean;
  driveUrl?: string | null;
  driveFileId?: string | null;
  lightFileUrl?: string | null;
  darkFileUrl?: string | null;
  storePurchasable?: boolean;
}

export function GoogleDriveResourceCard({
  resource,
  autoOpen = false,
  relatedLinks = [],
}: {
  resource: DriveResourceData;
  autoOpen?: boolean;
  // A few sibling files from the same subject/chapter — capped by the caller, not fetched here.
  relatedLinks?: { id: string; title: string; href: string }[];
}) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const settings = usePlatformSettings();
  const mode = resolvePdfThemeMode(settings.pdfThemeMode, isDarkThemeId(theme));
  const tier = user?.subscriptionTier || 'FREE';
  const canDownload = settings.subscriptionPlans[tier].access.downloadPDF;
  const [readerOpen, setReaderOpen] = useState(autoOpen);
  const [downloading, setDownloading] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [thumbnailFailed, setThumbnailFailed] = useState(false);
  const { saved: savedOffline, markSaved } = useOfflineSaved('library', resource.id, mode);
  const readerSourceUrl =
    mode === 'dark'
      ? resource.darkFileUrl || resource.lightFileUrl || resource.driveUrl || null
      : resource.lightFileUrl || resource.driveUrl || resource.darkFileUrl || null;
  const thumbnailUrl = getGoogleDriveThumbnailUrl(readerSourceUrl);

  useEffect(() => {
    if (autoOpen) setReaderOpen(true);
  }, [autoOpen]);

  useEffect(() => setThumbnailFailed(false), [thumbnailUrl]);

  const saveForOffline = async () => {
    setDownloading(true);
    try {
      await saveProtectedResourceOffline({
        resourceId: resource.id,
        kind: 'library',
        mode,
        title: resource.title,
        savedAt: new Date().toISOString(),
      });
      await fetch('/api/offline/download-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource_type: 'textbook', resource_id: resource.id, device_hint: navigator.userAgent }),
      }).catch(() => undefined);
      markSaved();
      toast.success('Saved in your Ilm AI Downloads.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Offline save failed.');
    } finally {
      setDownloading(false);
    }
  };

  // Open the dedicated Store Study Notes detail route. The Store handoff endpoint preserves the
  // deep link while signing a logged-in ilmAI user into the separate Store Supabase account.
  const orderPrintedNotes = async () => {
    setOrdering(true);
    try {
      const destination = getStoreStudyNotePath(resource.id);
      window.open(`/api/store-handoff?next=${encodeURIComponent(destination)}`, '_blank', 'noopener,noreferrer');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not open the Store.');
    } finally {
      setOrdering(false);
    }
  };

  return (
    <Card className="group border-border/70 bg-card/85 hover:border-primary/35 overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-xl">
      <div className="from-primary/10 via-background relative flex aspect-[4/3] items-center justify-center overflow-hidden border-b bg-gradient-to-br to-cyan-500/10">
        {thumbnailUrl && !thumbnailFailed ? (
          <img
            src={thumbnailUrl}
            alt={`${resource.title} PDF preview`}
            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
            onError={() => setThumbnailFailed(true)}
          />
        ) : (
          <div className="border-primary/20 bg-background/75 flex h-20 w-20 items-center justify-center rounded-3xl border shadow-lg">
            <BookOpen className="text-primary h-9 w-9" />
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/70 to-transparent p-3 pt-10 text-white">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1 text-[11px] font-semibold backdrop-blur-sm">
            <Eye className="h-3.5 w-3.5" /> PDF preview
          </span>
          <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-medium backdrop-blur-sm">
            No sign-up needed
          </span>
        </div>
      </div>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {resource.subjectName && (
            <Badge variant="outline" style={{ borderColor: `${resource.subjectColor || '#7c3aed'}60` }}>
              {resource.subjectName}
            </Badge>
          )}
          {resource.chapterName && <Badge variant="secondary">{resource.chapterName}</Badge>}
          {resource.hasContextText && (
            <Badge variant="success">
              <CheckCircle2 className="mr-1 h-3 w-3" /> Companion text available
            </Badge>
          )}
          {resource.resourceType !== 'pairing_scheme' && resource.savedQuestionsReady && (
            <Badge variant="success">
              <CheckCircle2 className="mr-1 h-3 w-3" /> Saved questions ready
            </Badge>
          )}
          {resource.fileType && (
            <Badge variant="outline">
              <FileType2 className="mr-1 h-3 w-3" />
              {resource.fileType.toUpperCase()}
            </Badge>
          )}
        </div>
        <div>
          {resource.bookTitle && (
            <p className="text-primary mb-1 truncate text-xs font-semibold">{resource.bookTitle}</p>
          )}
          <h3 className="line-clamp-2 min-h-10 text-sm font-semibold">{resource.title}</h3>
          {resource.description && (
            <p className="text-muted-foreground mt-1 line-clamp-2 text-xs">{resource.description}</p>
          )}
        </div>
        <Button variant="gradient" size="sm" className="w-full" onClick={() => setReaderOpen(true)}>
          <Maximize2 className="h-3.5 w-3.5" />
          Read PDF
        </Button>
        {resource.resourceType === 'pairing_scheme' ? null : user ? (
          <ResourceAiTools kind="library" resourceId={resource.id} />
        ) : (
          <Button asChild variant="outline" size="sm" className="w-full">
            <Link
              href={`/login?redirect=${encodeURIComponent(typeof window === 'undefined' ? '/library' : window.location.pathname + window.location.search)}`}
            >
              Sign in for AI tools
            </Link>
          </Button>
        )}
        {user && canDownload ? (
          <Button
            variant={savedOffline ? 'secondary' : 'outline'}
            size="sm"
            className="w-full"
            onClick={saveForOffline}
            disabled={downloading}
          >
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : savedOffline ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <DownloadCloud className="h-3.5 w-3.5" />
            )}
            {savedOffline ? 'Saved offline' : 'Save in app'}
          </Button>
        ) : user ? (
          <Button asChild variant="outline" size="sm" className="w-full">
            <Link href="/subscription">
              <DownloadCloud className="h-3.5 w-3.5" />
              Save in app <Badge className="ml-1 text-[10px]">Pro</Badge>
            </Link>
          </Button>
        ) : null}
        {resource.driveFileId && (
          <Button asChild variant="outline" size="sm" className="w-full">
            <a href={getGoogleDriveDownloadUrl(resource.driveFileId)} target="_blank" rel="noopener noreferrer">
              <HardDriveDownload className="h-3.5 w-3.5" />
              Download
            </a>
          </Button>
        )}
        {resource.storePurchasable === true && readerSourceUrl && (
          <Button
            variant="outline"
            size="sm"
            className="w-full border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300"
            onClick={orderPrintedNotes}
            disabled={ordering}
          >
            {ordering ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
            Order printed notes
          </Button>
        )}
        {relatedLinks.length > 0 && (
          <div className="border-border/60 space-y-1.5 border-t pt-3">
            <p className="text-muted-foreground text-[10px] font-semibold tracking-wide uppercase">More like this</p>
            <div className="flex flex-wrap gap-1.5">
              {relatedLinks.map((link) => (
                <Link
                  key={link.id}
                  href={link.href}
                  className="bg-primary/10 text-primary hover:bg-primary/20 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors"
                >
                  {link.title}
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              ))}
            </div>
          </div>
        )}
        <ResourceMistakeReportForm resourceTitle={resource.title} resourceId={resource.id} />
      </CardContent>
      <ProtectedResourceReader
        open={readerOpen}
        onClose={() => setReaderOpen(false)}
        kind="library"
        resourceId={resource.id}
        mode={mode}
        title={resource.title}
        sourceUrl={readerSourceUrl}
      />
    </Card>
  );
}
