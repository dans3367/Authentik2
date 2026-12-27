import { test } from "node:test";
import assert from "node:assert/strict";
import { createSign } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isAwsSnsUrl, verifySnsMessage } from "../server/utils/snsVerify";

const dir = mkdtempSync(join(tmpdir(), "sns-"));
execFileSync("openssl", [
  "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=sns.test",
  "-keyout", join(dir, "key.pem"), "-out", join(dir, "cert.pem"),
], { stdio: "ignore" });
const key = readFileSync(join(dir, "key.pem"), "utf8");
const cert = readFileSync(join(dir, "cert.pem"), "utf8");
const certUrl = "https://sns.us-east-1.amazonaws.com/SimpleNotificationService-test.pem";

globalThis.fetch = (async (url: string) => {
  assert.equal(url, certUrl);
  return new Response(cert);
}) as typeof fetch;

function signed(overrides: Record<string, string> = {}) {
  const msg: Record<string, string> = {
    Type: "Notification",
    MessageId: "id-1",
    TopicArn: "arn:aws:sns:us-east-1:123:ses-events",
    Message: JSON.stringify({ eventType: "Bounce" }),
    Timestamp: "2026-12-19T00:00:00.000Z",
    SignatureVersion: "2",
    SigningCertURL: certUrl,
    ...overrides,
  };
  const payload = ["Message", "MessageId", "Timestamp", "TopicArn", "Type"]
    .map((k) => `${k}\n${msg[k]}\n`)
    .join("");
  msg.Signature = createSign("RSA-SHA256").update(payload).sign(key, "base64");
  return msg;
}

test("accepts a correctly signed SNS notification", async () => {
  assert.equal(await verifySnsMessage(signed()), true);
});

test("rejects a tampered message", async () => {
  const msg = signed();
  msg.Message = JSON.stringify({ eventType: "Complaint" });
  assert.equal(await verifySnsMessage(msg), false);
});

test("rejects certs not hosted on AWS SNS", async () => {
  assert.equal(await verifySnsMessage(signed({ SigningCertURL: "https://evil.example/cert.pem" })), false);
  assert.equal(isAwsSnsUrl("https://sns.us-east-1.amazonaws.com.evil.example/x.pem", ".pem"), false);
  assert.equal(isAwsSnsUrl("http://sns.us-east-1.amazonaws.com/x.pem", ".pem"), false);
  assert.equal(isAwsSnsUrl("https://sns.eu-west-1.amazonaws.com/?Action=ConfirmSubscription"), true);
});

test("enforces SES_SNS_TOPIC_ARNS when set", async () => {
  process.env.SES_SNS_TOPIC_ARNS = "arn:aws:sns:us-east-1:123:other";
  try {
    assert.equal(await verifySnsMessage(signed()), false);
  } finally {
    delete process.env.SES_SNS_TOPIC_ARNS;
  }
});

test("the customer topic is trusted alongside explicitly configured existing topics", async () => {
  const original = process.env;
  const customer = "arn:aws:sns:us-east-1:123:zendwise-customer-events";
  process.env = {...original, SES_SNS_TOPIC_ARNS: signed().TopicArn, SES_CUSTOMER_SNS_TOPIC_ARN:customer};
  try {
    assert.equal(await verifySnsMessage(signed()), true);
    assert.equal(await verifySnsMessage(signed({TopicArn:customer})), true);
    assert.equal(await verifySnsMessage(signed({TopicArn:customer+"-other"})), false);
  } finally {
    process.env=original;
  }
});
