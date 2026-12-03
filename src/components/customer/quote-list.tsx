"use client";

import { useActionState, useState, useTransition } from "react";
import { Check, Loader2, Star, X } from "lucide-react";

import { acceptQuoteAction, declineQuoteAction } from "@/actions/booking.actions";
import { guestDecideQuoteAction } from "@/actions/guest.actions";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/misc";
import { formatKES } from "@/lib/money";
import type { ActionState } from "@/actions/types";

export interface QuoteCard {
  id: string;
  amount: string;
  note: string | null;
  riderName: string;
  riderPhone: string;
  riderRating: string | null;
  riderTrips: number | null;
  motorbikeRegNo: string | null;
  riderAvatar: string | null;
}

const initial: ActionState = {};

function QuoteRow({
  quote,
  token,
}: {
  quote: QuoteCard;
  token?: string;
}) {
  const [state, formAction] = useActionState(guestDecideQuoteAction, initial);

  if (token) {
    return (
      <li className="px-3.5 py-3">
        <div className="flex items-center gap-3">
          <UserAvatar name={quote.riderName} src={quote.riderAvatar} className="h-9 w-9" />
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-semibold text-ink-950">{quote.riderName}</p>
            <p className="text-[10.5px] text-ink-500">
              {quote.motorbikeRegNo ?? "Boda"} · {Number(quote.riderRating ?? 5).toFixed(1)}★
              {quote.riderTrips ? ` · ${quote.riderTrips} trips` : ""}
            </p>
          </div>
          <p className="font-display text-base font-bold tabular text-ink-950">{formatKES(quote.amount)}</p>
        </div>
        {quote.note ? <p className="mt-1 text-[11px] italic text-ink-500">“{quote.note}”</p> : null}
        {state.error ? <p className="mt-1 text-[11px] text-red-600">{state.error}</p> : null}
        <form action={formAction} className="mt-2 flex gap-2">
          <input type="hidden" name="quoteId" value={quote.id} />
          <input type="hidden" name="k" value={token} />
          <Button type="submit" name="decision" value="accept" variant="volt" size="sm" className="flex-1">
            <Check className="h-3.5 w-3.5" /> Agree {formatKES(quote.amount)}
          </Button>
          <Button type="submit" name="decision" value="decline" variant="outline" size="sm">
            <X className="h-3.5 w-3.5" />
          </Button>
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-3 px-3.5 py-3">
      <UserAvatar name={quote.riderName} src={quote.riderAvatar} className="h-9 w-9" />
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] font-semibold text-ink-950">{quote.riderName}</p>
        <p className="flex items-center gap-1 text-[10.5px] text-ink-500">
          <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
          {Number(quote.riderRating ?? 5).toFixed(1)}
          {quote.riderTrips ? ` · ${quote.riderTrips} trips` : ""}
          {quote.motorbikeRegNo ? ` · ${quote.motorbikeRegNo}` : ""}
        </p>
      </div>
      <p className="font-display text-base font-bold tabular text-ink-950">{formatKES(quote.amount)}</p>
      <div className="flex gap-1.5">
        <QuoteButton kind="accept" quoteId={quote.id} />
        <QuoteButton kind="decline" quoteId={quote.id} />
      </div>
    </li>
  );
}

function QuoteButton({ kind, quoteId }: { kind: "accept" | "decline"; quoteId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <Button
      type="button"
      size="sm"
      variant={kind === "accept" ? "volt" : "outline"}
      className={kind === "accept" ? "" : "px-2"}
      disabled={pending}
      title={error ?? undefined}
      onClick={() =>
        startTransition(async () => {
          const result = await (kind === "accept" ? acceptQuoteAction(quoteId) : declineQuoteAction(quoteId));
          if (result.error) setError(result.error);
        })
      }
    >
      {pending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : kind === "accept" ? (
        "Agree"
      ) : (
        <X className="h-3.5 w-3.5" />
      )}
    </Button>
  );
}

export function QuoteList({
  quotes,
  token,
  title = "Rider prices",
}: {
  quotes: QuoteCard[];
  token?: string;
  title?: string;
}) {
  if (quotes.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-4 text-center">
        <p className="flex items-center justify-center gap-1.5 text-[12px] font-medium text-ink-600">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-electric-600" /> Waiting for rider prices
        </p>
        <p className="mt-1 text-[10.5px] text-ink-400">Riders are checking your route. Prices show here.</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-soft">
      <div className="flex items-center justify-between border-b border-ink-100 px-3.5 py-2">
        <p className="text-[12.5px] font-semibold text-ink-950">{title}</p>
        <p className="text-[10.5px] text-ink-400">{quotes.length} offer{quotes.length === 1 ? "" : "s"}</p>
      </div>
      <ul className="divide-y divide-ink-100">
        {quotes.map((quote) => (
          <QuoteRow key={quote.id} quote={quote} token={token} />
        ))}
      </ul>
    </div>
  );
}
