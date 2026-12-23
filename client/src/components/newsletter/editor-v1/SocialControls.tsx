import { ArrowDown, ArrowUp, X } from "lucide-react";
import type { Props } from "@shared/newsletterV1";
import { platforms, platformNames, profileLinks, socialIcon, socialUrl, type ProfileLinks } from "@shared/socialLinks";
import { Options, Range } from "./Controls";

export function SocialControls({ profile, value, change }: {
  profile?: ProfileLinks | null; value: Props; change: (patch: Props) => void;
}) {
  const links = value.socialLinks ?? [];
  const defaults = profileLinks(profile);
  function move(index: number, by: number) {
    const next = [...links];
    next.splice(index + by, 0, ...next.splice(index, 1));
    change({ socialLinks: next });
  }

  return <>
    <fieldset className="ev-social">
      <legend>Add a platform</legend>
      <div className="ev-platforms">
        {platforms.map(platform => {
          const added = links.some(link => link.platform === platform);
          const label = (added ? "Already added " : "Add ") + platformNames[platform];
          return <button key={platform} aria-label={label} title={label} disabled={added}
            onClick={() => {
              change({ socialLinks: [...links, { platform, href: profile?.[platform] ?? "" }] });
              requestAnimationFrame(() => document.getElementById("ev-url-" + platform)?.focus());
            }}>
            <img width={26} height={26} src={socialIcon(platform)} alt="" />
          </button>;
        })}
      </div>
      {defaults.length ? <>
        <p>Links start from your company profile. Changes here apply only to this block.</p>
        {!links.length && <button className="ev-clear" onClick={() => change({ socialLinks: defaults })}>Add company links</button>}
      </> : <p>Choose a platform and enter its URL. Save links in Company Profile to reuse them in new blocks.</p>}
      {links.map(({ platform, href }, index) => {
        const name = platformNames[platform];
        const invalid = !!href && !socialUrl.safeParse(href).success;
        const saved = profile?.[platform];
        function setUrl(url: string) {
          change({ socialLinks: links.map(link => link.platform === platform ? { platform, href: url } : link) });
        }
        return <div key={platform} className="ev-field">
          <div className="ev-social-row">
            <img src={socialIcon(platform)} width={18} height={18} alt="" />
            <label htmlFor={"ev-url-" + platform}>{name}</label>
            <button aria-label={"Move " + name + " up"} disabled={!index} onClick={() => move(index, -1)}><ArrowUp /></button>
            <button aria-label={"Move " + name + " down"} disabled={index === links.length - 1} onClick={() => move(index, 1)}><ArrowDown /></button>
            <button aria-label={"Remove " + name} onClick={() => change({ socialLinks: links.filter(link => link.platform !== platform) })}><X /></button>
          </div>
          <input id={"ev-url-" + platform} type="url" aria-label={name + " URL"} placeholder="https://" value={href}
            maxLength={2048} aria-invalid={invalid} onChange={e => setUrl(e.target.value)} />
          {invalid && <small role="alert">Use a full http or https URL.</small>}
          {saved && saved !== href && <button className="ev-clear" onClick={() => setUrl(saved)}>Use {name} profile link</button>}
        </div>;
      })}
    </fieldset>
    <Options label="Display" options={{ icons: "Icons only", both: "Icons and names", labels: "Names only" }}
      value={value.socialDisplay ?? "icons"} change={socialDisplay => change({ socialDisplay })} />
    {value.socialDisplay !== "labels" && <Range label="Icon size" min={20} max={48} value={value.iconSize ?? 32}
      change={iconSize => change({ iconSize })} />}
  </>;
}
