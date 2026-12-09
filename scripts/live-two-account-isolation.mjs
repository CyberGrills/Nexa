import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const required = [
  "NEXA_SUPABASE_URL",
  "NEXA_SUPABASE_ANON_KEY",
  "NEXA_TEST_A_EMAIL",
  "NEXA_TEST_A_PASSWORD",
  "NEXA_TEST_B_EMAIL",
  "NEXA_TEST_B_PASSWORD",
  "NEXA_TEST_C_EMAIL",
  "NEXA_TEST_C_PASSWORD",
];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  throw new Error(`Missing required live-test environment variables: ${missing.join(", ")}`);
}

const makeClient = () =>
  createClient(process.env.NEXA_SUPABASE_URL, process.env.NEXA_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

const accounts = {
  A: { client: makeClient(), email: process.env.NEXA_TEST_A_EMAIL, password: process.env.NEXA_TEST_A_PASSWORD },
  B: { client: makeClient(), email: process.env.NEXA_TEST_B_EMAIL, password: process.env.NEXA_TEST_B_PASSWORD },
  C: { client: makeClient(), email: process.env.NEXA_TEST_C_EMAIL, password: process.env.NEXA_TEST_C_PASSWORD },
};

async function signIn(label, account) {
  const { data, error } = await account.client.auth.signInWithPassword({
    email: account.email,
    password: account.password,
  });
  assert.ifError(error);
  assert.ok(data.session, `Account ${label} did not receive an authenticated session`);
  assert.ok(data.user?.id, `Account ${label} did not resolve a user ID`);
  console.log(`PASS: account ${label} signed in as an independent authenticated user`);
  return data.user;
}

try {
  const userA = await signIn("A", accounts.A);
  const userB = await signIn("B", accounts.B);
  const userC = await signIn("C", accounts.C);
  assert.equal(new Set([userA.id, userB.id, userC.id]).size, 3, "Live test accounts must be three distinct users");

  const { data: conversationId, error: createError } = await accounts.B.client.rpc(
    "create_direct_conversation",
    { target_user_id: userC.id },
  );
  assert.ifError(createError);
  assert.match(conversationId, /^[0-9a-f-]{36}$/i, "B-C direct-chat RPC must return a conversation UUID");

  const marker = `NEXA live isolation verification ${new Date().toISOString()}`;
  const { error: sendError } = await accounts.B.client.from("messages").insert({
    conversation_id: conversationId,
    sender_id: userB.id,
    content: marker,
    message_type: "text",
  });
  assert.ifError(sendError);

  const { data: bMessages, error: bReadError } = await accounts.B.client
    .from("messages")
    .select("id,content")
    .eq("conversation_id", conversationId)
    .eq("content", marker);
  assert.ifError(bReadError);
  assert.equal(bMessages?.length, 1, "B must be able to read the private B-C message");
  console.log("PASS: account B can create and read its private B-C conversation");

  const checks = [
    ["conversation metadata", accounts.A.client.from("conversations").select("id").eq("id", conversationId)],
    ["membership rows", accounts.A.client.from("conversation_members").select("user_id").eq("conversation_id", conversationId)],
    ["private messages", accounts.A.client.from("messages").select("id").eq("conversation_id", conversationId)],
  ];
  for (const [label, query] of checks) {
    const { data, error } = await query;
    assert.ifError(error);
    assert.equal(data?.length ?? 0, 0, `A must not read B-C ${label}`);
    console.log(`PASS: account A cannot read B-C ${label}`);
  }

  const { error: unauthorizedInsertError } = await accounts.A.client.from("messages").insert({
    conversation_id: conversationId,
    sender_id: userA.id,
    content: "This unauthorized message must be rejected",
    message_type: "text",
  });
  assert.ok(unauthorizedInsertError, "A must not insert a message into B-C's private conversation");
  console.log("PASS: account A cannot insert into B-C's private conversation");
  console.log("LIVE AUTH + PRIVATE CHAT ISOLATION: PASS");
} finally {
  await Promise.all(Object.values(accounts).map(({ client }) => client.auth.signOut()));
}
