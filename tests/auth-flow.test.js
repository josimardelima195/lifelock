import test from "node:test";
import assert from "node:assert/strict";
import { passwordAuth } from "../src/auth-flow.js";

test("signup immediately opens a session when Supabase returns one", async () => {
  let args;
  const session = { access_token: "test" };
  const client = { auth: { signUp: async value => { args = value; return { data: { session, user: { id: "u1" } }, error: null }; } } };
  const result = await passwordAuth(client, { signup: true, email: "new@example.test", password: "password123", name: "New User" });
  assert.equal(result.session, session);
  assert.equal(args.options.data.full_name, "New User");
});

test("signup with confirmation enabled shows confirmation instead of trying a second login", async () => {
  let loginCalled = false;
  const client = { auth: {
    signUp: async () => ({ data: { session: null, user: { id: "u2" } }, error: null }),
    signInWithPassword: async () => { loginCalled = true; return { data: {}, error: null }; }
  } };
  const result = await passwordAuth(client, { signup: true, email: "new@example.test", password: "password123" });
  assert.equal(result.needsEmailConfirmation, true);
  assert.equal(loginCalled, false);
});

test("login returns the persistent Supabase session", async () => {
  const session = { access_token: "test" };
  const client = { auth: { signInWithPassword: async () => ({ data: { session, user: { id: "u3" } }, error: null }) } };
  assert.equal((await passwordAuth(client, { signup: false, email: "person@example.test", password: "password123" })).session, session);
});

test("login without a session reports failure", async () => {
  const client = { auth: { signInWithPassword: async () => ({ data: { session: null, user: null }, error: null }) } };
  await assert.rejects(passwordAuth(client, { signup: false, email: "person@example.test", password: "password123" }), /iniciar a sessão/);
});
