import LegalBackButton from '@/components/legal-back-button'

export const metadata = {
  title: 'Terms of Service — Plated',
}

export default function TermsPage() {
  return (
    <div className="flex flex-col min-h-full pb-10">
      <div className="px-4 pt-6 pb-4 flex items-center gap-3">
        <LegalBackButton />
        <h1 className="text-lg font-bold text-foreground">Terms of Service</h1>
      </div>

      <div className="px-4 flex flex-col gap-6 text-sm text-muted-foreground leading-relaxed">
        <div className="rounded-xl border border-border bg-accent px-4 py-3 text-foreground">
          Placeholder content — replace with reviewed terms before submitting to the
          App Store.
        </div>

        <p>Last updated: [date]</p>

        <Section title="Accepting these terms">
          <p>
            By creating an account or using Plated, you agree to these Terms of
            Service and our Privacy Policy. If you don&apos;t agree, please don&apos;t
            use the app.
          </p>
        </Section>

        <Section title="Your account">
          <p>
            You&apos;re responsible for the activity on your account and for keeping
            your login credentials secure. You must be at least 13 years old to use
            Plated.
          </p>
        </Section>

        <Section title="Content you create">
          <p>
            You retain ownership of the recipes, photos, ratings, and comments you
            post. By posting content, you grant Plated a license to display, store,
            and distribute it within the app so other users can discover it.
          </p>
        </Section>

        <Section title="Plated Premium">
          <p>
            Plated Premium is a recurring monthly subscription billed through Stripe.
            You can cancel anytime from the Subscription screen — you&apos;ll keep
            access until the end of your current billing period, after which your
            account reverts to the free plan. Charges are non-refundable except as
            required by law.
          </p>
        </Section>

        <Section title="Acceptable use">
          <p>
            Don&apos;t post content that&apos;s illegal, infringing, harassing, or
            harmful. We may remove content or suspend accounts that violate these
            terms.
          </p>
        </Section>

        <Section title="Disclaimer">
          <p>
            Plated is provided &quot;as is.&quot; Recipe matching and ingredient
            suggestions are provided for convenience — always use your own judgment
            regarding food safety, allergens, and dietary restrictions.
          </p>
        </Section>

        <Section title="Termination">
          <p>
            You can stop using Plated and delete your account at any time. We may
            suspend or terminate accounts that violate these terms.
          </p>
        </Section>

        <Section title="Changes to these terms">
          <p>
            We may update these terms from time to time. We&apos;ll notify you of
            material changes through the app or by email.
          </p>
        </Section>

        <Section title="Contact us">
          <p>
            Questions about these terms? Email us at{' '}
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
