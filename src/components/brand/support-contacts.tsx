import { Mail, MessageCircle, PhoneCall } from "lucide-react";

import { formatKenyanPhone } from "@/lib/money";

export function SupportContacts({
  phone,
  whatsapp,
  email,
  className = "",
  compact = false,
}: {
  phone: string;
  whatsapp?: string | null;
  email?: string | null;
  className?: string;
  compact?: boolean;
}) {
  const wa = (whatsapp || phone).replace(/[^\d]/g, "");
  const smsBody = encodeURIComponent("Hi, I need help with my boda ride.");
  const waBody = encodeURIComponent("Hi, I need help with my boda ride.");

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <a
        href={`tel:+${phone.replace(/[^\d]/g, "")}`}
        className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 bg-white px-3 py-2 text-[12px] font-semibold text-ink-900 transition hover:border-ink-300"
      >
        <PhoneCall className="h-3.5 w-3.5 text-electric-600" />
        {compact ? "Call" : formatKenyanPhone(phone)}
      </a>
      <a
        href={`sms:+${phone.replace(/[^\d]/g, "")}?&body=${smsBody}`}
        className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 bg-white px-3 py-2 text-[12px] font-semibold text-ink-900 transition hover:border-ink-300"
      >
        SMS
      </a>
      <a
        href={`https://wa.me/${wa}?text=${waBody}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 rounded-xl bg-volt-500 px-3 py-2 text-[12px] font-semibold text-ink-950 transition hover:bg-volt-400"
      >
        <MessageCircle className="h-3.5 w-3.5" />
        {compact ? "WhatsApp" : "WhatsApp us"}
      </a>
      {email ? (
        <a
          href={`mailto:${email}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 bg-white px-3 py-2 text-[12px] font-semibold text-ink-900 transition hover:border-ink-300"
        >
          <Mail className="h-3.5 w-3.5 text-ink-500" />
          {compact ? "Email" : email}
        </a>
      ) : null}
    </div>
  );
}
