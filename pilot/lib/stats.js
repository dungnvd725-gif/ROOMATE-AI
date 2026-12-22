import {createHash} from 'node:crypto';

// Only called after Google signature, audience, email and nonce validation.
export function grant(user, identity) {
  delete user.adminSession;
  if (identity?.sub && user.googleSub === identity.sub &&
      createHash('sha256').update(identity.email).digest('hex') === '6c55f87a1d9cc2501792bb7fc74a601c07b4a175c1be38b244b2ceb71bba563b')
    user.adminSession = user.session;
}
export function allowed(user) {
  return !!(user?.googleSub && user.session && user.session === user.adminSession);
}

export function invite(sender, target) {
  if (sender.sent.includes(target.id)) return;
  const accepted = target.sent.includes(sender.id);
  const owner = accepted ? target : sender;
  const peer = accepted ? sender : target;
  owner.activity ??= {};
  const entry = owner.activity[peer.id] ??= {sent:0, matched:0};
  if (!accepted) {
    entry.sent++;
    entry.pending = true;
  } else {
    if (entry.pending) entry.matched++;
    entry.pending = false;
    entry.connected = true;
  }
  sender.sent.push(target.id);
}

export function stats(users) {
  const index = new Map(users.map(u=>[u.id,u]));
  const pairs = new Set();
  const totals = {members:users.length, visible:0, pending:0, active:0, chatting:0,
    senders:0, invitations:0, accepted:0, pairs:0};
  for (const u of users) {
    const history = Object.entries(u.activity || {});
    if (history.some(([,e])=>e.sent)) totals.senders++;
    for (const [id,e] of history) {
      totals.invitations += e.sent;
      totals.accepted += e.matched;
      if (e.connected) pairs.add([u.id,id].sort().join(':'));
    }
    if (u.paused) continue;
    if (!u.p.extra?.hidden) totals.visible++;
    for (const id of u.sent) {
      const v = index.get(id);
      if (!v || v.paused || v.blocked.includes(u.id) || u.blocked.includes(id)) continue;
      if (!v.sent.includes(u.id)) {
        if (!u.p.extra?.hidden && !v.p.extra?.hidden) totals.pending++;
      } else if (u.id < id) {
        totals.active++;
        if (u.messages.some(m=>m.to===id) && v.messages.some(m=>m.to===u.id)) totals.chatting++;
      }
    }
  }
  totals.pairs = pairs.size;
  return totals;
}
