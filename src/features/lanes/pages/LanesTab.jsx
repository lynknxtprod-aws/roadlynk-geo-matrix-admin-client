import { Eye, Route } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import { PATHS, ScopedLink, useGo, useScope } from "@/app/navigation.jsx";
import { DataList } from "@/shared/components/common/DataList.jsx";
import { listButton } from "@/shared/components/common/ListStates.jsx";
import { getLanes } from "../lanes.api.js";
import { formatDistanceKm, formatDuration, formatSapKm } from "../lanes.domain.js";

const laneTitle = (lane) => `${lane.from?.name || "Factory"} → ${lane.to?.name || "Dealer"}`;
const SEARCH_FIELDS = [(lane) => lane.from?.name, (lane) => lane.to?.name];
const NOUN = { one: "lane", many: "lanes" };
const COLUMNS = [
  { header: "SAP distance", render: (lane) => <span className="font-semibold tabular-nums">{formatSapKm(lane.sapKm)}</span> },
  { header: "Road distance", render: (lane) => <span className="tabular-nums">{formatDistanceKm(lane.route?.distanceMeters)}</span> },
  { header: "Est. duration", render: (lane) => <span className="tabular-nums">{formatDuration(lane.route?.durationSeconds)}</span> },
];

/** Lanes tab of the client page: factory-to-dealer distances, built from this client's factories and dealers. */
export function LanesTab() {
  const { companyId, clientId } = useScope();
  const { clientName } = useOutletContext() ?? {};
  const go = useGo();
  const scopeOf = (lane) => ({ laneId: lane._id });

  return (
    <DataList
      swrKey={(page, limit) => ["lanes", companyId, clientId, page, limit]}
      fetchPage={(page, limit) => getLanes(companyId, { clientId, page, limit })}
      itemsKey="lanes"
      searchFields={SEARCH_FIELDS}
      searchPlaceholder="Search lanes by factory or dealer..."
      noun={NOUN}
      icon={Route}
      emptyDescription="Connect one of this client's factories to one of its dealers to set the SAP and road distance."
      onAdd={() => go(PATHS.laneNew, null, { state: { clientName } })}
      primary={(lane) => ({ title: laneTitle(lane), href: PATHS.lane, scope: scopeOf(lane), state: { clientName } })}
      columns={COLUMNS}
      sortable
      onOpen={(lane) => go(PATHS.lane, scopeOf(lane), { state: { clientName } })}
      action={(lane) => (
        <ScopedLink to={PATHS.lane} scope={scopeOf(lane)} state={{ clientName }} className={listButton.view} aria-label={`View lane ${laneTitle(lane)}`}>
          <Eye className="size-3.5" />
          View
        </ScopedLink>
      )}
    />
  );
}
