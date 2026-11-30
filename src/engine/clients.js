import { freeHuman, getHuman, randomOutfit, Walker } from './characters.js';
import { $, damp, PI, pick, rand, Sfx, time, V } from './core.js';
import { ITEM } from './data.js';
import { floatText, Label } from './labels.js';
import { buildBike, buildCar } from './models.js';
import { P } from './player.js';
import { launch, pulse, releaseItem, Stack, transfer } from './stack.js';

/* =====================================================================
   CLIENTS
   ===================================================================== */
export function bubbleHTML(c) {
  let s = '';
  for (const t in c.order) { const left = c.need[t]; s += `<span class="it ${left <= 0 ? 'ok' : ''}">${ITEM[t].icon}<b>${left > 0 ? left : '✓'}</b></span>`; }
  return `<div class="bub">${s}</div>`;
}
export class Customer {
  constructor(S, cons, types) {
    this.S = S; this.c = cons; this.vip = !!cons.def.vip;
    this.h = getHuman(randomOutfit(this.vip)); S.group.add(this.h.root);
    const side = pick(S.def.sides), edge = side > 0 ? S.B.x1 : S.B.x0; this.exitX = edge + side * 2.5;
    this.h.root.position.set(edge + side * rand(1.2, 2.5), 0, rand(7.9, 8.8));
    this.w = new Walker(S, this.h, rand(2.5, 3.0) * (this.vip ? .9 : 1));
    this.stack = new Stack(this.h.stack, { cap: 99, sway: true });
    this.need = cons.makeOrder(types); this.order = { ...this.need };
    this.pending = 0; this.paid = false; this.state = 'queue'; this.slot = -1; this.wait = 0; this.seat = null;
    this.dine = cons.tables().length > 0 && Math.random() < (cons.def.dine || 0);
    cons.queue.push(this);
    this.bub = new Label('', '', o => o.copy(this.h.root.position).setY(2.25), S); this.bub.show(false);
  }
  get z() { return this.h.root.position.z; }
  ready() { return this.state === 'queue' && this.c.queue[0] === this && this.w.arrived && (!this.dine || this.seat); }
  payPos(o) { return o.copy(this.h.root.position).setY(1.3); }
  bubble() { return bubbleHTML(this); }
  receive(m, t) { this.need[t]--; this.pending++; launch(m, this.stack, { dur: .3, arc: .6, done: () => { this.pending--; } }); }
  onPaid() {
    this.bub.show(false);
    if (this.dine && this.seat) { this.state = 'toSeat'; this.w.goTo(this.seat.x, this.seat.z); }
    else this.leave();
  }
  leave() { this.state = 'leave'; this.w.mode = 'walk'; this.w.goTo(this.S.def.door, 7.6); this.exitStep = 1; }
  update(dt) {
    const s = this.state;
    if (s === 'queue') {
      const i = this.c.queue.indexOf(this);
      if (i !== this.slot) { this.slot = i; const q = this.c.queuePos(i, V()); this.w.goTo(q.x + rand(-.05, .05), q.z); }
      this.w.update(dt, this.stack.n > 0 || this.stack.incoming > 0);
      if (this.w.arrived) this.w.faceTo(this.c.faceAngle(), dt);
      this.wait += dt;
      if (i === 0 && this.w.arrived && this.dine && !this.seat) {
        this.seat = this.S.reserveSeat(this.c, this);
        if (!this.seat && (this.seatWait = (this.seatWait || 0) + dt) > 7) { this.dine = false; floatText('😤', this.h.root.position.clone().setY(2.3), 'e'); }
      }
      const front = i === 0 && this.w.arrived;
      this.bub.show(front || this.wait > 20);
      if (front && this.dine && !this.seat) this.bub.set('<div class="bub seat"><span class="it">🪑<b>?</b></span></div>');
      else if (front) this.bub.set(this.bubble());
      else this.bub.set('<div class="emo">😡</div>');
    } else if (s === 'toSeat') {
      this.w.update(dt, true);
      if (this.w.arrived) {
        this.state = 'eat'; this.w.mode = 'sit'; this.pos = this.h.root.position; this.pos.set(this.seat.x, 0, this.seat.z); this.w.facing = this.seat.face;
        let k = 0; while (this.stack.n) { transfer(this.stack, this.seat.food, { dur: .3, arc: .4, delay: k++ * .06 }); }
        this.eatT = rand(4.5, 6.5); this.eat0 = this.eatT;
      }
    } else if (s === 'eat') {
      this.eatT -= dt; this.w.update(dt, false); this.w.faceTo(this.seat.face, dt);
      if (this.eatT < 1.5) for (const m of this.seat.food.items) m.scale.setScalar(Math.max(.05, this.eatT / 1.5));
      if (this.eatT <= 0 && this.seat.food.incoming === 0) {
        const n = this.seat.food.n; this.seat.food.clear(); this.seat.owner.addTrash(Math.max(1, Math.min(3, n)));
        this.seat.by = null; this.seat = null; floatText('😋', this.h.root.position.clone().setY(2.2), 'e'); this.leave();
      }
    } else if (s === 'leave') {
      this.w.update(dt, this.stack.n > 0);
      if (this.w.arrived) {
        if (this.exitStep === 1) { this.exitStep = 2; this.w.goTo(this.exitX, rand(7.9, 8.8)); }
        else this.despawn();
      }
    }
    this.stack.updateSway(dt, this.w.cur * this.w.speed, 0);
  }
  despawn() {
    this.stack.clear(); this.bub.remove(); const j = this.S.labels.indexOf(this.bub); if (j >= 0) this.S.labels.splice(j, 1);
    freeHuman(this.h); const i = this.S.clients.indexOf(this); if (i >= 0) this.S.clients.splice(i, 1);
  }
}
// Khách phòng trưng bày: đi xem từng bục hàng mình muốn, tự lấy hàng rồi mới ra quầy xếp hàng tính tiền
export class Shopper extends Customer {
  constructor(S, cons, types) {
    super(S, cons, types);
    cons.queue.splice(cons.queue.indexOf(this), 1); cons.browsing.push(this);
    this.dine = false; this.state = 'browse'; this.scanned = 0; this.takeT = 0;
    this.todo = Object.keys(this.need).sort(() => Math.random() - .5);
    this.goDisplay();
  }
  get want() { return this.state === 'browse' && this.step === 'take' ? this.todo[0] : null; }
  goDisplay() { const d = this.c.displays[this.todo[0]], p = d.viewPoint(); this.step = 'go'; this.w.goTo(p.x, p.z); }
  joinQueue() {
    const c = this.c, i = c.browsing.indexOf(this); if (i >= 0) c.browsing.splice(i, 1);
    if (this.critic && c.queue.length >= 2) c.queue.splice(1, 0, this); else c.queue.push(this);   // nhà phê bình được chen hàng
    this.state = 'queue'; this.slot = -1;
  }
  bubble() { return `<div class="bub"><span class="it">💳</span></div>`; }
  update(dt) {
    if (this.state !== 'browse') return super.update(dt);
    const t = this.todo[0], d = this.c.displays[t];
    this.w.update(dt, this.stack.n > 0 || this.stack.incoming > 0);
    if (this.step === 'go') {
      this.bub.show(false);
      if (this.w.arrived) { this.step = 'look'; this.look = rand(1.1, 2.0); }
    } else {
      const p = this.h.root.position; this.w.faceTo(Math.atan2(d.x - p.x, d.z - p.z), dt);
      if (this.step === 'look') {
        this.look -= dt; this.bub.show(true); this.bub.set(`<div class="bub"><span class="it">🤔${ITEM[t].icon}</span></div>`);
        if (this.look <= 0) this.step = 'take';
      } else {
        this.takeT -= dt;
        if (this.need[t] > 0) {
          if (d.stack.n > 0) {
            this.bub.show(false);
            if (this.takeT <= 0) { this.need[t]--; this.pending++; this.takeT = .28; launch(d.stack.pop(), this.stack, { dur: .32, arc: .7, done: () => { this.pending--; } }); if (P.pos.distanceToSquared(p) < 60) Sfx.play('pop', 1.1); }
          } else {   // bục hết hàng: đứng chờ (tính vào thời gian chờ của khách)
            this.wait += dt; this.bub.show(true);
            this.bub.set(this.wait > 18 ? '<div class="emo">😡</div>' : `<div class="bub seat"><span class="it">${ITEM[t].icon}<b>${this.need[t]}</b></span></div>`);
          }
        } else if (this.pending === 0) {
          this.todo.shift(); this.bub.show(false);
          if (this.todo.length) this.goDisplay(); else this.joinQueue();
        }
      }
    }
    this.stack.updateSway(dt, this.w.cur * this.w.speed, 0);
  }
  despawn() { const i = this.c.browsing.indexOf(this); if (i >= 0) this.c.browsing.splice(i, 1); super.despawn(); }
}
export const CAR_COLORS =['#e74c3c', '#3498db', '#f1c40f', '#9b59b6', '#1abc9c', '#ecf0f1', '#e67e22', '#34495e', '#ff6b81'];
export class Vehicle {
  constructor(S, cons, types, kind) {
    this.S = S; this.c = cons; this.kind = kind; const m = kind === 'car' ? buildCar(pick(CAR_COLORS)) : buildBike();
    this.mesh = m.g; this.wheels = m.wheels; this.lane = cons.def.lane; this.x = this.lane.x; this.z = 23; this.spd = 7;
    this.mesh.position.set(this.x, 0, this.z); this.mesh.rotation.y = PI; S.group.add(this.mesh);
    this.need = cons.makeOrder(types); this.order = { ...this.need }; this.pending = 0; this.paid = false; this.state = 'queue'; this.wait = 0; this.arrived = false;
    this.spacing = kind === 'car' ? 3.4 : 2.3;
    cons.queue.push(this);
    this.bub = new Label('', '', o => o.set(this.x, kind === 'car' ? 2.2 : 2.5, this.z), S); this.bub.show(false);
  }
  ready() { return this.state === 'queue' && this.c.queue[0] === this && this.arrived; }
  winPos(o) { return o.set(this.x - Math.sign(this.x) * .8, 1.1, this.z); }
  payPos(o) { return this.winPos(o); }
  receive(m, t) {
    this.need[t]--; this.pending++;
    launch(m, { pos: o => this.winPos(o) }, { dur: .34, arc: .9, done: mm => { releaseItem(mm); this.pending--; pulse(this.mesh, .04, .15); } });
  }
  onPaid() { this.state = 'leave'; this.bub.show(false); if (P.pos.distanceToSquared(this.mesh.position) < 120) Sfx.play('honk'); }
  update(dt) {
    if (this.state === 'queue') {
      const i = this.c.queue.indexOf(this), tz = this.lane.stop + i * this.spacing, d = this.z - tz;
      this.spd = damp(this.spd, Math.min(9, Math.max(0, d) * 2.2), 5, dt);
      this.z = Math.max(tz, this.z - this.spd * dt); this.arrived = d < .06; this.wait += dt;
      const front = i === 0 && this.arrived; this.bub.show(front);
      if (front) this.bub.set(bubbleHTML(this));
    } else {
      this.spd = Math.min(13, this.spd + 9 * dt); this.z -= this.spd * dt;
      if (this.z < -26) { this.despawn(); return; }
    }
    this.mesh.position.z = this.z;
    for (const w of this.wheels) w.rotation.x -= this.spd * dt / .3;
    if (this.kind === 'bike') this.mesh.rotation.z = Math.sin(time * 8 + this.x) * .02 * Math.min(1, this.spd);
  }
  despawn() { this.S.group.remove(this.mesh); this.bub.remove(); const i = this.S.clients.indexOf(this); if (i >= 0) this.S.clients.splice(i, 1); }
}
