import { Metadata } from 'next';
import { RegisterForm } from '@/components/features/auth/RegisterForm';
import { getPlatformSettings } from '@/lib/platform-settings/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Register - ilm AI' };

export default async function RegisterPage() {
  const settings = await getPlatformSettings();
  return <RegisterForm institutionAccessEnabled={settings.institutionAccessEnabled} />;
}
