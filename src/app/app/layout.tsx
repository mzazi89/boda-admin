import { requireCustomer } from "@/lib/auth/session";
import { CustomerShell } from "@/components/app/shells";
import { AutoRefresh } from "@/components/shared/auto-refresh";

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  const session = await requireCustomer();
  return (
    <CustomerShell user={session.user}>
      <AutoRefresh seconds={8} />
      {children}
    </CustomerShell>
  );
}
