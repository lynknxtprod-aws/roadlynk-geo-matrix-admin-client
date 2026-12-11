// Public API of the companies feature.
// Other features import from "@/features/companies", never from files inside it.
export { getCompanies, getCompaniesPage } from "./services/companiesService.js";
export { companyInitials, formatCompanyAddress } from "./companies.domain.js";
