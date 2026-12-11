import { useCallback, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { Eye, Store } from "lucide-react";
import { DataList } from "@/shared/components/common/DataList.jsx";
import { listButton } from "@/shared/components/common/ListStates.jsx";
import { formatPhoneDisplay } from "@/shared/utils/formatPhone.js";
import { getDealers } from "../../dealers.api.js";
import { DealerDrawer } from "./components/DealerDrawer.jsx";

const SEARCH_FIELDS = ["dealerName", "dealerCode", "contactPerson", "phone", (dealer) => dealer.address?.city];
const NOUN = { one: "dealer", many: "dealers" };

const COLUMNS = [
  {
    header: "Contact",
    render: (dealer) =>
      dealer.contactPerson || dealer.phone ? (
        <div className="min-w-0">
          <p className="truncate font-medium text-slate-800">{dealer.contactPerson || "—"}</p>
          {dealer.phone && <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">{formatPhoneDisplay(dealer.phone)}</p>}
        </div>
      ) : null,
  },
  { header: "Location", render: (dealer) => [dealer.address?.city, dealer.address?.state].filter(Boolean).join(", ") || null },
];

/** Dealers tab of the client page. */
export function DealersTab() {
  const { companyId, clientId } = useParams();
  const { clientName } = useOutletContext() ?? {};
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const closeAdd = useCallback(() => setAdding(false), []);
  const basePath = `/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(clientId)}/dealers`;
  const pathOf = (dealer) => `${basePath}/${encodeURIComponent(dealer._id)}`;

  return (
    <>
      <DataList
        swrKey={(page, limit) => ["dealers", companyId, clientId, page, limit]}
        fetchPage={(page, limit) => getDealers(companyId, clientId, { page, limit })}
        itemsKey="dealers"
        searchFields={SEARCH_FIELDS}
        searchPlaceholder="Search dealers by name, code, contact or city..."
        noun={NOUN}
        icon={Store}
        emptyDescription="Add the delivery points this client ships to."
        onAdd={() => setAdding(true)}
        primary={(dealer) => ({ title: dealer.dealerName, code: dealer.dealerCode, href: pathOf(dealer), state: { clientName } })}
        columns={COLUMNS}
        sortable
        onOpen={(dealer) => navigate(pathOf(dealer), { state: { clientName } })}
        action={(dealer) => (
          <Link to={pathOf(dealer)} state={{ clientName }} className={listButton.view} aria-label={`View ${dealer.dealerName}`}>
            <Eye className="size-3.5" />
            View
          </Link>
        )}
      />
      <DealerDrawer open={adding} onClose={closeAdd} />
    </>
  );
}
