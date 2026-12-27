// Read-only preflight. Never modify the shared identity's existing MAIL FROM.
import { GetEmailIdentityCommand, GetConfigurationSetEventDestinationsCommand } from "@aws-sdk/client-sesv2";
import { aliasDomain, customerBackend, mailBackend } from "../shared/mail/backend";
import { sesClient } from "../shared/mail/ses";
import { customerConfigurationSet } from "../shared/mail/sesTenants";

const backend = customerBackend();
if (backend.name !== "ses") throw new Error("Customer mail is not configured for SES.");
const domain = aliasDomain();
const set = customerConfigurationSet();
const client = sesClient(backend.scope.split(":")[1]);
try {
  const { VerifiedForSendingStatus, DkimAttributes } = await client.send(
    new GetEmailIdentityCommand({ EmailIdentity: domain }),
  );
  if (!VerifiedForSendingStatus || !DkimAttributes?.SigningEnabled || DkimAttributes.Status !== "SUCCESS") {
    throw new Error("Verify the customer alias domain and enable DKIM before sending.");
  }
  const { EventDestinations } = await client.send(
    new GetConfigurationSetEventDestinationsCommand({ ConfigurationSetName: set }),
  );
  const topic = process.env.SES_CUSTOMER_SNS_TOPIC_ARN;
  if (
    !topic ||
    !EventDestinations?.some(
      (dest) =>
        dest.Enabled &&
        dest.SnsDestination?.TopicArn === topic &&
        ["DELIVERY", "COMPLAINT", "BOUNCE", "SEND", "REJECT"].every((event) =>
          dest.MatchingEventTypes?.some((type) => type === event),
        ),
    )
  ) {
    throw new Error("Check the customer configuration set, event types and SES_CUSTOMER_SNS_TOPIC_ARN.");
  }
  console.log("Product transport", mailBackend().name);
  console.log("Verified customer identity and event destination", backend.scope, domain, set);
  console.log("Check the HTTPS subscription separately in SNS.");
} finally {
  client.destroy();
}
