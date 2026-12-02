import { requireCustomer } from "@/lib/auth/session";
import { CustomerShell } from "@/components/app/shells";

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  const session = await requireCustomer();
  return <CustomerShell user={session.user}>{children}</CustomerShell>;
}
