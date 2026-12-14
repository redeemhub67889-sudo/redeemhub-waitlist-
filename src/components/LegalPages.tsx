import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface LegalPageProps {
  page: 'privacy' | 'terms';
  contactEmail: string;
  onNavigate: (path: string) => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({ page, contactEmail, onNavigate }) => {
  const isPrivacy = page === 'privacy';

  return (
    <main className="relative z-10 mx-auto max-w-3xl px-4 sm:px-6 py-12 sm:py-16">
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="inline-flex items-center gap-2 rounded-lg nb-btn-secondary px-3.5 py-2 text-xs font-bold cursor-pointer mb-6"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to REDEEMHUB VIP ACCESS</span>
      </button>

      <article className="nb-card rounded-2xl p-6 sm:p-10 space-y-6 text-sm text-[#111827]/85 leading-relaxed">
        <header className="border-b-2 border-[#111827] pb-5">
          <p className="font-mono text-xs font-bold tracking-[0.2em] uppercase text-[#FF5701]">
            REDEEMHUB Legal
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-[#111827]">
            {isPrivacy ? 'Privacy Policy' : 'Terms and Conditions'}
          </h1>
          <p className="mt-1 text-xs font-medium text-[#111827]/65">
            Effective for REDEEMHUB VIP ACCESS Waitlist
          </p>
        </header>

        {isPrivacy ? (
          <>
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-[#111827]">1. Information We Collect</h2>
              <p>
                When you join the REDEEMHUB VIP waitlist, we collect only the email address you submit, the timestamp of your verification, and basic anti-spam network telemetry needed to protect queue integrity.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-[#111827]">2. How We Use Your Email</h2>
              <p>
                Your email address is used strictly to reserve your sequential VIP queue number and notify you when REDEEMHUB opens VIP access. We also cache your waitlist confirmation in your browser&apos;s local storage so you see your confirmation status immediately on return visits. We never sell or expose waitlist email addresses publicly.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-[#111827]">3. Security &amp; Retention</h2>
              <p>
                Waitlist entries are stored securely on our server so your queue position remains intact through launch.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-[#111827]">4. Contact</h2>
              <p>
                For privacy or deletion inquiries, contact{' '}
                <a href={`mailto:${contactEmail}`} className="font-bold text-[#111827] hover:text-[#FF5701] underline decoration-2 underline-offset-4">
                  {contactEmail}
                </a>.
              </p>
            </section>
          </>
        ) : (
          <>
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-[#111827]">1. VIP Waitlist Eligibility</h2>
              <p>
                Entry to the REDEEMHUB VIP waitlist requires a valid email address verified through our one-time passcode system. Automated, bulk, or duplicate registrations are prohibited and may be filtered to preserve fair queue order.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-[#111827]">2. Sequential Queue Position</h2>
              <p>
                Confirmed VIP queue numbers are assigned sequentially upon successful email verification. Queue positions are non-transferable and tied solely to the verified email address.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-[#111827]">3. Launch Offers &amp; Availability</h2>
              <p>
                Early access windows, launch promotions, and marketplace availability are subject to official launch schedules published by REDEEMHUB.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-[#111827]">4. Contact</h2>
              <p>
                Questions regarding these terms may be sent to{' '}
                <a href={`mailto:${contactEmail}`} className="font-bold text-[#111827] hover:text-[#FF5701] underline decoration-2 underline-offset-4">
                  {contactEmail}
                </a>.
              </p>
            </section>
          </>
        )}
      </article>
    </main>
  );
};
