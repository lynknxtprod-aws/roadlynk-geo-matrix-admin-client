import { ArrowRight, CheckCircle2, Circle, Clock3, Flag, Route } from "lucide-react";

// Milestones are timestamped checkpoints the backend records from GPS: factory entry,
// weighbridge in/out, leaving the factory and reaching the dealer. Each checkpoint carries
// the trip's running distance at that moment. The backend saves the gaps between them
// ("differences") once, when the truck reaches the dealer; until then the same gaps are
// worked out here from the checkpoints (later minus earlier, as the backend does).

const STEPS = [
  { key: "factoryEntry", label: "Factory entry" },
  { key: "weighbridgeIn", label: "Weighbridge in" },
  { key: "weighbridgeOut", label: "Weighbridge out" },
  { key: "lastFactoryOut", label: "Factory out" },
  { key: "dealerEntry", label: "Dealer entry" },
];

// Gaps between steps (by STEPS index). `key` is the backend's differences key.
const GAPS = [
  { key: "factoryEntryToWeighbridgeIn", from: 0, to: 1, title: "Factory entry to weighbridge" },
  { key: "weighbridgeInToLastWeighbridgeOut", from: 1, to: 2, title: "At the weighbridge" },
  { key: "lastWeighbridgeOutToLastFactoryOut", from: 2, to: 3, title: "Weighbridge to factory exit" },
  { key: "factoryEntryToLastFactoryOut", from: 0, to: 3, title: "Total time in factory", total: true },
];
// The leg to the dealer is not one of the backend's differences; it is shown on the timeline only.
const DEALER_LEG = { key: null, from: 3, to: 4 };
const TIMELINE_LEGS = [...GAPS.filter((gap) => !gap.total), DEALER_LEG];

function isCheckpoint(value) {
  return Boolean(value?.at) && !Number.isNaN(new Date(value.at).getTime());
}

/** Date and time to the second: factory checkpoints are often seconds apart. */
function formatInstant(value) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(value));
}

function formatMeters(meters) {
  const value = Number(meters);
  if (meters == null || !Number.isFinite(value)) return "—";
  return Math.abs(value) >= 1000
    ? `${(value / 1000).toLocaleString("en-IN", { maximumFractionDigits: 2 })} km`
    : `${Math.round(value).toLocaleString("en-IN")} m`;
}

function formatGap(seconds) {
  const value = Number(seconds);
  if (seconds == null || !Number.isFinite(value)) return "—";
  const total = Math.max(0, Math.round(value));
  if (total < 60) return `${total} s`;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  if (hours) return `${hours} h ${minutes} min`;
  return rest ? `${minutes} min ${rest} s` : `${minutes} min`;
}

/** Each step's checkpoint; weighbridge out is the last of possibly several exits. */
function readSteps(milestones) {
  const outs = (milestones?.weighbridgeOuts ?? []).filter(isCheckpoint);
  return STEPS.map((step) => {
    if (step.key === "weighbridgeOut") {
      return { ...step, checkpoint: outs.at(-1) ?? null, count: outs.length };
    }
    const checkpoint = milestones?.[step.key];
    return { ...step, checkpoint: isCheckpoint(checkpoint) ? checkpoint : null };
  });
}

/** The backend's saved difference, else the same sum from the two checkpoints. */
function gapValue(gap, steps, differences) {
  const saved = gap.key ? differences?.[gap.key] : null;
  if (saved && Number.isFinite(Number(saved.durationSeconds))) return saved;
  const from = steps[gap.from].checkpoint;
  const to = steps[gap.to].checkpoint;
  if (!from || !to) return null;
  return {
    durationSeconds: (new Date(to.at).getTime() - new Date(from.at).getTime()) / 1000,
    distanceTravelledMeters: Number(to.distanceTravelledMeters) - Number(from.distanceTravelledMeters),
  };
}

