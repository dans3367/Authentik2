import { buildApiUrl } from "@/lib/apiConfig";
import { useState, type FormEvent } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { AccountPanel } from "@/components/AccountPanel";
import { passwordHint, signupPassword } from "@shared/registration";

export default function ResetPasswordPage() {
  const token = new URLSearchParams(window.location.search).get("token");
  const [state, setState] = useState<"ready" | "saving" | "expired" | "done">(token ? "ready" : "expired");
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || state !== "ready") return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password"));
    const check = signupPassword.safeParse(password);
    if (!check.success) return setError(check.error.issues[0].message);
    if (password !== form.get("repeat")) return setError("The passwords don’t match.");

    setState("saving");
    setError("");
    try {
      const response = await fetch(buildApiUrl("/api/auth/reset-password"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json();
      if (response.ok && data.success) return setState("done");
      if (response.status === 400 && !data.errors) return setState("expired");
      setError(data.errors?.[0] || data.message || "Couldn’t update your password. Please try again.");
    } catch {
      setError("Couldn’t reach the server. Check your connection and try again.");
    }
    setState("ready");
  }

  if (state === "done") {
    return (
      <AccountPanel
        tone="green"
        label="Account security"
        title="Password updated"
        text="You’re signed out on all devices. Use your new password to sign back in."
        testId="reset-done"
      >
        <a className="nl-btn nl-primary" href="/auth">
          Sign in <ArrowRight size={18} />
        </a>
      </AccountPanel>
    );
  }
  if (state === "expired") {
    return (
      <AccountPanel
        tone="pink"
        label="Password reset"
        title="This link is no longer valid"
        text="Reset links expire after one hour and can only be used once."
        testId="reset-expired"
      >
        <a className="nl-btn nl-primary" href="/auth#forgot">
          Request a new link <ArrowRight size={18} />
        </a>
      </AccountPanel>
    );
  }
  return (
    <AccountPanel tone="lilac" label="Account security" title="Choose a new password" text={passwordHint}>
      <form className="ts-resend" onSubmit={save}>
        <div className="ts-field">
          <label htmlFor="new-password">New password</label>
          <input type="password" id="new-password" name="password" autoComplete="new-password" required />
        </div>
        <div className="ts-field">
          <label htmlFor="repeat-password">Confirm password</label>
          <input type="password" id="repeat-password" name="repeat" autoComplete="new-password" required />
        </div>
        {error && (
          <p className="account-error" role="alert">
            {error}
          </p>
        )}
        <button className="nl-btn nl-primary" type="submit" disabled={state === "saving"}>
          {state === "saving" ? (
            <>
              <Loader2 className="animate-spin" /> Saving…
            </>
          ) : (
            <>
              Update password <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>
    </AccountPanel>
  );
}
