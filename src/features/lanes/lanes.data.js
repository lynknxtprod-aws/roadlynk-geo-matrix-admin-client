import { getFactories } from "../factories/factories.api.js";
import { getDealers } from "../dealers/dealers.api.js";

async function getAllPages(fetchPage) {
  const first = await fetchPage(1);
  const items = [...(first.items || [])];
  const totalPages = Number(first.pagination?.totalPages || 1);
  for (let page = 2; page <= totalPages; page += 1) {
    const next = await fetchPage(page);
    items.push(...(next.items || []));
  }
  return items;
}

export async function getClientLaneOptions(companyId, clientId) {
  const [factories, dealers] = await Promise.all([
    getAllPages(async (page) => {
      const result = await getFactories(companyId, clientId, { page, limit: 100 });
      return { items: result.factories, pagination: result.pagination };
    }),
    getAllPages(async (page) => {
      const result = await getDealers(companyId, clientId, { page, limit: 100 });
      return { items: result.dealers, pagination: result.pagination };
    }),
  ]);
  return { factories, dealers };
}
