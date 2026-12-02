import { Metadata } from 'next';
import { LoginForm } from '@/components/features/auth/LoginForm';
import { getPlatformSettings } from '@/lib/platform-settings/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Login - ilm AI' };

export default async function LoginPage() {
  const settings = await getPlatformSettings();
  return <LoginForm institutionAccessEnabled={settings.institutionAccessEnabled} />;
}
