import { Metadata } from 'next';
import { ChatInterface } from '@/components/features/ai-tutor/ChatInterface';
export const metadata: Metadata = { title: 'AI Tutor' };
export default function AiTutorPage() {
  return <ChatInterface />;
}
