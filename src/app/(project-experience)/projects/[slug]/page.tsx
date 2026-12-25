import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getProject } from '@/lib/projects/catalog';
import { spaceEntryHref, spaceEntryTitle } from '@/lib/projects/space-directory';
import { ProjectFrame } from '@/components/features/projects/ProjectFrame';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ entry?: string | string[] }> };
export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = getProject((await params).slug);
  return { title: project?.title ?? 'Project', robots: { index: false, follow: false } };
}
export default async function ProjectExperiencePage({ params, searchParams }: Props) {
  const project = getProject((await params).slug);
  if (!project) notFound();
  const { entry } = await searchParams;
  const selectedEntry = project.slug === 'space-exploration' && typeof entry === 'string' ? spaceEntryTitle(entry) : undefined;
  const title = selectedEntry ?? project.title;
  const href = selectedEntry && typeof entry === 'string' ? spaceEntryHref(entry) : project.href;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?redirect=${encodeURIComponent(href)}`);
  const ready = existsSync(join(process.cwd(), 'public', project.documentPath.slice(1)));
  return (
    <div className="fixed inset-0 z-[80] flex min-h-0 flex-col bg-slate-950 text-white">
      <header className="flex min-h-12 shrink-0 items-center gap-3 border-b border-white/10 bg-slate-950 px-3 sm:px-5">
        <Link href="/projects" prefetch={false} className="flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-2 text-sm text-slate-300 hover:bg-white/10 hover:text-white">
          <ArrowLeft className="size-4" aria-hidden /> Projects
        </Link>
        <h1 className="truncate text-sm font-semibold">{title}</h1>
      </header>
      {ready ? <ProjectFrame documentPath={project.documentPath} title={title} /> : (
        <div role="status" className="grid flex-1 place-items-center p-6 text-center text-slate-300">
          <div><p className="font-semibold text-white">Project temporarily unavailable</p>
          <p className="mt-2 text-sm">Please return to Projects and try again after deployment.</p></div>
        </div>
      )}
    </div>
  );
}
