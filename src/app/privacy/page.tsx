import { getSettings } from "@/lib/settings";
import { LegalSection, LegalShell } from "@/components/brand/legal-shell";

export const metadata = { title: "Privacy Policy" };
export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const settings = await getSettings();

  return (
    <LegalShell
      title="Privacy Policy"
      updated="3 December 2026"
      intro={`This policy explains what ${settings.platformName} collects, why, and the choices you have. We process personal data under the Kenya Data Protection Act, 2019.`}
      settings={settings}
    >
      <LegalSection heading="1. Data we collect">
        <p>
          <strong>Account:</strong> name, phone number, optional email, and a hashed password (we never store the
          password itself).
        </p>
        <p>
          <strong>Rides:</strong> the pickup and destination text you type, optional instructions, ride type, agreed
          price, payment method, status timestamps, pickup code and ratings.
        </p>
        <p>
          <strong>Payments:</strong> method, amount, M-Pesa receipt number and result description. We never see or store
          your M-Pesa PIN.
        </p>
        <p>
          <strong>Riders:</strong> national ID number, driving licence, motorcycle registration and model, profile and
          motorcycle photos, and earnings or commission records.
        </p>
        <p>
          <strong>Technical:</strong> a signed session cookie, IP address used for rate limiting and fraud prevention,
          and audit logs of staff actions.
        </p>
      </LegalSection>

      <LegalSection heading="2. No location tracking">
        <p>
          We do not use GPS, maps or background location. Your device location is never collected. Pickup and destination
          are simply the text you enter.
        </p>
      </LegalSection>

      <LegalSection heading="3. Why we use it">
        <p>
          To create and manage your account; to match your request with riders and let them quote a price; to process
          cash and M-Pesa payments and issue receipts; to keep riders and passengers safe through the pickup code and
          ratings; to prevent fraud and abuse; to meet tax, accounting and legal obligations; and to answer support
          requests.
        </p>
      </LegalSection>

      <LegalSection heading="4. Who sees your data">
        <p>
          The rider you agree a price with sees your name, phone number, pickup and destination, and your instructions.
          Authorised staff (support, finance, administrators) see ride and payment records needed for their role, and every
          access is logged. We share payment data with Safaricom for M-Pesa processing, and may disclose data to
          regulators, courts or police where the law requires it. We do not sell your data or share it with advertisers.
        </p>
      </LegalSection>

      <LegalSection heading="5. How long we keep it">
        <p>
          Ride and payment records are kept for 7 years to satisfy tax and accounting rules. Rider verification documents
          are kept while the rider is active and for 12 months after. Session cookies expire when you sign out or after
          their short lifetime. Security logs are kept for 90 days.
        </p>
      </LegalSection>

      <LegalSection heading="6. How we protect it">
        <p>
          Passwords are hashed with bcrypt, sessions use signed HTTP-only cookies, pickup codes are stored hashed with a
          separate encrypted copy, and every financial or administrative action is written to an audit log. Access is
          limited by role. If a breach affects your data, we will notify you and the Office of the Data Protection
          Commissioner as required.
        </p>
      </LegalSection>

      <LegalSection heading="7. Your rights">
        <p>
          Under the Data Protection Act, 2019 you may ask to access, correct, delete or port your data, object to certain
          processing, or withdraw consent. Ask customer care and we will verify your identity before acting. If you are not
          satisfied, you may complain to the Office of the Data Protection Commissioner (ODPC), Kenya.
        </p>
      </LegalSection>

      <LegalSection heading="8. Cookies">
        <p>
          We use one essential cookie to keep you signed in. There are no advertising or third-party tracking cookies.
        </p>
      </LegalSection>

      <LegalSection heading="9. Children">
        <p>
          The service is for people aged 18 and over. We do not knowingly collect data from children. Contact us if you
          believe a child has created an account and we will remove it.
        </p>
      </LegalSection>

      <LegalSection heading="10. Changes">
        <p>
          If this policy changes materially we will tell you in the app before the change takes effect. The date at the
          top shows the current version.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
