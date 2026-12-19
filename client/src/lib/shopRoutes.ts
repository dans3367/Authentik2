import { useParams, useRoute, useSearch } from "wouter";

/**
 * Where the shop pages link to. Inside /management the list, new, details and
 * edit pages all live in the Shops tab (driven by search params), so the
 * management header and menu stay in place; elsewhere they keep their own routes.
 */
export interface ShopRoutes {
  embedded: boolean;
  list: string;
  create: string;
  detail: (id: string) => string;
  edit: (id: string) => string;
}

const standalone: ShopRoutes = {
  embedded: false,
  list: "/shops",
  create: "/shops/new",
  detail: (id) => `/shops/${id}`,
  edit: (id) => `/shops/${id}/edit`,
};

const tab = "/management?tab=shops";
const embedded: ShopRoutes = {
  embedded: true,
  list: tab,
  create: `${tab}&shop=new`,
  detail: (id) => `${tab}&shop=${encodeURIComponent(id)}`,
  edit: (id) => `${tab}&shop=${encodeURIComponent(id)}&view=edit`,
};

export function useShopRoutes(): ShopRoutes {
  const [management] = useRoute("/management");
  return management ? embedded : standalone;
}

/** The shop id from the /shops/:id route, or from ?shop= inside the Shops tab. */
export function useShopId(): string | undefined {
  const params = useParams<{ id?: string }>();
  const search = useSearch();
  return params.id ?? new URLSearchParams(search).get("shop") ?? undefined;
}

export type ShopView = { page: "list" } | { page: "new" } | { page: "detail" | "edit"; id: string };

export function shopView(params: URLSearchParams): ShopView {
  const shop = params.get("shop");
  if (!shop) return { page: "list" };
  if (shop === "new") return { page: "new" };
  return { page: params.get("view") === "edit" ? "edit" : "detail", id: shop };
}

/** Orders the views so the slide goes forward when drilling in and back when returning. */
export function shopViewDepth(view: ShopView) {
  return view.page === "list" ? 0 : view.page === "edit" ? 2 : 1;
}
