import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAppSelector, useAppDispatch } from "@/store";
import { setSelectedShop } from "@/store/shopSlice";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Store } from "lucide-react";

interface Shop {
  id: string;
  name: string;
  status: string;
}

export function useShops() {
  const { isAuthenticated } = useReduxAuth();
  const { data, isLoading } = useQuery({
    queryKey: ["/api/shops", { limit: 100 }],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/shops?limit=100");
      return response.json();
    },
    enabled: isAuthenticated,
  });

  const shops: Shop[] = data?.shops || [];

  return { shops, isLoading };
}

export function ShopSelector() {
  const dispatch = useAppDispatch();
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);
  const { user, isAuthenticated } = useReduxAuth();

  const { shops, isLoading } = useShops();

  // Server-stored per-user preference. Lets the shop selection survive logout
  // (which purges redux-persist) and follow the user across devices.
  const { data: preferenceData } = useQuery<{ shopId: string | null }>({
    queryKey: ["/api/users/shop-preference", user?.id],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/users/shop-preference");
      return response.json();
    },
    enabled: isAuthenticated && !!user?.id,
    staleTime: Infinity,
  });

  const hydratedForUserRef = useRef<string | null>(null);
  useEffect(() => {
    if (!preferenceData || !user?.id) return;
    if (hydratedForUserRef.current === user.id) return;

    // Apply the preference right away, then settle it once the shop list is in.
    const storedId = preferenceData.shopId;
    const available = isLoading || shops.some((s) => s.id === storedId);
    const nextId = available ? storedId : null;
    if (nextId !== selectedShopId) dispatch(setSelectedShop(nextId));
    if (!isLoading) hydratedForUserRef.current = user.id;
  }, [preferenceData, user?.id, shops, isLoading, selectedShopId, dispatch]);

  // A selected shop that is gone from the list was deleted, locked by a downgrade,
  // or the plan no longer includes shops. Fall back to "All Shops": otherwise every
  // page stays filtered to it, with no selector to undo that. The stored preference
  // is kept, so the selection returns once the shop does.
  const selectionMissing = !!selectedShopId && !isLoading && !shops.some((s) => s.id === selectedShopId);
  useEffect(() => {
    if (selectionMissing) dispatch(setSelectedShop(null));
  }, [selectionMissing, dispatch]);

  const handleChange = (value: string) => {
    const nextId = value === "all" ? null : value;
    dispatch(setSelectedShop(nextId));
    // Fire-and-forget — UI has already updated optimistically.
    apiRequest("PATCH", "/api/users/shop-preference", { shopId: nextId }).catch(
      (error) => {
        console.warn("[ShopSelector] Failed to persist shop preference:", error);
      },
    );
  };

  // Don't render if user has 0 or 1 shops
  if (isLoading || shops.length <= 1) {
    return null;
  }

  return (
    <Select value={selectedShopId ?? "all"} onValueChange={handleChange}>
      <SelectTrigger className="w-[180px] h-9 text-sm">
        <Store className="h-4 w-4 mr-2 shrink-0 text-muted-foreground" />
        <SelectValue placeholder="All Shops" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All Shops</SelectItem>
        {shops.map((shop) => (
          <SelectItem key={shop.id} value={shop.id}>
            {shop.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
