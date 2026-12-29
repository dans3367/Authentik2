import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, ExternalLink, Globe, Loader2 } from "lucide-react";
import { BLOG_DOMAIN } from "@shared/blogAddress";
import { BlogAddressField, useBlogAddress } from "@/components/BlogAddressField";
import { useToast } from "@/hooks/use-toast";

const endpoint = "/api/blog-design/address";
type Address = { blogSubdomain: string | null; canClaim: boolean; suggestion?: string };

function SavedAddress({ name }: { name: string }) {
  const { toast } = useToast();
  const url = `https://${name}.${BLOG_DOMAIN}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Blog URL copied" });
    } catch {
      toast({ title: "Select and copy the link above.", variant: "destructive" });
    }
  }
  return (
    <div className="blog-address-saved">
      <h3><Globe size={16} /> Newsletter blog address</h3>
      <a href={url} rel="noopener noreferrer" target="_blank">{url} <ExternalLink size={14} /></a>
      <button className="nl-btn" type="button" onClick={copy}><Copy size={15} /> Copy URL</button>
    </div>
  );
}

function ChooseAddress({ suggestion }: { suggestion: string }) {
  const [name, setName] = useState(suggestion);
  const check = useBlogAddress(name, true);
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: async (): Promise<Address> => {
      const result = await fetch(endpoint, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blogSubdomain: name }),
      });
      const data = await result.json();
      if (!result.ok) {
        if (data.alreadySet) void qc.invalidateQueries({ queryKey: [endpoint] });
        else if (result.status === 409) qc.setQueryData(["blog-availability", name], { available: false });
        throw new Error(data.message || "Couldn’t save this blog address.");
      }
      return data;
    },
    onSuccess: data => qc.setQueryData([endpoint], data),
  });
  const allowed = check.available && !save.isPending;
  return (
    <form className="blog-address-claim" onSubmit={event => {
      event.preventDefault();
      if (allowed) save.mutate();
    }}>
      <BlogAddressField name={name} check={check} disabled={save.isPending}
        hint="Choose carefully. Once saved, this address stays with your blog."
        conflict={save.error?.message} onChange={value => { save.reset(); setName(value); }} />
      <button className="nl-btn nl-primary" type="submit" disabled={!allowed}>
        {save.isPending ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
        Save blog address
      </button>
    </form>
  );
}

export function ManagementBlogAddress() {
  const { data, isError, refetch } = useQuery<Address>({
    queryKey: [endpoint],
    queryFn: async ({ signal }) => {
      const response = await fetch(endpoint, { credentials: "include", signal });
      if (!response.ok) throw new Error("Couldn’t load your blog address.");
      return response.json();
    },
  });
  if (data?.blogSubdomain) return <SavedAddress name={data.blogSubdomain} />;
  if (data?.canClaim) return <ChooseAddress suggestion={data.suggestion ?? ""} />;
  if (isError) return <div className="blog-address-saved">
    <p>Couldn’t load your blog address.</p>
    <button className="nl-btn" type="button" onClick={() => void refetch()}>Try again</button>
  </div>;
  return <p className="mp-sub" role="status">
    {data ? "The account owner can choose a newsletter blog address here." : "Loading blog address…"}
  </p>;
}
