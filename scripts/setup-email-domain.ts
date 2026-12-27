import { aliasDomain, customerBackend, mailBackend } from "../shared/mail/backend";
import { checkProvider } from "../shared/mail/dns";

// Operator-only bootstrap. No tenant input or web route can bypass ownership.
const domain = aliasDomain();
const target = process.argv[2];
if (!target || ![domain, "zendwise.com"].includes(target)) {
  throw new Error("Pass the configured platform domain or zendwise.com as the only argument.");
}
const backend = target === domain ? customerBackend() : mailBackend();
const result = await checkProvider(target, backend);
console.log(backend.scope, target, result.providerStatus);
for (const { type, name, priority, value, status } of result.records) {
  console.log([type, name, priority, value, status].filter((value) => value !== undefined).join("\t"));
}
if (!result.ready) {
  console.log("Add the records to DNS, then rerun until verified.");
  process.exitCode = 1;
}
