import type { Metadata } from 'next';
import ReplyForm from '@/components/ReplyForm';

export const metadata: Metadata = { title: 'A few questions about your website', description: 'Tap your answers and send them back on WhatsApp.', robots: { index: false } };

export default function Reply() {
  return (
    <>
      <header className="top"><span className="brand">BriefReady</span></header>
      <ReplyForm />
    </>
  );
}
