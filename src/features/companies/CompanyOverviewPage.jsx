import useSWR from "swr";
import {
  CalendarDays,
  Mail,
  MapPin,
  Pencil,
  Phone,
  UserRound,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { getCompanies } from "./companies.api.js";
import {
  companyInitials,
  companyLatLng,
  formatCompanyAddress,
  formatDate,
} from "./companies.domain.js";
import { Button } from "../../components/ui/Button.jsx";

function Detail({ icon: Icon, label, children }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </dt>
        <dd className="mt-1 break-words text-sm leading-relaxed">{children}</dd>
      </div>
    </div>
  );
}

export function CompanyOverviewPage() {
  const { companyId } = useParams();
  const {
    data: companies = [],
    error,
    isLoading,
    mutate,
  } = useSWR("companies", getCompanies, { revalidateOnFocus: false });
  const company = companies.find((item) => item._id === companyId);
  if (isLoading)
    return (
      <div className="mx-auto max-w-5xl space-y-4" aria-busy="true">
        <div className="h-48 animate-pulse rounded-xl bg-secondary" />
        <div className="h-40 animate-pulse rounded-xl bg-secondary" />
      </div>
    );
  if (error || !company)
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-border/70 bg-card px-6 py-14 text-center shadow-card">
        <p className="font-medium">
          {error ? "Couldn't load this company" : "Company not found"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {error?.message ||
            "It may have been removed, or the link is incorrect."}
        </p>
        <div className="mt-5 flex justify-center gap-3">
          {error && (
            <Button variant="secondary" onClick={() => mutate()}>
              Try again
            </Button>
          )}
          <Link
            to="/companies"
            className="inline-flex h-9 items-center px-3 text-sm font-medium text-accent hover:underline"
          >
            All companies
          </Link>
        </div>
      </div>
    );
  const point = companyLatLng(company);
  const base = `/companies/${encodeURIComponent(companyId)}`;
  return (
    <div className="mx-auto max-w-5xl">
      <section className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-secondary/35 px-5 py-6 sm:px-7">
          <div className="flex min-w-0 items-center gap-4">
            <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-accent/10 font-display text-lg font-semibold text-accent">
              {companyInitials(company.companyName)}
            </span>
            <div className="min-w-0">
              <h1 className="truncate font-display text-2xl font-semibold">
                {company.companyName}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Company code{" "}
                <span className="font-mono font-medium text-foreground">
                  {company.companyCode}
                </span>
              </p>
            </div>
          </div>
          <Link
            to={`${base}/edit`}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium shadow-sm hover:bg-secondary"
          >
            <Pencil className="size-4" />
            Edit company
          </Link>
        </div>
        <div className="grid gap-8 p-5 sm:grid-cols-2 sm:p-7">
          <section aria-labelledby="company-contact-heading">
            <h2
              id="company-contact-heading"
              className="mb-5 font-display text-sm font-semibold"
            >
              Contact details
            </h2>
            <dl className="grid gap-5">
              <Detail icon={UserRound} label="Owner">
                {company.ownerName || "—"}
              </Detail>
              <Detail icon={Mail} label="Email">
                <a
                  href={`mailto:${company.email}`}
                  className="hover:text-accent hover:underline"
                >
                  {company.email || "—"}
                </a>
              </Detail>
              <Detail icon={Phone} label="Phone">
                <a
                  href={`tel:${company.phoneNumber?.replace(/[\s-]/g, "")}`}
                  className="tabular-nums hover:text-accent hover:underline"
                >
                  {company.phoneNumber || "—"}
                </a>
              </Detail>
            </dl>
          </section>
          <section aria-labelledby="company-registration-heading">
            <h2
              id="company-registration-heading"
              className="mb-5 font-display text-sm font-semibold"
            >
              Registered details
            </h2>
            <dl className="grid gap-5">
              <Detail icon={MapPin} label="Address">
                {formatCompanyAddress(company.address) || "—"}
              </Detail>
              <Detail icon={MapPin} label="Coordinates">
                <span className="font-mono">
                  {point
                    ? `${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`
                    : "—"}
                </span>
              </Detail>
              <Detail icon={CalendarDays} label="Registration date">
                {formatDate(company.createdAt)}
              </Detail>
            </dl>
          </section>
        </div>
      </section>
    </div>
  );
}
