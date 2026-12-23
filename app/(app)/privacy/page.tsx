import LegalBackButton from '@/components/legal-back-button'

export const metadata = {
  title: 'Privacy Policy — Plated',
}

export default function PrivacyPage() {
  return (
    <div className="flex flex-col min-h-full pb-10">
      <div className="px-4 pt-6 pb-4 flex items-center gap-3">
        <LegalBackButton />
        <h1 className="text-lg font-bold text-foreground">Privacy Policy</h1>
      </div>

      <div className="px-4 flex flex-col gap-6 text-sm text-muted-foreground leading-relaxed">
        <div className="rounded-xl border border-border bg-accent px-4 py-3 text-foreground">
          Placeholder content — replace with your reviewed privacy policy before
          submitting to the App Store. Apple requires a working, accurate privacy
          policy link for review.
        </div>

        <p>Last updated: [date]</p>

        <Section title="Information we collect">
          <p>
            Plated collects the information you provide directly, such as your name,
            email address, profile details, and any recipes, photos, ratings, or
            comments you create. We also collect information automatically, such as
            device information, app usage, and log data.
          </p>
        </Section>

        <Section title="How we use your information">
          <p>
            We use your information to provide and improve Plated&apos;s features —
            matching recipes to your ingredients and appliances, personalizing your
            feed, processing subscription payments, and communicating with you about
            your account.
          </p>
        </Section>

        <Section title="Sharing your information">
          <p>
            We do not sell your personal information. We share information with
            service providers who help us operate Plated — for example, Supabase for
            authentication and data storage, and Stripe for payment processing — only
            as needed to provide the service.
          </p>
        </Section>

        <Section title="Your choices">
          <p>
            You can update or delete your profile information at any time from
            Account settings. You can control notification preferences from the
            Notifications screen. To request deletion of your account and associated
            data, contact us at{' '}
            <a href="mailto:support@example.com" className="text-foreground underline">
              support@example.com
            </a>
            .
          </p>
        </Section>

        <Section title="Data retention and security">
          <p>
            We retain your information for as long as your account is active or as
            needed to provide the service. We use industry-standard measures to
            protect your information, but no method of transmission or storage is
            100% secure.
          </p>
        </Section>

        <Section title="Children's privacy">
          <p>
            Plated is not directed at children under 13, and we do not knowingly
            collect personal information from children under 13.
          </p>
        </Section>

        <Section title="Changes to this policy">
          <p>
            We may update this privacy policy from time to time. We&apos;ll notify
            you of material changes through the app or by email.
          </p>
        </Section>

        <Section title="Contact us">
          <p>
            Questions about this policy? Email us at{' '}
            <a href="mailto:support@example.com" className="text-foreground underline">
              support@example.com
            </a>
            .
          </p>
        </Section>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  )
}
