import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import {
  randomBytes,
  createHash,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { fields } from "../public/model.js";
const path = "pilot-v1.json",
  access = "private",
  id = () => randomBytes(24).toString("hex");
const hash = (x) => createHash("sha256").update(x).digest("hex");
function check(ok, message = "Thông tin chưa hợp lệ.", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
function str(v, max, min = 1) {
  check(typeof v === "string" && v.trim().length >= min && v.length <= max);
  return v.trim();
}
function profile(b) {
  const p = {
    name: str(b.name, 35, 2),
    bio: str(b.bio, 250, 0),
    age: b.age,
    gender: b.gender,
    photo: b.photo || "",
  };
  check(
    Number.isInteger(p.age) &&
      p.age >= 18 &&
      p.age <= 99 &&
      [0, 1, 2].includes(p.gender),
  );
  check(
    typeof p.photo === "string" &&
      p.photo.length < 20000 &&
      (!p.photo ||
        /^data:image\/webp;base64,UklGR[A-Za-z0-9+/=]+$/.test(p.photo)),
  );
  for (const [k, [, opts]] of Object.entries(fields)) {
    check(Number.isInteger(b[k]) && opts[b[k]]);
    p[k] = b[k];
  }
  return p;
}
const limits = new Map();
export default async function handler(req, res) {
  return run(req, res, path);
}
export async function run(req, res, path) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (req.method === "GET") return res.json({ online: true });
    check(
      req.method === "POST" &&
        req.headers["content-type"] === "application/json" &&
        (!req.headers.origin ||
          new URL(req.headers.origin).host === req.headers.host),
      "Yêu cầu không hợp lệ.",
      403,
    );
    const b = req.body,
      action = b.action,
      now = Date.now();
    check(JSON.stringify(b).length < 23000);
    if (["login", "join"].includes(action)) {
      const ip = req.headers["x-real-ip"] || "local";
      if (limits.size > 5000) limits.clear();
      let rate = limits.get(ip);
      if (!rate || rate.end < now)
        limits.set(ip, (rate = { n: 0, end: now + 60000 }));
      check(++rate.n <= 15, "Vui lòng thử lại sau một phút.", 429);
    }
    if (action === "read" && !req.headers.cookie?.includes("rm="))
      return res.json({});
    const token = hash(
      req.headers.cookie?.match(/(?:^|; )rm=([a-f0-9]{48})(?:;|$)/)?.[1] || "",
    );
    for (let attempt = 0; attempt < 4; attempt++) {
      if (path.startsWith("checks/"))
        console.log("Check step", action, attempt);
      let old, users;
      try {
        old = await get(path, {
          access,
          useCache: false,
          headers: { "Accept-Encoding": "identity" },
        });
        users = old ? await new Response(old.stream).json() : [];
      } catch (err) {
        if (attempt === 3) throw err;
        continue;
      }
      let me = users.find((u) => u.session === token && u.expire > now),
        cookie;
      if (action === "login" || action === "join") {
        const login = str(b.login, 30, 4).toLowerCase();
        check(
          /^[a-z0-9._-]+$/.test(login),
          "Tên đăng nhập chỉ dùng chữ không dấu, số, dấu chấm, gạch ngang hoặc gạch dưới.",
        );
        check(
          typeof b.pass === "string" &&
            b.pass.length >= 10 &&
            b.pass.length <= 120,
          "Mật khẩu cần từ 10 đến 120 ký tự.",
        );
        me = users.find((u) => u.login === login);
        const salt = me?.salt || id(),
          key = scryptSync(b.pass, salt, 64);
        if (action === "join") {
          check(!me, "Tên đăng nhập đã được dùng.");
          check(users.length < 100, "Đợt thử nghiệm đã đủ 100 thành viên.");
          check(b.consent === true);
          me = {
            login,
            salt,
            key: key.toString("hex"),
            id: id(),
            sent: [],
            blocked: [],
            messages: [],
            p: profile(b),
          };
          users.push(me);
        } else
          check(
            me && timingSafeEqual(key, Buffer.from(me.key, "hex")),
            "Sai tài khoản hoặc mật khẩu.",
          );
        cookie = id();
        me.session = hash(cookie);
        me.expire = now + 604800000;
      } else {
        check(me, "Vui lòng đăng nhập lại.", 401);
        if (action === "update") me.p = profile(b);
        else if (action === "logout" || action === "delete") {
          cookie = "";
          me.session = null;
          if (action === "delete") {
            check(
              timingSafeEqual(
                scryptSync(strPass(b.pass), me.salt, 64),
                Buffer.from(me.key, "hex"),
              ),
              "Sai mật khẩu.",
            );
            users.splice(users.indexOf(me), 1);
            for (const u of users) {
              u.sent = u.sent.filter((i) => i !== me.id);
              u.blocked = u.blocked.filter((i) => i !== me.id);
              u.messages = u.messages.filter((m) => m.to !== me.id);
            }
          }
          me = null;
        } else if (action !== "read") {
          const u = users.find((x) => x.id === b.to);
          check(
            u &&
              u !== me &&
              !me.blocked.includes(u.id) &&
              !u.blocked.includes(me.id),
            "Không còn hồ sơ này.",
          );
          if (action === "block") me.blocked.push(u.id);
          else if (action === "invite") {
            if (!me.sent.includes(u.id)) me.sent.push(u.id);
          } else if (action === "withdraw")
            me.sent = me.sent.filter((x) => x !== u.id);
          else if (action === "decline")
            u.sent = u.sent.filter((x) => x !== me.id);
          else if (action === "message") {
            check(
              me.sent.includes(u.id) && u.sent.includes(me.id),
              "Hai bạn chưa kết nối.",
            );
            me.messages.push({ to: u.id, text: str(b.text, 350), at: now });
            me.messages = me.messages.slice(-40);
          } else check(false);
        }
      }
      if (action !== "read") {
        const payload = JSON.stringify(users);
        const options = {
          access,
          contentType: "application/json",
          addRandomSuffix: false,
          ...(old ? { allowOverwrite: true, ifMatch: old.blob.etag } : {}),
        };
        if (old && !old.blob.etag) throw Error("Missing ETag");
        try {
          try {
            await put(path, payload, options);
          } catch (err) {
            if (!(err instanceof TypeError)) throw err;
            const latest = await get(path, {
              access,
              useCache: false,
              headers: { "Accept-Encoding": "identity" },
            });
            if (
              !latest ||
              (await new Response(latest.stream).text()) !== payload
            )
              await put(path, payload, options);
          }
        } catch (e) {
          if (
            attempt < 3 &&
            (e instanceof BlobPreconditionFailedError || !old)
          ) {
            await new Promise((resolve) =>
              setTimeout(resolve, 250 * (attempt + 1)),
            );
            continue;
          }
          throw e;
        }
      }
      if (cookie !== undefined)
        res.setHeader(
          "Set-Cookie",
          "rm=" +
            cookie +
            "; HttpOnly; Path=/; SameSite=Lax; Max-Age=" +
            (cookie ? 604800 : 0) +
            (process.env.VERCEL ? "; Secure" : ""),
        );
      if (!me) return res.json({});
      const people = users
        .filter(
          (u) =>
            u !== me &&
            !u.blocked.includes(me.id) &&
            !me.blocked.includes(u.id),
        )
        .map((u) => {
          const sent = me.sent.includes(u.id),
            received = u.sent.includes(me.id);
          const messages =
            sent && received
              ? [
                  ...me.messages.filter((m) => m.to === u.id),
                  ...u.messages.filter((m) => m.to === me.id),
                ].sort((a, b) => a.at - b.at)
              : [];
          return { ...u.p, id: u.id, sent, received, messages };
        });
      return res.json({ me: me.p, people });
    }
  } catch (e) {
    if (path.startsWith("checks/") && !e.status)
      console.log(
        "Check step failure",
        e.cause?.code,
        e.stack?.split("\n").slice(1, 4).join(" ").slice(0, 190),
      );
    if (!e.status)
      console.error(
        "Pilot storage",
        e.constructor.name,
        e instanceof BlobPreconditionFailedError ? "stale" : "unavailable",
      );
    return res
      .status(e.status || 503)
      .json({
        error: e.status
          ? e.message
          : "Chưa thể lưu hoặc tải dữ liệu. Vui lòng thử lại.",
      });
  }
}
function strPass(s) {
  check(typeof s === "string" && s.length <= 120);
  return s;
}
