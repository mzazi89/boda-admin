import { requireRider } from "@/lib/auth/session";
import { getRiderProfileBundle } from "@/lib/bookings/queries";
import { availableOffers } from "@/lib/bookings/engine";
import { OfferCard } from "@/components/rider/controls";
import { EmptyState, PageHeader } from "@/components/app/primitives";
import { PulseRefresher } from "@/components/app/realtime";
import { Alert } from "@/components/ui/misc";
import { Bike } from "lucide-react";

export const metadata = { title: "Ride requests" };

export default async function RiderRequestsPage() {
  const session = await requireRider();
  const [offers, profile] = await Promise.all([availableOffers(session.user.id), getRiderProfileBundle(session.user.id)]);
  const online = profile?.availability === "ONLINE";

  return (
    <div className="space-y-4">
      <PulseRefresher watchRide={false} />
      <PageHeader eyebrow="Live" title="Ride requests" description="Requests are offered to every online, approved rider. The first to accept gets the ride." />

      {!online ? (
        <Alert variant="warning" title="You are offline">
          You will not receive new requests while offline. Toggle online on your dashboard.
        </Alert>
      ) : null}

      {offers.length === 0 ? (
        <EmptyState icon={Bike} title="No open requests" description={online ? "Stay online — this page refreshes automatically." : "Go online to start receiving ride requests."} />
      ) : (
        <div className="space-y-3">
          {offers.map((offer) => <OfferCard key={offer.bookingId} offer={offer} />)}
        </div>
      )}
    </div>
  );
}
