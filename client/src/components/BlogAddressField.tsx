import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Globe, Loader2 } from "lucide-react";
import { BLOG_DOMAIN, blogSubdomainSchema, blogTakenMessage } from "@shared/blogAddress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import "./blog-address-field.css";

export function useBlogAddress(name: string, enabled: boolean) {
  const [debounced, setDebounced] = useState("");
  const parsed = blogSubdomainSchema.safeParse(name);
  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => setDebounced(name), 350);
    return () => clearTimeout(timer);
  }, [name, enabled]);
  const ready = enabled && parsed.success && name === debounced;
  const check = useQuery<{ available: boolean }>({
    queryKey: ["blog-availability", debounced],
    enabled: ready,
    retry: false,
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const result = await fetch("/api/company/blog-availability?name=" + encodeURIComponent(debounced),
        { credentials: "include", signal });
      if (!result.ok) throw new Error("Blog address check failed");
      const data = await result.json();
      if (typeof data?.available !== "boolean") throw new Error("Invalid blog availability response");
      return data;
    },
  });
  return {
    available: ready && !check.isFetching && !check.isError && check.data?.available === true,
    issue: !parsed.success ? parsed.error.issues[0].message
      : ready && check.data?.available === false ? blogTakenMessage : undefined,
    failed: ready && check.isError,
    retry: () => void check.refetch(),
  };
}

export function BlogAddressField({ name, onChange, disabled, check, conflict, hint }: {
  name: string;
  onChange: (value: string) => void;
  disabled: boolean;
  check: ReturnType<typeof useBlogAddress>;
  conflict?: string;
  hint: string;
}) {
  const issue = conflict || check.issue;
  return (
    <div className="blog-address-field">
      <Label htmlFor="blogSubdomain"><Globe size={16} /> Newsletter blog address</Label>
      <p id="blog-hint">{hint}</p>
      <div className="blog-address-input">
        <Input id="blogSubdomain" data-testid="input-blog-subdomain" value={name}
          autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="your-name"
          aria-invalid={!!issue} aria-describedby="blog-hint blog-domain blog-status"
          disabled={disabled} onChange={event => onChange(event.target.value.trim().toLowerCase())} />
        <span id="blog-domain">.{BLOG_DOMAIN}</span>
      </div>
      <div id="blog-status" role="status" data-error={!!issue || check.failed}>
        {issue || (check.failed
          ? <>Couldn’t check availability. <button type="button" onClick={check.retry}>Try again</button></>
          : check.available
            ? <><Check size={15} /> {name}.{BLOG_DOMAIN} is available</>
            : <><Loader2 size={14} className="animate-spin" /> Checking availability…</>)}
      </div>
    </div>
  );
}
