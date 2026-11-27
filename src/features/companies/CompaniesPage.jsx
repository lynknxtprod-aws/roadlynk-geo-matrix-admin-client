import { useMemo, useState } from "react";
import useSWR from "swr";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Mail,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { COMPANY_PAGE_SIZE, getCompaniesPage } from "./companies.api.js";
import { companyInitials } from "./companies.domain.js";
import { Button } from "../../components/ui/Button.jsx";

function CompanyCard({ company }) {
  return (
    <article className="group relative grid gap-3 bg-card px-4 py-4 transition-colors hover:bg-secondary/40 sm:px-5 lg:grid-cols-[minmax(15rem,1.2fr)_minmax(12rem,0.8fr)_minmax(14rem,1fr)_auto] lg:items-center lg:gap-6">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent/10 font-display text-sm font-semibold text-accent">
          {companyInitials(company.companyName)}
        </span>
        <div className="min-w-0">
          <Link
            to={`/companies/${encodeURIComponent(company._id)}`}
            className="block truncate font-display text-base font-semibold after:absolute after:inset-0 after:rounded-lg focus:outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-ring"
          >
            {company.companyName}{" "}
            <span className="font-mono text-sm font-medium text-muted-foreground">
              — {company.companyCode}
            </span>
          </Link>
        </div>
      </div>
      <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
        <Phone className="size-4 shrink-0 text-muted-foreground/70" />
        <span className="truncate tabular-nums">{company.phoneNumber}</span>
      </div>
      <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
        <Mail className="size-4 shrink-0 text-muted-foreground/70" />
        <span className="truncate">{company.email}</span>
      </div>
      <Link
        to={`/companies/${encodeURIComponent(company._id)}/edit`}
        aria-label={`Edit ${company.companyName}`}
        className="relative z-10 inline-flex h-8 w-fit items-center gap-2 rounded-md border border-input bg-background px-3 text-sm font-medium text-foreground shadow-sm hover:bg-secondary"
      >
        <Pencil className="size-3.5" />
        Edit
      </Link>
    </article>
  );
}

export function CompaniesPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, isLoading, mutate } = useSWR(
    ["companies", page],
    ([, currentPage]) =>
      getCompaniesPage({ page: currentPage, limit: COMPANY_PAGE_SIZE }),
    { revalidateOnFocus: false },
  );
  const companies = data?.companies ?? [];
  const pagination = data?.pagination;
  const total = pagination?.total ?? 0;
  const totalPages = pagination?.totalPages ?? 0;
  const start = total === 0 ? 0 : (page - 1) * COMPANY_PAGE_SIZE + 1;
  const end = Math.min(page * COMPANY_PAGE_SIZE, total);
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return companies;
    return companies.filter((company) =>
      [
        company.companyName,
        company.companyCode,
        company.email,
        company.phoneNumber,
      ].some((value) => value?.toLowerCase().includes(query)),
    );
  }, [companies, search]);

  return (
    <section className="mx-auto max-w-6xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Companies
          </h1>
        </div>
        <Button onClick={() => navigate("/companies/new")}>
          <Plus />
          Add company
        </Button>
      </div>
      {companies.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[14rem] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search companies"
              className="h-11 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm shadow-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
          </div>
        </div>
      )}
      {!isLoading && !error && companies.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            Showing{" "}
            <span className="font-medium tabular-nums text-foreground">
              {start}–{end}
            </span>{" "}
            of{" "}
            <span className="font-medium tabular-nums text-foreground">
              {total}
            </span>{" "}
            companies
            {search.trim() && ` · ${rows.length} match this search`}
          </p>
          <p className="text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </p>
        </div>
      )}
      {isLoading ? (
        <ul
          className="flex flex-col gap-3"
          aria-busy="true"
          aria-label="Loading companies"
        >
          {[0, 1, 2].map((item) => (
            <li
              key={item}
              className="h-28 animate-pulse rounded-xl bg-secondary"
            />
          ))}
        </ul>
      ) : error ? (
        <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card">
          <p className="text-sm font-medium">Couldn't load companies</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-destructive">
            {error.message}
          </p>
          <Button variant="secondary" className="mt-4" onClick={() => mutate()}>
            <RefreshCw />
            Try again
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <>
          <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card">
            <Building2 className="mx-auto size-8 text-muted-foreground/50" />
            <p className="mt-3 text-sm font-medium">
              {search.trim() && companies.length
                ? "No company matches your search."
                : total > 0
                  ? "No companies on this page."
                  : "No companies yet"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {search.trim() && companies.length
                ? "Try a different name, owner, email or phone."
                : total > 0
                  ? "Use the page controls to view other companies."
                  : "Add the first company to get started."}
            </p>
            {total === 0 && (
              <Button
                className="mt-4"
                onClick={() => navigate("/companies/new")}
              >
                <Plus />
                Add company
              </Button>
            )}
          </div>
          {total > 0 && (
            <div className="mt-5 flex items-center justify-between">
            <Button
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              <ArrowLeft />
              Previous
            </Button>
            <Button
              variant="secondary"
              disabled={!totalPages || page >= totalPages}
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
            >
              Next
              <ArrowRight />
            </Button>
            </div>
          )}
        </>
      ) : (
        <>
          <ul className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border/70 bg-card shadow-card">
            {rows.map((company) => (
              <li key={company._id}>
                <CompanyCard company={company} />
              </li>
            ))}
          </ul>
          <div className="mt-5 flex items-center justify-between">
            <Button
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              <ArrowLeft />
              Previous
            </Button>
            <Button
              variant="secondary"
              disabled={!totalPages || page >= totalPages}
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
            >
              Next
              <ArrowRight />
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
