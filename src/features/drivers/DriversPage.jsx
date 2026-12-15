import { useCallback, useState } from "react";
import { DriverDrawer } from "./components/DriverDrawer.jsx";
import { UserRound } from "lucide-react";
import { useScope } from "@/app/navigation.jsx";
import { DataList } from "@/shared/components/common/DataList.jsx";
import { PageHeader } from "@/shared/components/common/PageHeader.jsx";
import { formatPhoneDisplay } from "@/shared/utils/formatPhone.js";
import { getDrivers } from "./drivers.api.js";

const SEARCH_FIELDS = ["driverName", "mobileNumber", "email", "licenceNumber"];
const NOUN = { one: "driver", many: "drivers" };
const COLUMNS = [
  { header: "Mobile", render: (driver) => driver.mobileNumber && <span className="font-mono text-[13px] tabular-nums">{formatPhoneDisplay(driver.mobileNumber)}</span> },
  { header: "Email", render: (driver) => driver.email && <span className="block truncate">{driver.email}</span> },
  { header: "Licence number", render: (driver) => driver.licenceNumber && <span className="font-mono text-[13px]">{driver.licenceNumber}</span> },
];

export function DriversPage() {
  const { companyId } = useScope();
  const [total, setTotal] = useState();
  const [adding, setAdding] = useState(false);
  const closeAdd = useCallback(() => setAdding(false), []);

  return (
    <section className="mx-auto max-w-7xl">
      <PageHeader title="Drivers" description="Drivers registered under this company" count={total} />
      <DataList
        swrKey={(page, limit) => ["drivers", companyId, page, limit]}
        fetchPage={(page, limit) => getDrivers(companyId, { page, limit })}
        itemsKey="drivers"
        searchFields={SEARCH_FIELDS}
        searchPlaceholder="Search by name, mobile, email or licence..."
        noun={NOUN}
        icon={UserRound}
        emptyDescription="Register the first driver for this company."
        onAdd={() => setAdding(true)}
        onTotal={setTotal}
        primary={(driver) => ({ title: driver.driverName })}
        columns={COLUMNS}
        sortable
      />
      <DriverDrawer open={adding} onClose={closeAdd} />
    </section>
  );
}
