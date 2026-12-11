import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Mail, Pencil, Phone, Truck } from "lucide-react";
import { DataList } from "@/shared/components/common/DataList.jsx";
import { listButton } from "@/shared/components/common/ListStates.jsx";
import { formatPhoneDisplay } from "@/shared/utils/formatPhone.js";
import { getCompaniesPage } from "../../services/companiesService.js";
import { CompaniesHero } from "./components/CompaniesHero.jsx";
import { CompanyDrawer } from "./components/CompanyDrawer.jsx";
import { CopyButton } from "./components/CopyButton.jsx";

const SEARCH_FIELDS = ["companyName", "companyCode", "phoneNumber", "email"];
const NOUN = { one: "company", many: "companies" };

const companyPath = (company) => `/companies/${encodeURIComponent(company._id)}/clients`;

const primary = (company) => ({
  title: company.companyName,
  code: company.companyCode,
  href: companyPath(company),
});

const COLUMNS = [
  {
    header: "Phone",
    render: (company) =>
      company.phoneNumber ? (
        <span className="inline-flex items-center gap-1.5">
          <Phone className="size-3.5 shrink-0 text-slate-400" />
          <a href={`tel:${company.phoneNumber}`} className="whitespace-nowrap font-mono text-[13px] tabular-nums hover:text-slate-900">
            {formatPhoneDisplay(company.phoneNumber)}
          </a>
          <CopyButton value={company.phoneNumber} label="Phone" />
        </span>
      ) : null,
  },
  {
    header: "Email",
    render: (company) =>
      company.email ? (
        <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
          <Mail className="size-3.5 shrink-0 text-slate-400" />
          <a href={`mailto:${company.email}`} className="truncate text-[13px] hover:text-red-600">
            {company.email}
          </a>
          <CopyButton value={company.email} label="Email" />
        </span>
      ) : null,
  },
];

export function CompaniesPage() {
  const navigate = useNavigate();
  // `company` is kept while the drawer slides closed so its title doesn't change mid-animation.
  const [drawer, setDrawer] = useState({ open: false, company: null });
  const [total, setTotal] = useState();
  const closeDrawer = useCallback(() => setDrawer((current) => ({ ...current, open: false })), []);

  return (
    <>
      <CompaniesHero total={total} />
      <div className="mx-auto max-w-7xl pt-6">
        <DataList
          swrKey={(page, limit) => ["companies", page, limit]}
          fetchPage={(page, limit) => getCompaniesPage({ page, limit })}
          onTotal={setTotal}
          itemsKey="companies"
          searchFields={SEARCH_FIELDS}
          searchPlaceholder="Search companies by name, code, phone, or email..."
          noun={NOUN}
          icon={Truck}
          emptyDescription="Add the first transport company to get started."
          onAdd={() => setDrawer({ open: true, company: null })}
          primary={primary}
          columns={COLUMNS}
          sortable
          onOpen={(company) => navigate(companyPath(company))}
          action={(company) => (
            <button
              type="button"
              onClick={() => setDrawer({ open: true, company })}
              className={listButton.view}
              aria-label={`Edit ${company.companyName}`}
            >
              <Pencil className="size-3.5" />
              Edit
            </button>
          )}
        />
      </div>
      <CompanyDrawer open={drawer.open} company={drawer.company} onClose={closeDrawer} />
    </>
  );
}
