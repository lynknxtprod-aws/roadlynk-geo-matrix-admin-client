import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import {
  ArrowLeft,
  ArrowRight,
  Factory,
  Plus,
  RefreshCw,
} from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import { deleteFactory, getFactories } from "./factories.api.js";

import {
  FACTORY_PAGE_SIZE,
  factoryInitials,
} from "./factories.domain.js";
import { readGeofences } from "./geofence/geofence.geometry.js";

import { Button } from "../../components/ui/Button.jsx";
import { useToast } from "../../components/ui/Toast.jsx";

function FactoryRow({ factory, base }) {
  const geofences = readGeofences(factory);
  const zoneCount = geofences.factory.length + (geofences.weighbridge ? 1 : 0);

  return (
    <article className="relative flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/70 bg-card px-4 py-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-card sm:px-5">
      <Link
        to={`${base}/${encodeURIComponent(factory._id)}`}
        aria-label={`Open ${factory.factoryName} overview`}
        className="absolute inset-0 z-0 rounded-2xl"
      />
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent/10 font-display text-sm font-semibold text-accent">
          {factoryInitials(factory.factoryName)}
        </span>

        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold">
            {factory.factoryName}
          </p>

          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {factory.factoryCode || "No factory code"}
          </p>
        </div>
      </div>

      <span
        className={`relative z-10 inline-flex rounded-md px-2.5 py-1.5 text-xs font-medium ${
          zoneCount
            ? "bg-emerald-500/10 text-emerald-700"
            : "bg-secondary text-muted-foreground"
        }`}
      >
        {zoneCount} {zoneCount === 1 ? "zone" : "zones"}
      </span>
    </article>
  );
}

function FactorySkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading factories">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="h-24 animate-pulse rounded-xl bg-secondary"
        />
      ))}
    </div>
  );
}

export function FactoriesPage() {
  const { companyId, clientId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { mutate: mutateCache } = useSWRConfig();

  const [page, setPage] = useState(1);
  const [deletingId, setDeletingId] = useState(null);

  const clientName = location.state?.clientName;

  const { data, error, isLoading, mutate } = useSWR(
    ["factories", companyId, clientId, page],
    ([, company, client, currentPage]) =>
      getFactories(company, client, {
        page: currentPage,
        limit: FACTORY_PAGE_SIZE,
      }),
  );

  const factories = data?.factories ?? [];
  const pagination = data?.pagination;

  const total = pagination?.total ?? 0;
  const totalPages = pagination?.totalPages ?? 0;

  const base =
    `/companies/${encodeURIComponent(companyId)}` +
    `/clients/${encodeURIComponent(clientId)}/factories`;

  const handleDelete = async (factory) => {
    const confirmed = window.confirm(
      `Delete "${factory.factoryName}"? This permanently removes the factory.`,
    );

    if (!confirmed || deletingId) return;

    setDeletingId(factory._id);

    try {
      await deleteFactory(companyId, clientId, factory._id);

      toast.success("Factory deleted successfully");

      if (factories.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        await mutate();
      }

      await mutateCache(
        (key) =>
          Array.isArray(key) &&
          key[0] === "factories" &&
          key[1] === companyId &&
          key[2] === clientId,
      );
    } catch (deleteError) {
      toast.error(deleteError.message || "Unable to delete factory.");
    } finally {
      setDeletingId(null);
    }
  };

  const start = total === 0 ? 0 : (page - 1) * FACTORY_PAGE_SIZE + 1;
  const end = Math.min(page * FACTORY_PAGE_SIZE, total);

  return (
    <section className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to={`/companies/${encodeURIComponent(companyId)}/clients`}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-accent"
          >
            <ArrowLeft className="size-3.5" />
            Clients
          </Link>

          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Factories
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            {clientName
              ? `Factories registered under ${clientName}.`
              : "Factories registered under this client."}
          </p>
        </div>

        <Button
          onClick={() =>
            navigate(`${base}/new`, {
              state: { clientName },
            })
          }
        >
          <Plus />
          Add factory
        </Button>
      </div>

      {isLoading ? (
        <FactorySkeleton />
      ) : error ? (
        <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card">
          <p className="text-sm font-medium">Couldn't load factories</p>

          <p className="mx-auto mt-1 max-w-md text-sm text-destructive">
            {error.message}
          </p>

          <Button variant="secondary" className="mt-4" onClick={() => mutate()}>
            <RefreshCw />
            Try again
          </Button>
        </div>
      ) : factories.length === 0 ? (
        <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card">
          <Factory className="mx-auto size-8 text-muted-foreground/50" />

          <p className="mt-3 text-sm font-medium">No factories registered</p>

          <p className="mt-1 text-sm text-muted-foreground">
            Add the first factory for this client.
          </p>

          <Button
            className="mt-4"
            onClick={() => navigate(`${base}/new`, { state: { clientName } })}
          >
            <Plus />
            Add factory
          </Button>
        </div>
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Showing{" "}
              <strong className="text-foreground tabular-nums">
                {start}–{end}
              </strong>{" "}
              of{" "}
              <strong className="text-foreground tabular-nums">{total}</strong>{" "}
              factories
            </span>

            <span>
              Page {page} of {totalPages}
            </span>
          </div>

          <div className="grid gap-3">
            {factories.map((factory) => (
              <FactoryRow
                key={factory._id}
                factory={factory}
                base={base}
              />
            ))}
          </div>

          <div className="mt-5 flex items-center justify-between">
            <Button
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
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
