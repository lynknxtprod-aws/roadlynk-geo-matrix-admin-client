import { useCallback, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { Eye, Factory } from "lucide-react";
import { DataList } from "@/shared/components/common/DataList.jsx";
import { listButton } from "@/shared/components/common/ListStates.jsx";
import { getFactories } from "../../factories.api.js";
import { readGeofences } from "../../geofence/geofence.geometry.js";
import { FactoryDrawer } from "./components/FactoryDrawer.jsx";

const SEARCH_FIELDS = ["factoryName", "factoryCode", (factory) => factory.address?.city];
const NOUN = { one: "factory", many: "factories" };
const zoneCountOf = (factory) => {
  const geofences = readGeofences(factory);
  return geofences.factory.length + (geofences.weighbridge ? 1 : 0);
};
const placeOf = (factory) => [factory.address?.city, factory.address?.state].filter(Boolean).join(", ") || null;

const COLUMNS = [
  { header: "Location", render: placeOf },
  {
    header: "Geofences",
    render: (factory) => {
      const zones = zoneCountOf(factory);
      return (
        <span className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold ${zones ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
          {zones ? `${zones} ${zones === 1 ? "zone" : "zones"}` : "Not set"}
        </span>
      );
    },
  },
];

/** Factories tab of the client page. */
export function FactoriesTab() {
  const { companyId, clientId } = useParams();
  const { clientName } = useOutletContext() ?? {};
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const closeAdd = useCallback(() => setAdding(false), []);
  const basePath = `/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(clientId)}/factories`;
  const pathOf = (factory) => `${basePath}/${encodeURIComponent(factory._id)}`;

  return (
    <>
      <DataList
        swrKey={(page, limit) => ["factories", companyId, clientId, page, limit]}
        fetchPage={(page, limit) => getFactories(companyId, clientId, { page, limit })}
        itemsKey="factories"
        searchFields={SEARCH_FIELDS}
        searchPlaceholder="Search factories by name, code or city..."
        noun={NOUN}
        icon={Factory}
        emptyDescription="Add the client's pickup sites. You can draw each factory's geofences after saving it."
        onAdd={() => setAdding(true)}
        primary={(factory) => ({ title: factory.factoryName, code: factory.factoryCode, href: pathOf(factory), state: { clientName } })}
        columns={COLUMNS}
        sortable
        onOpen={(factory) => navigate(pathOf(factory), { state: { clientName } })}
        action={(factory) => (
          <Link to={pathOf(factory)} state={{ clientName }} className={listButton.view} aria-label={`View ${factory.factoryName}`}>
            <Eye className="size-3.5" />
            View
          </Link>
        )}
      />
      <FactoryDrawer open={adding} onClose={closeAdd} />
    </>
  );
}
