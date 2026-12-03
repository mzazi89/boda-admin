import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listCustomersForAdmin } from "@/lib/admin/queries";
import { reactivateAccountFormAction, suspendAccountAction } from "@/actions/admin.actions";
import { ActionForm } from "@/components/admin/action-form";
import { EmptyState, PageHeader } from "@/components/app/primitives";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatKES, formatKenyanPhone } from "@/lib/money";
import { formatDate, cn } from "@/lib/utils";

export const metadata = { title: "Customers" };

export default async function AdminCustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePermission(PERMISSIONS.CUSTOMERS_VIEW);
  const { q } = await searchParams;
  const customers = await listCustomersForAdmin({ q });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Accounts"
        title="Customers"
        description="Search by name or phone, review ride history and manage account status."
        actions={
          <form className="flex w-full max-w-xs gap-2" action="/admin/customers">
            <Input name="q" defaultValue={q} placeholder="Name or phone" className="h-9" />
            <Button type="submit" size="sm">Search</Button>
          </form>
        }
      />

      {customers.length === 0 ? (
        <EmptyState title="No customers found" description="Try a different search." />
      ) : (
        <div className="space-y-2">
          {customers.map((customer) => (
            <div key={customer.id} className="rounded-2xl border border-ink-100 bg-white p-4 shadow-soft">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[13.5px] font-semibold text-ink-950">{customer.name}</p>
                  <p className="text-[11.5px] text-ink-500">{formatKenyanPhone(customer.phone)} · joined {formatDate(customer.createdAt)}</p>
                  <p className="text-[11px] text-ink-400">{customer.rides} rides · {formatKES(customer.spent)} spent</p>
                </div>
                <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset", customer.status === "ACTIVE" ? "bg-volt-50 text-volt-800 ring-volt-200" : "bg-red-50 text-red-700 ring-red-200")}>{customer.status}</span>
              </div>
              <div className="mt-2 flex flex-wrap items-start gap-2">
                {customer.status === "ACTIVE" ? (
                  <ActionForm action={suspendAccountAction} label="Suspend" variant="outline" className="flex items-end gap-2">
                    <input type="hidden" name="userId" value={customer.id} />
                    <Input name="reason" placeholder="Reason" className="h-8 w-44" required />
                  </ActionForm>
                ) : (
                  <ActionForm action={reactivateAccountFormAction} label="Reactivate" variant="volt">
                        <input type="hidden" name="userId" value={customer.id} />
                      </ActionForm>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
