import { Truck } from "lucide-react";
import { companyInitials } from "@/features/companies";

/** Names the company being worked on. Collapsed sidebar: initials, full name on hover. */
export function CurrentCompanyCard({ company, isLoading, expanded }) {
  const name = company?.companyName ?? (isLoading ? "Loading…" : "Unknown company");

  if (!expanded) {
    return (
      <div
        title={name}
        className="mx-auto grid size-11 place-items-center rounded-xl border border-white/10 bg-white/[0.06] text-xs font-bold text-white"
      >
        {company ? companyInitials(company.companyName) : <Truck className="size-4 text-slate-400" />}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2.5" title={name}>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-red-500/30 bg-red-600/20 text-red-400">
        <Truck className="size-4" />
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-bold text-white">{name}</span>
    </div>
  );
}
