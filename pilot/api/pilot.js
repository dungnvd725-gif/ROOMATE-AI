import {snapshot,interval,readArchive} from "../lib/archive.js";
import {record,flag,overview,moderate} from "../lib/admin.js";
import {invite,track,prune,report,stats,allowed,grant} from "../lib/stats.js";
import { publicKey, verifyChallenge } from "../lib/turnstile.js";
import { OAuth2Client } from "google-auth-library";
const googleClient = new OAuth2Client();
const audience = process.env.GOOGLE_CLIENT_ID?.trim();
const configured =
  !!audience &&
  /^[0-9]+-[a-z0-9_-]+\.apps\.googleusercontent\.com$/i.test(audience);
const nonceCookie = (value) =>
  "rmgoogle=" +
  value +
  "; HttpOnly; Path=/api/pilot; SameSite=Strict; Max-Age=" +
  (value ? 1800 : 0) +
  (process.env.VERCEL ? "; Secure" : "");
async function googleIdentity(req) {
  check(configured, "Đăng nhập Google chưa được cấu hình.");
  const nonce = req.headers.cookie?.match(
    /(?:^|; )rmgoogle=([a-f0-9]{48})(?:;|$)/,
  )?.[1];
  check(nonce, "Vui lòng đóng và mở lại cửa sổ đăng nhập.");
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: str(req.body.credential, 6000),
      audience,
    });
    const claims = ticket.getPayload();
    if (
      !claims?.sub ||
      claims.email_verified !== true ||
      !claims.email ||
      claims.nonce !== nonce
    )
      throw Error();
    return {
      sub: claims.sub,
      email: claims.email.toLowerCase(),
      name: claims.name?.slice(0, 35) || "",
    };
  } catch {
    check(false, "Không xác nhận được tài khoản Google. Hãy đăng nhập lại.");
  }
}
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { SCHOOL_CAMPUSES, HOMETOWNS } from "../public/profile-catalog.js";
function extra(x, max) {
  const valid = (v, n = 5) => Number.isInteger(v) && v >= 1 && v <= n;
  check(
    x && Number.isInteger(x.min) && x.min >= 0 && x.min <= max,
    "Kiểm tra lại khoảng ngân sách.",
  );
  check([0, 1, 2, 3].includes(x.preferred));
  check(
    x.move === "" ||
      (typeof x.move === "string" &&
        /^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(x.move) &&
        Number.isFinite(Date.parse(x.move))),
  );
  check(x.school === "" || SCHOOL_CAMPUSES.some((t) => t.value === x.school));
  check(x.hometown === "" || HOMETOWNS.includes(x.hometown));
  const out = {
    min: x.min,
    move: x.move,
    preferred: x.preferred,
    school: x.school,
    hometown: x.hometown,
    noPets: !!x.noPets,
    noSmoking: !!x.noSmoking,
    hidden: !!x.hidden,
    answers: {},
    habits: {},
    tolerances: {},
    weights: {},
  };
  for (const k of Object.keys(habits)) {
    const t = x.tolerances?.[k];
    check(
      valid(x.habits?.[k]) &&
        valid(x.weights?.[k]) &&
        Array.isArray(t) &&
        t.length === 2 &&
        t.every((v) => valid(v)) &&
        t[0] <= t[1],
      "Kiểm tra mức chấp nhận.",
    );
    out.habits[k] = x.habits[k];
    out.tolerances[k] = t;
    out.weights[k] = x.weights[k];
  }
  for (const q of prompts) {
    const v = x.answers?.[q.id];
    if (v !== undefined) {
      check(valid(v, q.options.length));
      out.answers[q.id] = v;
    }
  }
  return out;
}
function verifyPassword(me, pass) {
  check(
    timingSafeEqual(
      scryptSync(strPass(pass), me.salt, 64),
      Buffer.from(me.key, "hex"),
    ),
    "Mật khẩu chưa đúng.",
  );
}
function rotate(me) {
  const value = randomBytes(16).toString("hex");
  me.recovery = hash(value);
  return value;
}
import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import {
  randomBytes,
  createHash,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { fields, habits, prompts, fullScore } from "../public/model.js";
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
  if (b.extra) p.extra = extra(b.extra, b.budget);
  return p;
}
const revision="2026-12-22";
function searchCriteria(input){
  const filters={}
  for(const key of ["area","budget","sleep","smoke","gender","noise","clean","guest","eligible","photo","age","pets","school","home","score"]){
    const value=input?.[key]
    if(value==null||value==="") continue
    if(["eligible","photo"].includes(key))check(value==="on")
    else if(key==="age")check(typeof value==="string" && /^\d{2}$/.test(value) && +value>=18)
    else {
      const values=({gender:[0,1,2],school:SCHOOL_CAMPUSES,home:HOMETOWNS,pets:[0,1],score:[0,1,2]})[key]||fields[key][1]
      check(typeof value==="string" && /^\d{1,2}$/.test(value) && +value<values.length)
    }
    filters[key]=value
  }
  check(Object.keys(filters).length>0,"Chọn ít nhất một tiêu chí trước khi lưu.")
  return filters
}
const limits = new Map();
export default async function handler(req, res) {
  return run(req, res, path);
}
export async function run(req, res, path) {
  const archivePath=path+".reports.json";
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (req.method === "GET") {
      if (configured && req.url?.includes("google=1")) {
        const nonce = id();
        res.setHeader("Set-Cookie", nonceCookie(nonce));
        return res.json({ clientId: audience, nonce });
      }
      return res.json({ online: true, google: configured, turnstile: publicKey() });
    }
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
    check(JSON.stringify(b).length < 30000);
    if (
      [
        "login",
        "google",
        "linkGoogle",
        "join",
        "recover",
        "signal","flag","moderate",
        "keyStart",
        "keyLogin",
      ].includes(action)
    ) {
      const ip = (action==="signal"?"signal:":"")+(req.headers["x-real-ip"] || "local");
      if (limits.size > 5000) limits.clear();
      let rate = limits.get(ip);
      if (!rate || rate.end < now)
        limits.set(ip, (rate = { n: 0, end: now + 60000 }));
      check(++rate.n <= (action==="signal"?60:15), "Vui lòng thử lại sau một phút.", 429);
    }
    if (action === "read" && !req.headers.cookie?.includes("rm="))
      return res.json({});

    const identity =
      action === "google" ||
      action === "linkGoogle" ||
      (action === "join" && b.credential)
        ? await googleIdentity(req)
        : null;
    // Google registration already proves ownership via a verified ID token
    // bound to this browser nonce. Password signup and recovery need Turnstile.
    if (!path.startsWith("checks/") && !(action==="join" && identity?.sub))
      await verifyChallenge(action, b.turnstileToken);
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
        cookie,
        recovery,
        optionsJSON;
      const rpID = process.env.VERCEL
        ? "roommatematch-hanoi.vercel.app"
        : "localhost";
      const expectedOrigin = process.env.VERCEL
        ? "https://" + rpID
        : "http://localhost:8041";
      if (action === "google") {
        me = users.find((u) => u.googleSub === identity.sub);
        if (!me) {
          check(
            !users.some((u) => u.login === identity.email),
            "Email này đã có tài khoản. Hãy đăng nhập bằng mật khẩu rồi liên kết Google trong Hồ sơ.",
          );
          return res.json({
            signup: { name: identity.name, email: identity.email },
          });
        }
        cookie = id();
        me.session = hash(cookie);
        me.expire = now + 604800000;
      } else if (
        ["enrollStart", "enroll", "keyStart", "keyLogin"].includes(action)
      ) {
        const enroll = action.startsWith("enroll");
        if (!enroll)
          me = users.find(
            (u) => u.login === str(b.login, 120, 4).toLowerCase(),
          );
        check(
          me && (enroll || me.device),
          "Chưa có khóa truy cập. Hãy đăng nhập với mật khẩu và thêm khóa trong Hồ sơ.",
        );
        if (enroll) verifyPassword(me, b.pass);
        if (action.endsWith("Start")) {
          optionsJSON = enroll
            ? await generateRegistrationOptions({
                rpID,
                rpName: "RoommateMatch",
                userID: Buffer.from(me.id),
                userName: me.login,
                authenticatorSelection: {
                  userVerification: "required",
                  residentKey: "preferred",
                },
              })
            : await generateAuthenticationOptions({
                rpID,
                userVerification: "required",
                allowCredentials: [{ id: me.device.id }],
              });
          me.challenge = {
            value: optionsJSON.challenge,
            enroll,
            until: now + 120000,
          };
        } else {
          const c = me.challenge;
          check(
            c && c.until > now && c.enroll === enroll,
            "Yêu cầu đã hết hạn. Hãy thử lại.",
          );
          const opts = {
            response: b.response,
            expectedOrigin,
            expectedRPID: rpID,
            expectedChallenge: c.value,
            requireUserVerification: true,
          };
          try {
            if (enroll) {
              const r = await verifyRegistrationResponse(opts);
              check(r.verified);
              const { id, publicKey, counter } = r.registrationInfo.credential;
              me.device = {
                id,
                publicKey: Buffer.from(publicKey).toString("base64"),
                counter,
              };
            } else {
              check(b.response.id === me.device.id);
              const r = await verifyAuthenticationResponse({
                ...opts,
                credential: {
                  ...me.device,
                  publicKey: Buffer.from(me.device.publicKey, "base64"),
                },
              });
              check(r.verified);
              me.device.counter = r.authenticationInfo.newCounter;
              cookie = id();
              me.session = hash(cookie);
              me.expire = now + 604800000;
            }
          } catch {
            check(false, "Không xác nhận được khóa truy cập. Hãy thử lại.");
          }
          delete me.challenge;
        }
      } else if (["login", "join", "recover"].includes(action)) {
        const login = str(b.login, 120, 4).toLowerCase();
        check(
          /^[a-z0-9._-]{4,30}$/.test(login) ||
            /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(login),
          "Nhập email hợp lệ hoặc tên không dấu 4–30 ký tự.",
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
          if (identity)
            check(
              identity.email === login &&
                !users.some((u) => u.googleSub === identity.sub),
              "Tài khoản Google đã được dùng hoặc email không khớp.",
            );
          check(users.length < 100, "Đợt thử nghiệm đã đủ 100 thành viên.");
          check(b.consent === true && b.terms===true && b.matchConsent===true && b.revision===revision,"Hãy tải lại trang và xem lại các lựa chọn đồng ý.");

          me = {
            joinedAt:now,
            permissions:{revision,acceptedAt:now,account:true,matching:true},
            login,
            salt,
            key: key.toString("hex"),
            id: id(),
            sent: [],
            blocked: [],
            messages: [],
            p: profile(b),
          };
          if (identity) me.googleSub = identity.sub;
          users.push(me);
          recovery = rotate(me);
        } else if (action === "recover") {
          check(
            me?.recovery && hash(str(b.code, 64)) === me.recovery,
            "Tên đăng nhập hoặc mã khôi phục không đúng.",
          );
          me.salt = id();
          me.key = scryptSync(b.pass, me.salt, 64).toString("hex");
          delete me.device;
          delete me.googleSub;
          delete me.challenge;
          recovery = rotate(me);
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
        check(!me.locked,"Tài khoản đã bị khóa.",403);
        if(action==="overview"||action==="moderate"||action==="archives"){
          check(allowed(me),"Đăng nhập bằng Google quản trị.",403);
          if(action==="archives")return res.json({items:(await readArchive(archivePath)).items});
          if(action==="overview"){
            const result=overview(users,me,b,now,check);
            try{result.archivedAt=await snapshot(users,now,archivePath)}
            catch{result.archiveFailed=true}
            return res.json(result);
          }
          moderate(users,me,b,now,check);
        } else if(action==="signal"){
          check(["assistant","search","profile","inbox","district","map","bill","living","route","compare","fitVote","fitSort"].includes(b.kind));
        } else if (action === "stats") {
          check(allowed(me), "Cần đăng nhập bằng Google quản trị.", 403);
          return res.json({stats:b.period ? report(users,b.period,now) : stats(users)});
        }
        else if (action === "linkGoogle" || action === "unlinkGoogle") {
          verifyPassword(me, b.pass);
          if (identity) {
            check(
              !me.googleSub &&
                !users.some(
                  (u) =>
                    u.googleSub === identity.sub ||
                    (u !== me && u.login === identity.email),
                ),
              "Google đã liên kết với tài khoản khác.",
            );
            me.googleSub = identity.sub;
          } else { delete me.googleSub; delete me.adminSession; }
        } else if (action === "rotate" || action === "removeKey") {
          verifyPassword(me, b.pass);
          if (action === "rotate") recovery = rotate(me);
          else {
            delete me.device;
            delete me.challenge;
          }
        } else if(action==="privacy"){
          check(typeof b.paused==="boolean" && b.revision===revision)
          me.paused=b.paused
          me.permissions={...me.permissions,matching:!b.paused,matchingAt:now,matchingRevision:revision}
        } else if(action==="saveSearch"){
          const item=searchCriteria(b.criteria)
          me.searches??=[]
          check(!me.searches.some(x=>JSON.stringify(x.criteria)===JSON.stringify(item)),"Bộ lọc này đã được lưu.")
          check(me.searches.length<5,"Bạn đã lưu 5 bộ lọc. Hãy xóa bớt một bộ trước khi lưu.")
          me.searches.push({id:id(),criteria:item})
        } else if(action==="removeSearch"){
          me.searches=(me.searches||[]).filter(x=>x.id!==b.searchId)
        } else if (action === "update") {
          check(b.profileVersion===(me.profileVersion||0),"Hồ sơ đã thay đổi. Hãy sao chép phần cần giữ rồi tải lại để tránh ghi đè.",409);
          me.p=profile(b);me.profileEditedAt=now;
          me.profileVersion=(me.profileVersion||0)+1;
        }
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
              if(u.flags)u.flags=u.flags.filter(f=>f.by!==me.id);
              if(u.audit)u.audit=u.audit.filter(a=>a.actor!==me.id);
              if (u.activity) delete u.activity[me.id];
              if (u.notes) delete u.notes[me.id];
              u.saved = u.saved?.filter((i) => i !== me.id);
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
              u !== me && !u.locked && !u.paused && !me.paused &&
              !me.blocked.includes(u.id) &&
              !u.blocked.includes(me.id),
            "Không còn hồ sơ này.",
          );
          const owner = me.id < u.id ? me : u,
            peer = owner === me ? u : me;
          if(action==="flag") flag(me,u,b,now,check);
          else if (action === "agreement" || action === "agree" || action === "house") {
            check(
              me.sent.includes(u.id) && u.sent.includes(me.id),
              "Hai bạn chưa kết nối.",
            );
            owner.notes ??= {};
            const current = owner.notes[peer.id];
            check(current || Object.keys(owner.notes).length < 10,"Đã đủ 10 không gian chung.");
            if(action==="house"){
              const space=current || {version:0,text:"",approved:[]};
              check(b.rev===(space.rev||0),"Không gian chung đã thay đổi. Hãy tải lại.",409);
              const tasks=space.tasks||[];
              const today=new Date(now+25200000).toISOString().slice(0,10);
              const validDay=d=>typeof d==="string"&&/^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d);
              const ledger=space.ledger??=[];
              if(b.op==="moveIn"){
                check(typeof b.value==="boolean");
                space.residents=(space.residents||[]).filter(id=>id!==me.id);
                if(b.value)space.residents.push(me.id);
              }else if(b.op==="expense"){
                check(ledger.length<80,"Sổ thử nghiệm đã đủ 80 khoản.");
                check(validDay(b.day)&&b.day<=today,"Ngày chi không hợp lệ.");
                check(Number.isSafeInteger(b.amount)&&b.amount>0&&b.amount<=100000000,"Nhập từ 1 đến 100 triệu đồng.");
                check(["split","repay"].includes(b.kind));
                ledger.push({by:me.id,day:b.day,title:str(b.title,64),amount:b.amount,kind:b.kind,confirmed:false});
              }else if(["confirmCost","cancelCost"].includes(b.op)){
                const entry=ledger[b.index];
                check(Number.isInteger(b.index)&&entry&&!entry.confirmed,"Khoản này không còn chờ xác nhận.");
                if(b.op==="confirmCost"){
                  check(entry.by!==me.id);
                  entry.confirmed=true;
                }else ledger.splice(b.index,1);
              }else if(b.op==="add"){
                check(!b.due||validDay(b.due));
                check(tasks.length<24,"Hãy xóa bớt việc cũ (tối đa 24 việc).");
                check(["self","other","both"].includes(b.who));
                tasks.push({due:b.due||null,title:str(b.title,80),who:b.who==="both"?null:b.who==="self"?me.id:u.id,done:false});
              }else{
                check(Number.isInteger(b.index)&&!!tasks[b.index]);
                if(b.op==="remove") tasks.splice(b.index,1);
                else {check(b.op==="toggle");tasks[b.index].done=!tasks[b.index].done;}
              }
              owner.notes[peer.id]={...space,tasks,rev:b.rev+1};
            }else{
              check(b.version===(current?.version||0),"Thỏa thuận đã đổi. Hãy tải lại để xem bản mới.",409);
              if(action==="agreement"){
                owner.notes[peer.id]={...current,text:str(b.text,1800),version:b.version+1,approved:[me.id],at:now};
              }else{
                check(current?.version && !current.approved.includes(me.id));
                current.approved.push(me.id);
              }
            }
          } else if (action === "save") {
            me.saved ??= [];
            me.saved = me.saved.includes(u.id)
              ? me.saved.filter((x) => x !== u.id)
              : [...me.saved, u.id];
          } else if (action === "block") {
            me.blocked.push(u.id);
            if (owner.notes) delete owner.notes[peer.id];
          } else if (action === "invite") {
            check(
              !me.p.extra?.hidden && !u.p.extra?.hidden,
              "Hồ sơ đang tạm ẩn.",
            );
            check(
              fullScore(me.p, u.p).canInvite,
              "Hai hồ sơ chưa đáp ứng điều kiện ghép đôi.",
            );
            invite(me,u,now);
          } else if (action === "withdraw") {
            if(me.sent.includes(u.id)) track(me,u,u.sent.includes(me.id)?"ended":"withdrawals",now);
            me.sent = me.sent.filter((x) => x !== u.id);
            u.sent = u.sent.filter((x) => x !== me.id);
            if (owner.notes) delete owner.notes[peer.id];
          } else if (action === "decline") {
            check(!me.sent.includes(u.id));
            if(u.sent.includes(me.id)) track(u,me,"declines",now);
            u.sent = u.sent.filter((x) => x !== me.id);
          } else if (action === "message") {
            check(
              me.sent.includes(u.id) && u.sent.includes(me.id),
              "Hai bạn chưa kết nối.",
            );
            track(me,u,"messages",now);
            me.messages.push({ to: u.id, text: str(b.text, 350), at: now });
            me.messages = me.messages.slice(-40);
          } else check(false);
        }
      }
      check(!me?.locked,"Tài khoản đã bị khóa.",403);
      if (cookie && me) grant(me,identity);
      if (action !== "read") {
        if(me && (cookie||!["keyStart","enrollStart"].includes(action)))record(me,action,b,now);
        prune(users,now);
        const due=!path.startsWith("checks/") && users.length && now-(users[0].archiveAttempt||0)>=interval;
        if(due)users[0].archiveAttempt=now;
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
        if(due){
          try{await snapshot(users,now,archivePath)}
          catch{console.warn("REPORT_ARCHIVE_DELAYED")}
        }
      }
      if(["moderate","signal","flag"].includes(action))return res.json({ok:true});
      if (optionsJSON) return res.json({ optionsJSON });
      if (identity && cookie === undefined)
        res.setHeader("Set-Cookie", nonceCookie(""));
      if (cookie !== undefined) {
        const sessionCookie =
          "rm=" +
          cookie +
          "; HttpOnly; Path=/; SameSite=Lax; Max-Age=" +
          (cookie ? 604800 : 0) +
          (process.env.VERCEL ? "; Secure" : "");
        res.setHeader(
          "Set-Cookie",
          identity ? [sessionCookie, nonceCookie("")] : sessionCookie,
        );
      }
      if (!me) return res.json({});
      const people = users
        .filter(
          (u) =>
            u !== me && !u.locked && !u.paused && !me.paused &&
            (!u.p.extra?.hidden ||
              (u.sent.includes(me.id) && me.sent.includes(u.id))) &&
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
          const n =
            sent && received
              ? me.id < u.id
                ? me.notes?.[u.id]
                : u.notes?.[me.id]
              : null;
          const note = n
            ? {
                version: n.version, rev:n.rev||0, tasks:n.tasks||[], ledger:n.ledger||[], at:n.at,
                text: n.text, moved:!!n.residents?.includes(me.id),livingTogether:n.residents?.length===2,
                mine: n.approved.includes(me.id),
                both: n.approved.length === 2,
              }
            : null;
          return {
            ...u.p, postedAt:u.joinedAt||null,editedAt:u.profileEditedAt||null,
            note,
            saved: !!me.saved?.includes(u.id),
            id: u.id,
            sent,
            received,
            messages,
          };
        });
      if(action==="read"&&typeof b.pulse==="string"){
        const signature=JSON.stringify(people.filter(p=>p.sent||p.received).map(p=>[p.id,p.sent,p.received,p.messages.at(-1)?.at||0,p.note?.rev||0,p.note?.version||0,!!p.note?.both]));
        if(signature===b.pulse)return res.json({unchanged:true,draftKey:hash("draft:"+me.id)});
      }
      return res.json({
        profileVersion: me.profileVersion||0,
        draftKey:hash("draft:"+me.id),
        admin: allowed(me),
        googleLinked: !!me.googleSub,
        paused: !!me.paused,
        permissions: me.permissions,
        searches: me.searches||[],
        me: {...me.p,postedAt:me.joinedAt||null,editedAt:me.profileEditedAt||null},serverTime:now,
        hasKey: !!me.device,
        recovery,
        people,
      });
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
    return res.status(e.status || 503).json({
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
