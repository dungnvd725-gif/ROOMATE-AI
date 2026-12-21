// Integration test in a new, isolated private object. Never read or write the member database.
import { run } from "./api/pilot.js";
import { del } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const file = "checks/" + randomUUID() + ".json";
const a = {},
  b = {};
async function call(client, action, params = {}, expected = 200) {
  let status = 200,
    result;
  const res = {
    status(s) {
      status = s;
      return this;
    },
    setHeader(k, v) {
      if (k === "Set-Cookie") client.cookie = v.split(";")[0];
    },
    json(d) {
      result = d;
    },
  };
  await run(
    {
      method: "POST",
      headers: { "content-type": "application/json", ...client },
      body: { action, ...params },
    },
    res,
    file,
  );
  assert.equal(status, expected, action + " status " + status);
  return result;
}
const pass = randomUUID();
const data = {
  name: "Test",
  consent: true,
  age: 24,
  gender: 1,
  area: 0,
  budget: 4,
  noise: 0,
  smoke: 0,
  sleep: 1,
  guest: 0,
  clean: 1,
  bio: "",
  pass,
};
try {
  await call(a, "join", { ...data, login: "test01" });
  const first = (await call(b, "join", { ...data, login: "test02" })).people[0];
  assert(!first.key && !first.login && !first.session);
  await call(b, "invite", { to: first.id });
  const second = (await call(a, "read")).people[0];
  assert(second.received);
  await call(a, "message", { to: second.id, text: "Hello" }, 400);
  await call(a, "invite", { to: second.id });
  await call(b, "message", { to: first.id, text: "Hello" });
  await call(a, "logout");
  await call(a, "login", { login: "test01", pass });
  assert.equal((await call(a, "read")).people[0].messages[0].text, "Hello");
  await call(b, "block", { to: first.id });
  assert.equal((await call(a, "read")).people.length, 0);
  await call(a, "delete", { pass });
  await call(b, "delete", { pass });
  console.log("PILOT_STORAGE_OK");
} finally {
  await del(file);
}
