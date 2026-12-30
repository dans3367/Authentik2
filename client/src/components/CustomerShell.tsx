import type { ReactNode } from "react";
import { renderEmailHeader, type EmailFrameDesign } from "@shared/emailFrame";
import { ZippFooter } from "@shared/ZippFooter";
import { StandaloneShell } from "./TaskyStandalone";
import "./customer-shell.css";

export function CustomerShell({ branding, children }: { branding?: EmailFrameDesign | null; children: ReactNode }) {
  const header = branding && renderEmailHeader(branding);
  return (
    <StandaloneShell hideBrand className="up-page">
      <div className="up-card">
        {header && <header className="up-company" dangerouslySetInnerHTML={{ __html: header }} />}
        {children}
      </div>
      <ZippFooter />
    </StandaloneShell>
  );
}
