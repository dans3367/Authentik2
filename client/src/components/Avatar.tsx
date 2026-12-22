import type { ExtendedUser } from "@/lib/betterAuthClient";
import { getUserInitials } from "@/lib/avatarUpload";
import { cn } from "@/lib/utils";
import { useCompanyLogo } from "@/hooks/useCompanyProfile";
import { Avatar as Root, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export function personalName(user: ExtendedUser) {
  return [user.firstName, user.lastName].filter(Boolean).join(" ").trim() || user.name || user.email;
}

export function Avatar({ user, className, photo }: {
  user: ExtendedUser;
  className?: string;
  photo: string | undefined;
}) {
  return (
    <Root className={cn("size-10 text-sm", className)} aria-hidden>
      <AvatarImage src={photo} alt="" className="object-cover" />
      <AvatarFallback className="bg-gradient-to-br from-blue-600 to-purple-600 font-bold text-white">
        {getUserInitials(personalName(user))}
      </AvatarFallback>
    </Root>
  );
}

export function CompanyLogo({ name, className }: { name: string; className?: string }) {
  const { data } = useCompanyLogo();
  return (
    <Root className={cn("size-10 rounded-xl", className)} aria-hidden>
      <AvatarImage src={data?.logoUrl || undefined} alt="" className="bg-white object-contain" />
      <AvatarFallback className="rounded-none bg-[var(--nl-ink)] font-bold text-[var(--nl-panel)]">
        {name.charAt(0).toUpperCase()}
      </AvatarFallback>
    </Root>
  );
}
