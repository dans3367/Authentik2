import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

type CampaignSender = { fromName: string; fromEmail: string; replyTo: string };

export function useCampaignSender(enabled = true) {
  const { data } = useQuery<CampaignSender>({
    queryKey: ["/api/newsletters/sender"],
    queryFn: async () => (await apiRequest("GET", "/api/newsletters/sender")).json(),
    enabled,
    staleTime: 0,
  });
  return {
    from: data ? `${data.fromName} <${data.fromEmail}>` : "—",
    replyTo: data?.replyTo,
  };
}
