import { History, Truck } from "lucide-react";
import { PATHS, ScopedLink, useGo, useScope } from "@/app/navigation.jsx";
import { DataList } from "@/shared/components/common/DataList.jsx";
import { listButton } from "@/shared/components/common/ListStates.jsx";
import { PageHeader } from "@/shared/components/common/PageHeader.jsx";
import { useCallback, useState } from "react";
import { TruckDrawer } from "./components/TruckDrawer.jsx";
import { getTrucks } from "../../services/trucksService.js";
import { truckProviderLabel } from "../../trucks.domain.js";

const SEARCH_FIELDS = ["truckNumber", "truckProvider", (truck) => truckProviderLabel(truck.truckProvider)];
const NOUN = { one: "truck", many: "trucks" };
const COLUMNS = [{ header: "Provider", render: (truck) => truckProviderLabel(truck.truckProvider) }];

export function TrucksPage() {
  const { companyId } = useScope();
  const go = useGo();
  const [total, setTotal] = useState();
  const [adding, setAdding] = useState(false);
  const closeAdd = useCallback(() => setAdding(false), []);
  const scopeOf = (truck) => ({ truckId: truck._id });

  return (
    <section className="mx-auto max-w-7xl">
      <PageHeader title="Trucks" description="Trucks registered under this company" count={total} />
      <DataList
        swrKey={(page, limit) => ["trucks", companyId, page, limit]}
        fetchPage={(page, limit) => getTrucks(companyId, { page, limit })}
        itemsKey="trucks"
        searchFields={SEARCH_FIELDS}
        searchPlaceholder="Search by truck number or provider..."
        noun={NOUN}
        icon={Truck}
        emptyDescription="Register the first truck for this company."
        onAdd={() => setAdding(true)}
        onTotal={setTotal}
        primary={(truck) => ({ title: truck.truckNumber, href: PATHS.truckTrips, scope: scopeOf(truck), state: { truck: { ...truck, companyId } } })}
        columns={COLUMNS}
        sortable
        onOpen={(truck) => go(PATHS.truckTrips, scopeOf(truck), { state: { truck: { ...truck, companyId } } })}
        action={(truck) => (
          <ScopedLink to={PATHS.truckTrips} scope={scopeOf(truck)} state={{ truck: { ...truck, companyId } }} className={listButton.view} aria-label={`Trips of ${truck.truckNumber}`}>
            <History className="size-3.5" />
            Trips
          </ScopedLink>
        )}
      />
      <TruckDrawer open={adding} onClose={closeAdd} />
    </section>
  );
}
