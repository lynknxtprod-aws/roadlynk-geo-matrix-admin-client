import { History, Truck } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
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
  const { companyId } = useParams();
  const navigate = useNavigate();
  const [total, setTotal] = useState();
  const [adding, setAdding] = useState(false);
  const closeAdd = useCallback(() => setAdding(false), []);
  const base = `/companies/${encodeURIComponent(companyId)}/trucks`;
  const tripsPath = (truck) => `${base}/${encodeURIComponent(truck._id)}/trips`;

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
        primary={(truck) => ({ title: truck.truckNumber, href: tripsPath(truck), state: { truck: { ...truck, companyId } } })}
        columns={COLUMNS}
        sortable
        onOpen={(truck) => navigate(tripsPath(truck), { state: { truck: { ...truck, companyId } } })}
        action={(truck) => (
          <Link to={tripsPath(truck)} state={{ truck: { ...truck, companyId } }} className={listButton.view} aria-label={`Trips of ${truck.truckNumber}`}>
            <History className="size-3.5" />
            Trips
          </Link>
        )}
      />
      <TruckDrawer open={adding} onClose={closeAdd} />
    </section>
  );
}