function GapCard({ gap, value, steps }) {
  const muted = gap.total ? "text-slate-300" : "text-muted-foreground";
  const waitingFor = steps[gap.from].checkpoint ? steps[gap.to] : steps[gap.from];
  return (
    <div
      className={`rounded-xl border p-4 ${gap.total ? "border-slate-900 bg-slate-900 text-white" : "border-border/70 bg-secondary/40"}`}
    >
      <p className="text-xs font-semibold">{gap.title}</p>
      <p className={`mt-0.5 flex flex-wrap items-center gap-1 text-[11px] ${muted}`}>
        {steps[gap.from].label} <ArrowRight className="size-3" /> {steps[gap.to].label}
      </p>
      {value ? (
        <div className="mt-3 flex items-end justify-between gap-3">
          <div>
            <p className={`flex items-center gap-1 text-[11px] uppercase tracking-wider ${muted}`}>
              <Clock3 className="size-3" /> Time
            </p>
            <p className="font-display text-2xl font-semibold leading-tight tabular-nums">
              {formatGap(value.durationSeconds)}
            </p>
          </div>
          <div className="text-right">
            <p className={`flex items-center justify-end gap-1 text-[11px] uppercase tracking-wider ${muted}`}>
              <Route className="size-3" /> Distance
            </p>
            <p className="font-display text-lg font-semibold leading-tight tabular-nums">
              {formatMeters(value.distanceTravelledMeters)}
            </p>
          </div>
        </div>
      ) : (
        <p className={`mt-3 text-sm ${muted}`}>Waiting for {waitingFor.label.toLowerCase()}</p>
      )}
    </div>
  );
}

/** Small "time · distance" tag for the line between two steps. */
function GapTag({ value }) {
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-800">
      {formatGap(value.durationSeconds)} · {formatMeters(value.distanceTravelledMeters)}
    </span>
  );
}

function Step({ step, last, next }) {
  const reached = Boolean(step.checkpoint);
  return (
    <li className="relative flex gap-3 pb-6 last:pb-0 xl:flex-col xl:gap-2 xl:pb-0">
      {!last && (
        <span
          aria-hidden
          className={`absolute left-[9px] top-6 h-[calc(100%-20px)] w-0.5 xl:left-6 xl:top-[9px] xl:h-0.5 xl:w-[calc(100%-12px)] ${
            next ? "bg-emerald-300" : "bg-border"
          }`}
        />
      )}
      {next && (
        <span className="absolute left-[calc(50%+14px)] top-[10px] z-10 hidden -translate-x-1/2 -translate-y-1/2 xl:block">
          <GapTag value={next} />
        </span>
      )}
      <span className="relative z-10 flex size-5 shrink-0 items-center justify-center rounded-full bg-card">
        {reached ? (
          <CheckCircle2 className="size-5 text-emerald-600" />
        ) : (
          <Circle className="size-5 text-muted-foreground/50" />
        )}
      </span>
      <div className="min-w-0 xl:mt-1">
        <p className={`text-sm font-semibold ${reached ? "text-foreground" : "text-muted-foreground"}`}>
          {step.label}
          {step.count > 1 && (
            <span className="ml-1.5 rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
              {step.count} exits
            </span>
          )}
        </p>
        {reached ? (
          <>
            <p className="mt-0.5 text-xs tabular-nums text-foreground">{formatInstant(step.checkpoint.at)}</p>
            <p className="text-xs tabular-nums text-muted-foreground">
              Trip distance {formatMeters(step.checkpoint.distanceTravelledMeters)}
            </p>
            {step.count > 1 && <p className="text-[11px] text-muted-foreground">Showing the last exit</p>}
          </>
        ) : (
          <p className="mt-0.5 text-xs text-muted-foreground">Not reached yet</p>
        )}
        {next && (
          <p className="mt-2 xl:hidden">
            <GapTag value={next} />
          </p>
        )}
      </div>
    </li>
  );
}

/** Trip info card: time and distance between the milestones, then the timeline. */
export function TripMilestones({ milestones, className = "" }) {
  const steps = readSteps(milestones);
  const reached = steps.filter((step) => step.checkpoint).length;
  const differences = milestones?.differences ?? null;

  return (
    <section className={`rounded-xl border border-border/70 bg-card p-5 shadow-sm ${className}`}>
      <h2 className="mb-4 flex items-center gap-2 font-display text-sm font-semibold">
        <Flag className="size-4 text-accent" />
        Trip milestones
        <span className="ml-auto text-xs font-normal text-muted-foreground">
          {reached} of {steps.length} reached
        </span>
      </h2>

      {!milestones ? (
        <p className="text-xs text-muted-foreground">No milestones recorded for this trip.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {GAPS.map((gap) => (
              <GapCard key={gap.key} gap={gap} steps={steps} value={gapValue(gap, steps, differences)} />
            ))}
          </div>
          {!differences && (
            <p className="mt-2 text-[11px] text-muted-foreground">
              Worked out from the checkpoints so far; the server saves the final figures when the truck reaches the
              dealer.
            </p>
          )}

          <ol className="mt-7 xl:grid xl:grid-cols-5 xl:gap-4">
            {steps.map((step, index) => (
              <Step
                key={step.key}
                step={step}
                last={index === steps.length - 1}
                next={TIMELINE_LEGS[index] ? gapValue(TIMELINE_LEGS[index], steps, differences) : null}
              />
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
