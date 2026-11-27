import { useState } from "react";
import useSWR from "swr";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Factory,
  Store,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { getClients } from "./clients.api.js";
import {
  CLIENT_PAGE_SIZE,
  clientInitials,
  formatClientAddress,
} from "./clients.domain.js";

import { Button } from "../../components/ui/Button.jsx";

function ClientRow({ client, companyId }) {
  const clientBase = `/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(client._id)}`;
  const factoriesPath = `${clientBase}/factories`;
  const dealersPath = `${clientBase}/dealers`;

  return (
    <article className="grid gap-4 bg-card px-4 py-5 transition-colors hover:bg-secondary/30 sm:px-5 lg:grid-cols-[minmax(14rem,1.2fr)_minmax(12rem,1fr)_minmax(14rem,1.2fr)_7rem_13rem] lg:items-center lg:gap-6">
      {/* Client */}
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent/10 font-display text-sm font-semibold text-accent">
          {clientInitials(client.clientName)}
        </span>

        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold">
            {client.clientName}
          </p>

          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {client.clientCode}
          </p>
        </div>
      </div>

      {/* Contact */}
      <div className="min-w-0 space-y-1.5">
        {client.contactPerson && (
          <div className="flex items-center gap-2 text-sm">
            <UserRound className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{client.contactPerson}</span>
          </div>
        )}

        {client.phone && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Phone className="size-3.5 shrink-0" />
            <span className="truncate tabular-nums">{client.phone}</span>
          </div>
        )}

        {client.email && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Mail className="size-3.5 shrink-0" />
            <span className="truncate">{client.email}</span>
          </div>
        )}

        {!client.contactPerson && !client.phone && !client.email && (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </div>

      {/* Head office */}
      <div className="flex min-w-0 items-start gap-2 text-sm text-muted-foreground">
        <MapPin className="mt-0.5 size-4 shrink-0" />

        <span className="break-words">
          {formatClientAddress(client.headOffice)}
        </span>
      </div>

      {/* Zone radius */}
      <div className="flex items-center gap-2 lg:justify-end">
        <span className="rounded-md bg-secondary px-2.5 py-1.5 text-xs font-semibold tabular-nums text-foreground">
          {client.zoneKm} km
        </span>
      </div>

      {/* Factories */}
      <div className="relative z-10 flex flex-wrap items-center gap-2 lg:justify-end">
        <Link
          to={factoriesPath}
          state={{ clientName: client.clientName }}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-xs font-medium shadow-sm transition-colors hover:bg-secondary"
        >
          <Factory className="size-3.5" />
          Factories
        </Link>
        <Link
          to={dealersPath}
          state={{ clientName: client.clientName }}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-xs font-medium shadow-sm transition-colors hover:bg-secondary"
        >
          <Store className="size-3.5" />
          Dealers
        </Link>
      </div>
    </article>
  );
}

function ClientsSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading clients">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="h-28 animate-pulse rounded-xl bg-secondary"
        />
      ))}
    </div>
  );
}

export function ClientsPage() {
  const { companyId } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);

  const { data, error, isLoading, mutate } = useSWR(
    ["clients", companyId, page],
    ([, id, currentPage]) =>
      getClients(id, {
        page: currentPage,
        limit: CLIENT_PAGE_SIZE,
      }),
  );

  const clients = data?.clients ?? [];
  const pagination = data?.pagination;

  const total = pagination?.total ?? 0;
  const totalPages = pagination?.totalPages ?? 0;

  const start = total === 0 ? 0 : (page - 1) * CLIENT_PAGE_SIZE + 1;

  const end = Math.min(page * CLIENT_PAGE_SIZE, total);

  const companyBase = `/companies/${encodeURIComponent(companyId)}`;

  return (
    <section className="mx-auto max-w-6xl">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to={companyBase}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-accent"
          >
            <ArrowLeft className="size-3.5" />
            Company workspace
          </Link>

          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Clients
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Manage customer organizations and their delivery zones.
          </p>
        </div>

        <Button onClick={() => navigate(`${companyBase}/clients/new`)}>
          <Plus />
          Add client
        </Button>
      </div>

      {/* Loading */}
      {isLoading ? (
        <ClientsSkeleton />
      ) : error ? (
        /* Error */
        <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card">
          <p className="text-sm font-medium">Couldn't load clients</p>

          <p className="mx-auto mt-1 max-w-md text-sm text-destructive">
            {error.message}
          </p>

          <Button variant="secondary" className="mt-4" onClick={() => mutate()}>
            <RefreshCw />
            Try again
          </Button>
        </div>
      ) : clients.length === 0 ? (
        /* Empty state */
        <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card">
          <Building2 className="mx-auto size-8 text-muted-foreground/50" />

          <p className="mt-3 text-sm font-medium">
            {total === 0 ? "No clients registered" : "No clients on this page"}
          </p>

          <p className="mt-1 text-sm text-muted-foreground">
            Add a client to start managing its factories, dealers and delivery zones.
          </p>

          {total === 0 && (
            <Button
              className="mt-4"
              onClick={() => navigate(`${companyBase}/clients/new`)}
            >
              <Plus />
              Add client
            </Button>
          )}
        </div>
      ) : (
        /* Client list */
        <>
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
              clients
            </p>

            <p className="text-xs text-muted-foreground">
              Page {page} of {totalPages}
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-card">
            {/* Table header */}
            <div className="hidden grid-cols-[minmax(14rem,1.2fr)_minmax(12rem,1fr)_minmax(14rem,1.2fr)_7rem_8rem] gap-6 border-b border-border bg-secondary/40 px-5 py-3 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground lg:grid">
              <span>Client</span>
              <span>Contact</span>
              <span>Head office</span>
              <span className="text-right">Zone radius</span>
              <span className="text-right">Actions</span>
            </div>

            <div className="divide-y divide-border/70">
              {clients.map((client) => (
                <ClientRow
                  key={client._id}
                  client={client}
                  companyId={companyId}
                />
              ))}
            </div>
          </div>

          {/* Pagination */}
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
