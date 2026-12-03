import { requireRider } from "@/lib/auth/session";
import { getRiderProfileBundle, listRiderQuotes } from "@/lib/bookings/queries";
import { availableOffers } from "@/lib/bookings/engine";
import { OfferCard } from "@/components/rider/controls";
import { EmptyState, PageHeader } from "@/components/app/primitives";
import { PulseRefresher } from "@/components/app/realtime";
import { Alert } from "@/components/ui/misc";
import { Bike } from "lucide-react";

export const metadata = { title: "Ride requests" };

export default async function RiderRequestsPage() {
  const session = await requireRider();
  const [offers, profile, quotes] = await Promise.all([
    availableOffers(session.user.id),
    getRiderProfileBundle(session.user.id),
    listRiderQuotes(session.user.id),
  ]);
  const quoteByBooking = new Map(quotes.map((quote) => [quote.bookingId, quote]));
  const online = profile?.availability === "ONLINE";

  return (
    <div className="space-y-4">
      <PulseRefresher watchRide={false} />
      <PageHeader eyebrow="Live" title="Ride requests" description="You set the price. The customer agrees before the ride starts." />

      {!online ? (
        <Alert variant="warning" title="You are offline">
          You will not receive new requests while offline. Toggle online on your dashboard.
        </Alert>
      ) : null}

      {offers.length === 0 ? (
        <EmptyState icon={Bike} title="No open requests" description={online ? "Stay online — this page refreshes automatically." : "Go online to start receiving ride requests."} />
      ) : (
        <div className="space-y-3">
          {offers.map((offer) => (
            <OfferCard key={offer.bookingId} offer={offer} myQuote={quoteByBooking.get(offer.bookingId) ?? null} />
          ))}
        </div>
      )}
    </div>
  );
}
