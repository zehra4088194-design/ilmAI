export const PROJECTS = [
  {
    slug: 'space-exploration',
    title: 'Space Exploration',
    subtitle: 'Apsis · Physics & astronomy',
    description: 'Zoom from Earth through the Solar System, nearby stars, the Milky Way and the observable universe. Launch missions and explore interactive physics labs.',
    tags: ['Space', 'Missions', 'Simulations'],
    href: '/projects/space-exploration',
    documentPath: '/project-experiences/space-exploration/index.html',
  },
  {
    slug: 'plants',
    title: 'Plants',
    subtitle: 'Life Zoom · Biology',
    description: 'Explore living plants, leaves, cells, chloroplasts, molecules and atoms. Discover photosynthesis through interactive models, labs and guided missions.',
    tags: ['Biology', '3D exploration', 'English & Urdu'],
    href: '/projects/plants',
    documentPath: '/project-experiences/plants/index.html',
  },
] as const;

export type StudyProject = (typeof PROJECTS)[number];
export const getProject = (slug: string) => PROJECTS.find((project) => project.slug === slug);
export const getProjectForDocument = (pathname: string) => PROJECTS.find((project) => project.documentPath === pathname);

// Only the two trusted, build-time static documents use external module scripts
// without Next's per-request nonce. The main-site CSP is not relaxed.
export const PROJECT_DOCUMENT_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "media-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');
