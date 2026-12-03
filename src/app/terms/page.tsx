import { getSettings } from "@/lib/settings";
import { LegalSection, LegalShell } from "@/components/brand/legal-shell";

export const metadata = { title: "Terms of Service" };
export const dynamic = "force-dynamic";

export default async function TermsPage() {
  const settings = await getSettings();

  return (
    <LegalShell
      title="Terms of Service"
      updated="3 December 2026"
      intro={`These terms govern your use of ${settings.platformName}, a boda boda hailing service operating in Kenya. By requesting a ride, creating an account or riding with us you accept them.`}
      settings={settings}
    >
      <LegalSection heading="1. Who we are">
        <p>
          {settings.platformName} is a booking platform that connects passengers with independent, verified boda boda
          riders. We are not a transport operator and we do not employ riders. The ride contract is between you and the
          rider, at the price you both agree.
        </p>
      </LegalSection>

      <LegalSection heading="2. Your account">
        <p>
          You need a Kenyan phone number. Give accurate details (name, phone, and email if you add one) and keep your
          password private. You are responsible for activity on your account. One account per person. You must be 18 or
          older.
        </p>
        <p>
          You can book without an account using the guest form. A guest ride is still governed by these terms and can be
          tracked only through the link we give you.
        </p>
      </LegalSection>

      <LegalSection heading="3. Booking and pricing">
        <p>
          We do not use maps or GPS. You type your pickup point and destination, so describe them precisely (building,
          gate, stage, shop). We show a guide price; the rider sends their own price and the ride starts only when you
          accept it. The agreed price in KES is final for that ride and is shown on your ride screen and receipt.
        </p>
        <p>
          Riders may decline a request. We do not guarantee that a rider will always be available, and we may limit or
          suspend booking during maintenance or outside service hours.
        </p>
      </LegalSection>

      <LegalSection heading="4. Payment">
        <p>
          <strong>Cash</strong> is paid directly to the rider at the end of the trip. <strong>M-Pesa</strong> is paid
          in-app through our Safaricom Daraja integration and settles to the platform, which then credits the rider.
          The platform commission (currently 1%) is charged to the rider, never added to your fare.
        </p>
        <p>
          Fares are in Kenya Shillings. Digital receipts are available for every completed ride. Failed, reversed or
          disputed M-Pesa payments are investigated with Safaricom and may delay the rider&apos;s settlement, not your
          receipt.
        </p>
      </LegalSection>

      <LegalSection heading="5. Cancellations and no-shows">
        <p>
          You may cancel free of charge within the free cancellation window. After a rider has accepted and travelled to
          your pickup point, or once the window has passed, a cancellation fee may apply and is shown before you confirm.
          Riders who repeatedly cancel are reviewed and may be suspended.
        </p>
      </LegalSection>

      <LegalSection heading="6. Pickup code and safety">
        <p>
          Every ride has a 4-digit pickup code. Share it with the rider only after you have checked the rider&apos;s name,
          photo and motorcycle registration against the app. Never start a trip without the code — it is your protection
          against the wrong rider.
        </p>
        <p>
          Wear a helmet where one is provided, refuse an intoxicated or reckless rider, and report safety issues
          immediately. For emergencies call the numbers on the Support screen.
        </p>
      </LegalSection>

      <LegalSection heading="7. Rider obligations">
        <p>
          Riders must hold a valid licence, keep their motorcycle insured and roadworthy, carry the documents we verify,
          and follow Kenyan traffic law. Riders set their own prices, may not charge more than the agreed amount, and may
          not collect payment outside the method shown on the ride.
        </p>
      </LegalSection>

      <LegalSection heading="8. Ratings and complaints">
        <p>
          After a completed ride you can rate the rider and raise a complaint. Ratings are used for quality control and
          are never edited by riders. Complaints are handled by our support team; abuse of the complaint process may lead
          to account suspension.
        </p>
      </LegalSection>

      <LegalSection heading="9. Prohibited use">
        <p>
          Do not carry illegal goods, weapons or more passengers than the motorcycle allows. Do not harass riders or
          staff, attempt to bypass payment, create fake accounts, or interfere with the platform, its security or other
          users&apos; data.
        </p>
      </LegalSection>

      <LegalSection heading="10. Suspension and termination">
        <p>
          We may suspend or close an account for fraud, unsafe conduct, non-payment of commission, or breach of these
          terms. You may stop using the service at any time and ask us to close your account, subject to records we must
          keep by law.
        </p>
      </LegalSection>

      <LegalSection heading="11. Liability">
        <p>
          We provide the booking platform &quot;as is&quot;. To the extent permitted by Kenyan law, we are not liable for
          the rider&apos;s acts, delays, traffic, weather, or losses unrelated to our platform. Nothing in these terms
          limits liability that cannot be limited by law, including for death or personal injury caused by negligence.
        </p>
      </LegalSection>

      <LegalSection heading="12. Changes and governing law">
        <p>
          We may update these terms; material changes are announced in the app before they apply. These terms are
          governed by the laws of Kenya, and disputes are subject to the exclusive jurisdiction of the Kenyan courts.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
