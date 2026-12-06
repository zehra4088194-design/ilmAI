import { describe, expect, it } from 'vitest';
import { PROJECTS, getProject, getProjectForDocument, PROJECT_DOCUMENT_CSP } from '@/lib/projects/catalog';
import { getDestinationSuggestions } from '@/lib/navigation/destinations';

describe('Study Projects', () => {
  it('has exactly the two requested fixed routes', () => {
    expect(PROJECTS.map((p) => p.slug)).toEqual(['space-exploration', 'plants']);
    expect(new Set(PROJECTS.map((p) => p.href)).size).toBe(2);
    for (const p of PROJECTS) {
      expect(getProject(p.slug)).toEqual(p);
      expect(getProjectForDocument(p.documentPath)).toEqual(p);
    }
  });
  it('limits the document framing policy to the two exact documents', () => {
    for (const path of ['/projects', '/project-experiences/plants', '/project-experiences/plants/other.html', '/project-experiences/plants/index.html/extra', '/api/auth']) expect(getProjectForDocument(path)).toBeUndefined();
    expect(getProject('../admin')).toBeUndefined();
    expect(PROJECT_DOCUMENT_CSP).toContain("script-src 'self'");
    expect(PROJECT_DOCUMENT_CSP).not.toContain('unsafe-eval');
    expect(PROJECT_DOCUMENT_CSP).toContain("frame-ancestors 'self'");
    expect(PROJECT_DOCUMENT_CSP).toContain("form-action 'none'");
  });
  it('finds Projects in navigation search', () => {
    expect(getDestinationSuggestions('plants')).toContainEqual(expect.objectContaining({ href: '/projects' }));
    expect(getDestinationSuggestions('space exploration')).toContainEqual(expect.objectContaining({ href: '/projects' }));
  });
});
