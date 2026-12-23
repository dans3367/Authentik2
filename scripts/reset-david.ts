// npm run reset:david [-- --apply [--newsletters | --forms]]
// Only reset this development account. No account, company or verification changes.
import { parseArgs } from "node:util";
import postgres from "postgres";
import { getConvexClient, internal } from "../server/utils/convexClient";

const email = "david1@zendwise.com";
const { values } = parseArgs({
  options: { apply: { type: "boolean" }, newsletters: { type: "boolean" }, forms: { type: "boolean" } },
});
const includeLetters = values.newsletters || !values.forms;
const includeForms = values.forms || !values.newsletters;
const url = new URL(process.env.DATABASE_URL ?? "");
if (process.env.NODE_ENV === "production" || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
  throw new Error("This reset is only available on a local development database.");
}

// The current local test batch predates the marker. Never infer provenance
// from a draft's title, template or age. These IDs stop matching after reset.
const legacyBatch = new Set([
  "3a56a3f2-5bcd-4ae4-a1d9-f706866d4e19", "6f58823f-7daf-4a80-a8b8-93bc2446d841",
  "7d39cc51-43c4-49e2-907e-afd0ce1af911", "872694dd-0ae7-4cd5-ab8e-f910c87efd80",
  "02e3f3c9-7943-4d80-a669-d4634801e019", "6a734307-6fe3-4885-8a44-5bda624647e9",
]);
type Draft = { id: string; title: string; document: string | null };
function isStarter(row: Draft) {
  if (legacyBatch.has(row.id)) return true;
  try { return JSON.parse(row.document ?? "null")?.starterDraft === true; }
  catch { return false; }
}

const sql = postgres(url.href, { max: 1, connect_timeout: 5 });
try {
  const removed = await sql.begin(async tx => {
    const [user] = await tx`select id, tenant_id from better_auth_user where email = ${email} for update`;
    if (!user) throw new Error(`No local account for ${email}.`);
    const { id, tenant_id: tenant } = user;
    const companies = await tx`select id from companies where tenant_id = ${tenant} and owner_id = ${id} for update`;
    if (companies.length !== 1) throw new Error("Expected one company owned by the test account.");
    const kinds = [...(includeLetters ? ["newsletter"] : []), ...(includeForms ? ["form"] : [])];
    // The worker must successfully delete its leased row before it can save a
    // draft. Lock jobs first so an in-flight generation cannot undo a reset.
    const jobs = await tx`select id from initial_setup_jobs
      where company_id = ${companies[0].id} and requested_by = ${id}
      and coalesce(brief->>'kind', 'newsletter') in ${tx(kinds)} for update`;
    const letters = includeLetters ? (await tx<Draft[]>`
      select id, title, puck_data as document from newsletters
      where tenant_id = ${tenant} and user_id = ${id} and email_type = 'newsletter'
        and status = 'draft' and deleted_at is null and archived_at is null
        and scheduled_at is null and sent_at is null and published_at is null and not publish_to_blog
        and recipient_count = 0 and trigger_run_id is null and created_at = updated_at
      for update`).filter(isStarter) : [];
    const forms = includeForms ? (await tx<Draft[]>`
      select id, title, form_data as document from forms
      where tenant_id = ${tenant} and user_id = ${id} and not is_active
        and response_count = 0 and created_at = updated_at
        and not exists (select 1 from form_responses where form_id = forms.id)
      for update`).filter(isStarter) : [];

    console.log(`${values.apply ? "Reset" : "Preview"} for ${email}`);
    for (const row of letters) console.log("  Newsletter •", row.title);
    for (const row of forms) console.log("  Form •", row.title);
    console.log(`${letters.length} newsletters, ${forms.length} forms, ${jobs.length} pending jobs`);
    if (!values.apply) {
      const scope = includeLetters && includeForms ? "" : includeLetters ? " --newsletters" : " --forms";
      console.log(`No changes made. To reset, run npm run reset:david -- --apply${scope}`);
      return [];
    }

    const ids = letters.map(row => row.id);
    if (jobs.length) await tx`delete from initial_setup_jobs where id in ${tx(jobs.map(row => row.id))}`;
    if (ids.length) await tx`delete from newsletters where tenant_id = ${tenant} and user_id = ${id} and id in ${tx(ids)}`;
    if (forms.length) await tx`delete from forms where tenant_id = ${tenant} and user_id = ${id} and id in ${tx(forms.map(row => row.id))}`;
    return ids;
  });

  // The local reset is already committed. Convex only mirrors the list, so it
  // must never fail the reset, but report any copies it may still hold.
  if (removed.length && (process.env.CONVEX_URL || process.env.CONVEX_SITE_URL)) {
    const client = getConvexClient();
    const results = await Promise.allSettled(removed.map(async newsletterId => {
      if (!client) throw new Error("CONVEX_TRACKING_SECRET is missing or invalid");
      await client.mutation(internal.newsletterListItems.removeItem, { newsletterId });
    }));
    const failed = results.flatMap((result, i) => result.status === "rejected" ? [{ id: removed[i], reason: result.reason }] : []);
    if (failed.length) {
      console.warn(`Convex cleanup skipped for ${failed.length} newsletters: ${failed[0].reason?.message ?? failed[0].reason}`);
      console.warn(`They may reappear in the library if Convex still lists them: ${failed.map(row => row.id).join(", ")}`);
    }
  }
  if (values.apply) console.log("Reset complete. Refresh the library to see the changes.");
} finally {
  await sql.end();
}
