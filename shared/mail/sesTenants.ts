import { createHash } from "node:crypto";
import {
  CreateTenantCommand,
  CreateTenantResourceAssociationCommand,
  DeleteTenantResourceAssociationCommand,
  GetEmailIdentityCommand,
  GetTenantCommand,
  ListTenantResourcesCommand,
  type SESv2Client,
} from "@aws-sdk/client-sesv2";

// A stable one-to-one mapping from the immutable account PK. No customer
// identifiers, shop names or addresses are exposed in AWS resource names.
export function sesTenantName(id: string) {
  if (!id) throw new Error("Missing Zendwise account");
  return "zw-" + createHash("sha256").update(id).digest("hex").slice(0, 32);
}

export function customerConfigurationSet() {
  return process.env.AWS_SES_CUSTOMER_CONFIGURATION_SET || "zendwise-customers";
}

export class SendingPaused extends Error {
  constructor() {
    super("Customer email is paused. Contact support for a sending review.");
  }
}

export function sesTenants(client: Pick<SESv2Client, "send">) {
  async function lookup(TenantName: string) {
    try {
      const { Tenant } = await client.send(new GetTenantCommand({ TenantName }));
      if (!Tenant?.TenantArn || !Tenant.SendingStatus) throw new Error("Invalid SES tenant response");
      return Tenant;
    } catch (error) {
      if (error instanceof Error && error.name === "NotFoundException") return null;
      throw error;
    }
  }

  async function provision(TenantName: string, domain: string) {
    const set = customerConfigurationSet();
    // With resource-scoped IAM, GetTenant for a nonexistent tenant can
    // return AccessDenied (there is no tenant ARN yet). Create is unique by
    // name. Only an explicit AlreadyExists permits looking up an existing one.
    let tenant;
    try {
      tenant = await client.send(
        new CreateTenantCommand({
          TenantName,
          SuppressionAttributes: { SuppressionScope: "TENANT", SuppressedReasons: ["BOUNCE", "COMPLAINT"] },
        }),
      );
    } catch (error) {
      if (!(error instanceof Error) || error.name !== "AlreadyExistsException") throw error;
      tenant = await lookup(TenantName);
    }
    if (!tenant?.TenantArn || !tenant.SendingStatus) throw new Error("SES tenant unavailable");
    if (tenant.SendingStatus === "DISABLED") throw new SendingPaused();
    const prefix = tenant.TenantArn.split(":tenant/")[0];
    const needed = new Set([prefix + ":configuration-set/" + set, prefix + ":identity/" + domain]);
    let NextToken: string | undefined;
    do {
      const page = await client.send(new ListTenantResourcesCommand({ TenantName, NextToken }));
      for (const resource of page.TenantResources ?? []) needed.delete(resource.ResourceArn!);
      NextToken = page.NextToken;
    } while (NextToken && needed.size);
    if (needed.has(prefix + ":identity/" + domain)) {
      const identity = await client.send(new GetEmailIdentityCommand({ EmailIdentity: domain }));
      if (
        !identity.VerifiedForSendingStatus ||
        !identity.DkimAttributes?.SigningEnabled ||
        identity.DkimAttributes.Status !== "SUCCESS"
      )
        throw new Error("SES sender identity is not ready");
    }
    for (const ResourceArn of needed) {
      try {
        await client.send(new CreateTenantResourceAssociationCommand({ TenantName, ResourceArn }));
      } catch (error) {
        if (!(error instanceof Error) || error.name !== "AlreadyExistsException") throw error;
      }
    }
    return TenantName;
  }

  // Coalesce concurrent jobs for the same account. SES enforces active status
  // and resource access at every SendEmail, including during a batch.
  const pending = new Map<string, Promise<string>>();
  return {
    async tenantPaused(id: string) {
      return (await lookup(sesTenantName(id)))?.SendingStatus === "DISABLED";
    },
    ensureTenant(id: string, domain: string) {
      const name = sesTenantName(id);
      const key = name + ":" + domain;
      let task = pending.get(key);
      if (!task) {
        task = provision(name, domain).finally(() => pending.delete(key));
        pending.set(key, task);
      }
      return task;
    },
    async releaseDomain(id: string, domain: string) {
      const TenantName = sesTenantName(id);
      const tenant = await lookup(TenantName);
      if (!tenant?.TenantArn) return;
      const ResourceArn = tenant.TenantArn.split(":tenant/")[0] + ":identity/" + domain;
      try {
        await client.send(new DeleteTenantResourceAssociationCommand({ TenantName, ResourceArn }));
      } catch (error) {
        if (!(error instanceof Error) || error.name !== "NotFoundException") throw error;
      }
    },
  };
}
