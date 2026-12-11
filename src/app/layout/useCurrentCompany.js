import { useMatch } from "react-router-dom";
import { getCompanies } from "@/features/companies";
import { useScopedRecord } from "@/shared/lib/scope/scopeStore.js";

// The API has no single-company endpoint, so an unknown company is found in the first 100.
const ALL_COMPANIES_LIMIT = 100;

/**
 * The company the current route belongs to (/companies/:companyId/...), for the sidebar card and
 * the breadcrumb. Read from the scope store (filled by the companies list or an earlier visit);
 * the companies list is fetched only when this tab hasn't seen the company yet.
 */
export function useCurrentCompany() {
  const match = useMatch("/companies/:companyId/*");
  const rawId = match?.params.companyId;
  const companyId = rawId && rawId !== "new" ? rawId : null;

  const { data, isLoading } = useScopedRecord("companies", companyId, companyId ? ["company", companyId] : null, async () => {
    const companies = await getCompanies({ params: { page: 1, limit: ALL_COMPANIES_LIMIT } });
    return companies.find((item) => item._id === companyId) ?? null;
  });

  return { companyId, company: data ?? null, isLoading };
}
