import { redirect } from 'next/navigation';

// Old bookmarks should return to a working Study screen, not a broken generator.
export default function RetiredImageGeneratorPage() {
  redirect('/dashboard');
}
