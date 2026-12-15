import { useLocation } from "react-router-dom";
import { getCompanies } from "@/features/companies";
import { PATHS, useScope } from "@/app/navigation.jsx";
import { useScopedRecord } from "@/shared/lib/scope/scopeStore.js";

// The API has no single-company endpoint, so an unknown company is found in the first 100.
const ALL_COMPANIES_LIMIT = 100;

// Pages that are not inside a company, even when one is selected. The Companies list
// and the War Room are not listed: they keep the selected company in the sidebar, so
// you can go back to it.
const GLOBAL_PAGES = [PATHS.companyNew];

/**
 * The company the current page belongs to (the selected company, on company pages), for the
 * sidebar card and the breadcrumb. Read from the records cache (filled by the companies list or
 * an earlier visit); the companies list is fetched only when the company isn't known yet.
 */
export function useCurrentCompany() {
  const { pathname } = useLocation();
  const scope = useScope();
  const companyId = GLOBAL_PAGES.includes(pathname) ? null : scope.companyId;

  const { data, isLoading } = useScopedRecord("companies", companyId, companyId ? ["company", companyId] : null, async () => {
    const companies = await getCompanies({ params: { page: 1, limit: ALL_COMPANIES_LIMIT } });
    return companies.find((item) => item._id === companyId) ?? null;
  });

  return { companyId, company: data ?? null, isLoading };
}
