import { businessTypeLimit } from "@shared/companySchemas";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Store } from "lucide-react";

interface Props {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

export function BusinessTypeField({ value, onChange, error }: Props) {
  return <>
    <Label htmlFor="business-type">
      <Store className="h-3.5 w-3.5" aria-hidden />
      Business Type
    </Label>
    <Input
      id="business-type"
      data-testid="input-business-type"
      placeholder="e.g. Donut shop, yoga studio, or florist"
      value={value}
      onChange={event => onChange(event.target.value)}
      maxLength={businessTypeLimit}
      required
      aria-invalid={!!error || undefined}
      aria-describedby={error ? "business-type-error" : "business-type-hint"}
    />
    {error
      ? <p id="business-type-error" className="ob-error text-sm text-red-500" role="alert">{error}</p>
      : <p id="business-type-hint" className="ob-hint text-sm text-muted-foreground">We’ll use this to suggest newsletter examples for your business.</p>}
  </>;
}
