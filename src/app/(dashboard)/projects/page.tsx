import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, Orbit, Sprout } from 'lucide-react';
import { PROJECTS } from '@/lib/projects/catalog';

export const metadata: Metadata = { title: 'Projects' };

export default function ProjectsPage() {
  return (
    <section className="mx-auto w-full max-w-5xl space-y-6">
      <div>
        <p className="text-primary mb-2 text-xs font-semibold tracking-widest uppercase">Interactive learning</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Projects</h1>
        <p className="text-muted-foreground mt-2 max-w-2xl">Discover science by exploring, experimenting and following your curiosity.</p>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {PROJECTS.map((project) => {
          const space = project.slug === 'space-exploration';
          const Icon = space ? Orbit : Sprout;
          return (
            <article key={project.slug} className="bg-card border-border flex min-w-0 flex-col overflow-hidden rounded-2xl border shadow-sm">
              <div className={`relative flex h-40 items-center justify-center overflow-hidden ${space ? 'bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-800' : 'bg-gradient-to-br from-emerald-950 via-teal-900 to-green-700'}`}>
                <div aria-hidden className="absolute size-48 rounded-full border border-white/15" />
                <div aria-hidden className="absolute size-36 rounded-full border border-white/10" />
                <Icon aria-hidden className="relative size-20 text-white/90" strokeWidth={1.2} />
              </div>
              <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6">
                <div>
                  <p className="text-muted-foreground text-xs font-medium">{project.subtitle}</p>
                  <h2 className="mt-1 text-xl font-semibold">{project.title}</h2>
                </div>
                <p className="text-muted-foreground flex-1 text-sm leading-relaxed">{project.description}</p>
                <div className="flex flex-wrap gap-2">
                  {project.tags.map((tag) => <span key={tag} className="bg-muted text-muted-foreground rounded-full px-2.5 py-1 text-xs">{tag}</span>)}
                </div>
                <Link href={project.href} prefetch={false} className="bg-primary text-primary-foreground flex min-h-11 items-center justify-between rounded-xl px-4 py-2.5 text-sm font-semibold hover:opacity-90 focus-visible:outline-2">
                  Explore {project.title}<ArrowUpRight className="size-4" aria-hidden />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
