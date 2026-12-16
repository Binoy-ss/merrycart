import type { Metadata } from 'next';
import TermsContent from '@/components/TermsContent';

export const metadata: Metadata = { title: 'Terms & Conditions' };

export default function TermsPage() {
  return (
    <div className="container-page max-w-4xl py-10">
      <h1 className="text-3xl sm:text-4xl">നിബന്ധനകളും വ്യവസ്ഥകളും (Terms &amp; Conditions)</h1>
      <div className="mt-6">
        <TermsContent />
      </div>
    </div>
  );
}