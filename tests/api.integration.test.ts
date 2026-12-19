import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";

const enabled = process.env.RUN_API_INTEGRATION === "true";

test("API integration: health, registration, login and role boundaries", { skip: !enabled }, async () => {
  const port = 4317 + Math.floor(Math.random() * 200);
  const base = `http://127.0.0.1:${port}`;
  const secret = "hooklab-ci-integration-secret-at-least-32-characters";
  const child = spawn(process.execPath, ["--import", "tsx", "src/server.ts"], {
    env: {
      ...process.env,
      PORT: String(port),
      JWT_SECRET: secret,
      CORS_ORIGIN: "http://localhost"
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let output = "";
  child.stdout.on("data", chunk => { output += String(chunk); });
  child.stderr.on("data", chunk => { output += String(chunk); });

  const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
  const request = async (path: string, init?: RequestInit) => fetch(base + path, init);
  try {
    let ready = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      if (child.exitCode !== null) throw new Error(`API process exited early: ${output}`);
      try {
        const response = await request("/api/health/ready");
        if (response.status === 200) { ready = true; break; }
      } catch { /* server is still starting */ }
      await wait(250);
    }
    assert.equal(ready, true, `API did not become ready: ${output}`);

    const suffix = randomUUID();
    const email = `client-${suffix}@example.test`;
    const password = "HookLab-Integration-Password-2026";
    const registerBody = {
      name: "Integration Client",
      email,
      organizationName: "Integration Workspace",
      password,
      accountType: "CLIENT"
    };
    const register = await request("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(registerBody)
    });
    assert.equal(register.status, 201);
    const registered = await register.json() as {
      token: string;
      user: { email: string };
      organization: { id: string };
    };
    assert.equal(registered.user.email, email);
    assert.ok(registered.token);

    const me = await request("/api/auth/me", {
      headers: { authorization: `Bearer ${registered.token}` }
    });
    assert.equal(me.status, 200);
    const identity = await me.json() as { role: string; organizationId: string };
    assert.equal(identity.role, "CLIENT");
    assert.equal(identity.organizationId, registered.organization.id);

    const duplicate = await request("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(registerBody)
    });
    assert.equal(duplicate.status, 409);

    const login = await request("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: email.toUpperCase(), password })
    });
    assert.equal(login.status, 200);

    const badLogin = await request("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password: "incorrect-password" })
    });
    assert.equal(badLogin.status, 401);

    const selfPromote = await request("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...registerBody, email: `admin-${suffix}@example.test`, accountType: "ADMIN" })
    });
    assert.equal(selfPromote.status, 400);

    const clientFinance = await request("/api/finance", {
      headers: { authorization: `Bearer ${registered.token}` }
    });
    assert.equal(clientFinance.status, 403);

    const unauthenticatedFinance = await request("/api/finance");
    assert.equal(unauthenticatedFinance.status, 401);

    const creatorEmail = `creator-${suffix}@example.test`;
    const creatorRegister = await request("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...registerBody, email: creatorEmail, accountType: "CREATOR" })
    });
    assert.equal(creatorRegister.status, 201);
    const creator = await creatorRegister.json() as { token: string };

    const creatorMine = await request("/api/finance/mine", {
      headers: { authorization: `Bearer ${creator.token}` }
    });
    assert.equal(creatorMine.status, 200);

    const creatorAdminFinance = await request("/api/finance", {
      headers: { authorization: `Bearer ${creator.token}` }
    });
    assert.equal(creatorAdminFinance.status, 403);
  } finally {
    child.kill("SIGTERM");
    await Promise.race([once(child, "exit"), wait(3000)]);
    if (child.exitCode === null) child.kill("SIGKILL");
  }
});
