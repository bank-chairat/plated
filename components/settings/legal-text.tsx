// Placeholder text: replace both with reviewed versions before submitting to
// the App Store. Apple requires a working, accurate privacy policy.

export function PrivacyText() {
  return (
    <LegalText>
          <LegalSection title="Information we collect">
            <p>
              Plated collects the information you provide directly, such as your
              name, email address, profile details, and any recipes, photos,
              ratings, or comments you create. We also collect information
              automatically, such as device information, app usage, and log data.
            </p>
          </LegalSection>

          <LegalSection title="How we use your information">
            <p>
              We use your information to provide and improve Plated&apos;s features
              — matching recipes to your ingredients and appliances, personalizing
              your feed, processing subscription payments, and communicating with
              you about your account.
            </p>
          </LegalSection>

          <LegalSection title="Sharing your information">
            <p>
              We do not sell your personal information. We share information with
              service providers who help us operate Plated — for example, Supabase
              for authentication and data storage, and Stripe for payment
              processing — only as needed to provide the service.
            </p>
          </LegalSection>

          <LegalSection title="Your choices">
            <p>
              You can update or delete your profile information at any time from
              Account settings. You can control notification preferences from the
              Notifications screen. To request deletion of your account and
              associated data, contact us at{' '}
              <a href="mailto:support@example.com" className="text-foreground underline">
                support@example.com
              </a>
              .
            </p>
          </LegalSection>

          <LegalSection title="Data retention and security">
            <p>
              We retain your information for as long as your account is active or
              as needed to provide the service. We use industry-standard measures
              to protect your information, but no method of transmission or
              storage is 100% secure.
            </p>
          </LegalSection>

          <LegalSection title="Children's privacy">
            <p>
              Plated is not directed at children under 13, and we do not knowingly
              collect personal information from children under 13.
            </p>
          </LegalSection>

          <LegalSection title="Changes to this policy">
            <p>
              We may update this privacy policy from time to time. We&apos;ll
              notify you of material changes through the app or by email.
            </p>
          </LegalSection>

          <LegalSection title="Contact us">
            <p>
              Questions about this policy? Email us at{' '}
              <a href="mailto:support@example.com" className="text-foreground underline">
                support@example.com
              </a>
              .
            </p>
          </LegalSection>
    </LegalText>
  )
}

export function TermsText() {
  return (
    <LegalText>
          <LegalSection title="Accepting these terms">
            <p>
              By creating an account or using Plated, you agree to these Terms of
              Service and our Privacy Policy. If you don&apos;t agree, please
              don&apos;t use the app.
            </p>
          </LegalSection>

          <LegalSection title="Your account">
            <p>
              You&apos;re responsible for the activity on your account and for
              keeping your login credentials secure. You must be at least 13 years
              old to use Plated.
            </p>
          </LegalSection>

          <LegalSection title="Content you create">
            <p>
              You retain ownership of the recipes, photos, ratings, and comments
              you post. By posting content, you grant Plated a license to display,
              store, and distribute it within the app so other users can discover
              it.
            </p>
          </LegalSection>

          <LegalSection title="Plated Premium">
            <p>
              Plated Premium is a recurring monthly subscription billed through
              Stripe. You can cancel anytime from the Subscription screen —
              you&apos;ll keep access until the end of your current billing
              period, after which your account reverts to the free plan. Charges
              are non-refundable except as required by law.
            </p>
          </LegalSection>

          <LegalSection title="Acceptable use">
            <p>
              Don&apos;t post content that&apos;s illegal, infringing, harassing,
              or harmful. We may remove content or suspend accounts that violate
              these terms.
            </p>
          </LegalSection>

          <LegalSection title="Disclaimer">
            <p>
              Plated is provided &quot;as is.&quot; Recipe matching and ingredient
              suggestions are provided for convenience — always use your own
              judgment regarding food safety, allergens, and dietary restrictions.
            </p>
          </LegalSection>

          <LegalSection title="Termination">
            <p>
              You can stop using Plated and delete your account at any time. We
              may suspend or terminate accounts that violate these terms.
            </p>
          </LegalSection>

          <LegalSection title="Changes to these terms">
            <p>
              We may update these terms from time to time. We&apos;ll notify you
              of material changes through the app or by email.
            </p>
          </LegalSection>

          <LegalSection title="Contact us">
            <p>
              Questions about these terms? Email us at{' '}
              <a href="mailto:support@example.com" className="text-foreground underline">
                support@example.com
              </a>
              .
            </p>
          </LegalSection>
    </LegalText>
  )
}

function LegalText({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-7 pb-8 text-[15px] font-light leading-relaxed text-muted-foreground">
      <p>This is a draft.</p>
      {children}
    </div>
  )
}

function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="font-serif text-xl font-light text-foreground">{title}</h2>
      {children}
    </section>
  )
}
