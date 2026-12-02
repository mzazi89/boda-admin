import { desc, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { bookings, complaints } from "@/lib/db/schema";
import { requireCustomer } from "@/lib/auth/session";
import { getSettings } from "@/lib/settings";
import { PageHeader, SectionCard } from "@/components/app/primitives";
import { ComplaintForm } from "@/components/customer/profile-forms";
import { formatDateTime, cn } from "@/lib/utils";
import { PhoneCall } from "lucide-react";

export const metadata = { title: "Support" };

export default async function CustomerSupportPage() {
  const session = await requireCustomer();
  const [settings, rides, tickets] = await Promise.all([
    getSettings(),
    db.select({ id: bookings.id, code: bookings.bookingCode }).from(bookings).where(eq(bookings.customerId, session.user.id)).orderBy(desc(bookings.createdAt)).limit(10),
    db.select().from(complaints).where(eq(complaints.customerId, session.user.id)).orderBy(desc(complaints.createdAt)).limit(10),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader
        eyebrow="Help"
        title="Support"
        description={`Call ${settings.supportPhone} for urgent issues, or raise a complaint below.`}
        actions={<a href={`tel:${settings.supportPhone}`} className="inline-flex h-10 items-center gap-2 rounded-xl border border-ink-200 bg-white px-3 text-[13px] font-semibold text-ink-900"><PhoneCall className="h-4 w-4" /> Call support</a>}
      />

      <SectionCard title="Raise a complaint">
        <ComplaintForm rides={rides} />
      </SectionCard>

      <SectionCard title="Your complaints" bodyClassName="p-0 sm:p-0">
        {tickets.length === 0 ? (
          <p className="p-4 text-[12.5px] text-ink-500">No complaints raised.</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {tickets.map((ticket) => (
              <li key={ticket.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12.5px] font-semibold text-ink-900">{ticket.subject}</p>
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset", ticket.status === "RESOLVED" ? "bg-volt-50 text-volt-800 ring-volt-200" : ticket.status === "OPEN" ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-electric-50 text-electric-700 ring-electric-200")}>{ticket.status}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-ink-400">{ticket.reference} · {formatDateTime(ticket.createdAt)}</p>
                {ticket.resolution ? <p className="mt-1 text-[11.5px] text-ink-600">{ticket.resolution}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
