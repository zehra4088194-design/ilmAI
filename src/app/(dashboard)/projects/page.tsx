import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, Orbit, Sprout } from 'lucide-react';
import { PROJECTS } from '@/lib/projects/catalog';
import { SpaceDirectory } from '@/components/features/projects/SpaceDirectory';

export const metadata: Metadata = { title: 'Projects' };

export default function ProjectsPage() {
  return (
    <section className="mx-auto w-full max-w-6xl space-y-7">
      <div>
        <p className="text-primary mb-2 text-xs font-semibold tracking-widest uppercase">Interactive learning</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Projects</h1>
        <p className="text-muted-foreground mt-2 max-w-2xl">Choose a project, experiment or mission directly. Learn by doing.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {PROJECTS.map((project) => {
          const space = project.slug === 'space-exploration';
          const Icon = space ? Orbit : Sprout;
          return (
            <Link href={project.href} prefetch={false} key={project.slug} className={`group relative flex min-w-0 items-center gap-4 overflow-hidden rounded-2xl p-4 text-white sm:p-5 ${space ? 'bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-800' : 'bg-gradient-to-br from-emerald-950 via-teal-900 to-green-700'}`}>
              <div className="relative grid size-16 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/10"><Icon aria-hidden className="size-10 text-white/90" strokeWidth={1.2} /></div>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium text-white/70">{project.subtitle}</span>
                <span className="mt-1 block text-lg font-semibold">{project.title}</span>
                <span className="mt-1 block text-xs text-white/80">{space ? 'Open full space explorer' : 'Explore biology, plants and photosynthesis'}</span>
              </span>
              <ArrowUpRight className="size-5 shrink-0 text-white/80 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          );
        })}
      </div>
      <div className="space-y-1">
        <p className="text-primary text-xs font-semibold tracking-widest uppercase">Space Exploration</p>
        <h2 className="text-2xl font-bold tracking-tight">Pick your next activity</h2>
        <p className="text-muted-foreground text-sm">Experiments, journeys, real spacecraft and reference tools, organized in one place.</p>
      </div>
      <SpaceDirectory />
    </section>
  );
}
