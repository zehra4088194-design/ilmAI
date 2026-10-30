import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { ArrowRight, BookOpen, CalendarDays, Clock3, Sparkles } from 'lucide-react';
import { Navbar } from '@/components/features/landing/Navbar';
import { LandingFooter } from '@/components/features/landing/Footer';
import { SmartAdCard } from '@/components/features/ads/SmartAdCard';
import { BLOG_POSTS, type BlogPost } from '@/content/blog-posts';
import { getSiteUrl } from '@/lib/utils/siteUrl';

export const metadata: Metadata = {
  title: 'Study Guides for Pakistani Students',
  description:
    'Practical, original study guides on board-exam preparation, past papers, time management, MCQ practice, AI tutoring, and responsible online learning for students in Pakistan and India.',
  alternates: { canonical: '/blog' },
  openGraph: {
    type: 'website',
    url: '/blog',
    title: 'Study Guides for Pakistani Students | ilm AI',
    description:
      'Detailed study methods for board exams, past-paper practice, time management, MCQs, and responsible AI learning.',
  },
};

function formatDate(date: string) {
  return new Intl.DateTimeFormat('en-PK', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

function categoryAnchor(category: string) {
  return category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

const SORTED_POSTS = [...BLOG_POSTS].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
const LATEST_SLUG = SORTED_POSTS[0]?.slug;

const CATEGORY_GROUPS = Array.from(
  SORTED_POSTS.reduce((groups, post) => {
    const existing = groups.get(post.category) ?? [];
    existing.push(post);
    groups.set(post.category, existing);
    return groups;
  }, new Map<string, BlogPost[]>())
)
  .map(([category, posts]) => ({ category, posts }))
  .sort((a, b) => b.posts[0].publishedAt.localeCompare(a.posts[0].publishedAt));

export default async function BlogPage() {
  const nonce = (await headers()).get('x-nonce') || undefined;
  const siteUrl = getSiteUrl();

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    '@id': `${siteUrl}/blog#blog`,
    name: 'ilm AI Learning Library',
    description:
      'Original study guides on board-exam preparation, past papers, AI tutoring, and online learning for Pakistani and Indian students.',
    url: `${siteUrl}/blog`,
    publisher: { '@type': 'Organization', name: 'ilm AI', url: siteUrl },
    blogPost: SORTED_POSTS.map((post, index) => ({
      '@type': 'BlogPosting',
      position: index + 1,
      headline: post.title,
      description: post.description,
      url: `${siteUrl}/blog/${post.slug}`,
      datePublished: post.publishedAt,
      dateModified: post.updatedAt,
      articleSection: post.category,
      author: { '@type': 'Organization', name: 'ilm AI Editorial Team', url: `${siteUrl}/about` },
    })),
  };

  return (
    <div className="bg-background min-h-screen">
      <Navbar />
      <main>
        <section className="border-border/60 to-background border-b bg-gradient-to-b from-violet-950/40 px-4 pt-32 pb-14">
          <div className="mx-auto max-w-5xl">
            <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-violet-300">
              <BookOpen className="h-4 w-4" />
              ilm AI Learning Library
            </div>
            <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
              Study methods you can use, test, and improve
            </h1>
            <p className="text-muted-foreground mt-5 max-w-3xl text-lg leading-8">
              {BLOG_POSTS.length} detailed guides for students preparing for board exams, college coursework, and
              university study. Every article explains a practical process you can run yourself—no shortcuts, no
              guaranteed-score claims.
            </p>
            <div className="text-muted-foreground mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              <span className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-violet-300" />
                Free to read, no sign-up required
              </span>
              <span className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-violet-300" />
                Updated {formatDate(SORTED_POSTS[0].updatedAt)}
              </span>
            </div>
          </div>
        </section>

        <nav aria-label="Browse guides by topic" className="border-border/60 bg-card/40 border-b px-4 py-5">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2">
            <span className="text-muted-foreground mr-1 text-xs font-bold tracking-wide uppercase">Topics</span>
            {CATEGORY_GROUPS.map((group) => (
              <a
                key={group.category}
                href={`#${categoryAnchor(group.category)}`}
                className="border-border/70 hover:border-violet-500/50 hover:text-violet-300 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors"
              >
                {group.category} ({group.posts.length})
              </a>
            ))}
          </div>
        </nav>

        <div className="px-4 py-14">
          <div className="mx-auto grid max-w-5xl gap-14">
            {CATEGORY_GROUPS.map((group) => (
              <section key={group.category} id={categoryAnchor(group.category)} aria-labelledby={`${categoryAnchor(group.category)}-heading`}>
                <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
                  <h2 id={`${categoryAnchor(group.category)}-heading`} className="text-2xl font-bold tracking-tight sm:text-3xl">
                    {group.category}
                  </h2>
                  <span className="text-muted-foreground text-sm">
                    {group.posts.length} {group.posts.length === 1 ? 'guide' : 'guides'}
                  </span>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  {group.posts.map((post) => (
                    <article
                      key={post.slug}
                      className="border-border/70 bg-card/60 flex flex-col rounded-2xl border p-6 shadow-sm transition-colors hover:border-violet-500/40"
                    >
                      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                        {post.slug === LATEST_SLUG ? (
                          <span className="rounded-full bg-violet-500/15 px-2.5 py-1 font-semibold text-violet-300">
                            Latest
                          </span>
                        ) : null}
                        <span className="text-muted-foreground flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5" />
                          <time dateTime={post.updatedAt}>
                            {post.updatedAt === post.publishedAt ? 'Published' : 'Updated'} {formatDate(post.updatedAt)}
                          </time>
                        </span>
                        <span className="text-muted-foreground flex items-center gap-1.5">
                          <Clock3 className="h-3.5 w-3.5" />
                          {post.readingMinutes} min read
                        </span>
                      </div>
                      <h3 className="text-xl leading-snug font-bold">
                        <Link href={`/blog/${post.slug}`} className="transition-colors hover:text-violet-300">
                          {post.title}
                        </Link>
                      </h3>
                      <p className="text-muted-foreground mt-3 flex-1 text-sm leading-6">{post.excerpt}</p>
                      <Link
                        href={`/blog/${post.slug}`}
                        className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-violet-300 hover:text-violet-200"
                      >
                        Read the complete guide <ArrowRight className="h-4 w-4" />
                      </Link>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
          <div className="mx-auto mt-14 max-w-5xl">
            <SmartAdCard slot="store_products" googleAdSlot="1339708149" fluidFormat={false} />
          </div>
        </div>
      </main>
      <LandingFooter />
      <script
        nonce={nonce}
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }}
      />
    </div>
  );
}
