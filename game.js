const $ = id => document.getElementById(id);

const overlay = $('overlay');
const gameUI = $('game-ui');
const missionIntro = $('mission-intro');
const introContinue = $('intro-continue');
const introPreviousStep = $('intro-previous-step');
const dialog = $('dialog');
const choices = $('choices');
const next = $('next');
const previousLine = $('previous-line');
const previousStep = $('previous-step');
const hint = $('hint');
const hintText = $('hint-text');
const hintKey = $('hint-key');
const act = $('act');
const progress = $('progress');
const toast = $('toast');
const narrowScreen = matchMedia('(max-width: 560px)');
const hudTools = document.querySelector('.hud-tools');

const interactRadius = 1.8;
const settleTime = .45;
const recordingDuration = 5000;
const objectiveScenes = new Map();

let keys = {};
let introTimer;
let missionTimer;
let yaw = 0;
let idx = 0;
let step = 0;
let active = false;
let busy = false;
let lines = [];
let li = 0;
let player = { x: 0, z: 5 };
let last = 0;
let actors = {};
let currentRoom;
let partner;
let seating;
let view;
let dialogueScenes = [];
let talkingUntil = 0;
let tiktokTake;

const lookAt = (actor, other) => Math.atan2(other.x - actor.x, other.z - actor.z);
const distanceBetween = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);

function turnToward(current, direction, share) {
  const difference = direction - current;
  return current + Math.atan2(Math.sin(difference), Math.cos(difference)) * share;
}

function prepareScene(target, cut) {
  const mission = missions[idx];
  const scene = cut || target;
  const roomType = scene.room || mission.room;
  const character = scene.p || mission.p;
  if (currentRoom === roomType && player.name === character) return;

  currentRoom = roomType;
  actors = {};
  const [x, z, heading = Math.PI] = scene.spawn || [0, 6];
  player = createActor(character, x, z, heading);
  actors[player.name] = player;
  if (!cut) {
    for (const entry of mission.targets) {
      if (!entry.npc || (entry.room || mission.room) !== currentRoom) continue;
      const [x, z] = entry.home || [entry.x, entry.z];
      actors[entry.npc] = createActor(entry.npc, x, z, 2.2);
    }
  }
  for (const [name, x, z, heading] of additionalCast[currentRoom] || []) {
    actors[name] = createActor(name, x, z, heading);
  }
  partner = actors[player.name === 'Sophie' ? 'Anima' : 'Sophie'];
  seating = null;
  yaw = viewYaw = 0;
  view = { x, z, height: 5.3, distance: 7 };
  if (cut || target.auto) {
    view.height = 3.3;
    view.distance = 4.9;
  }
  $('location').textContent = scene.loc || mission.loc;
  $('player-name').textContent = `Playing as ${player.name}`;
}

function captureScene() {
  return structuredClone({
    currentRoom, actors, player, partner, seating, view, yaw, viewYaw, cam,
    location: $('location').textContent
  });
}

function restoreScene(scene) {
  ({ currentRoom, actors, player, partner, seating, view, yaw, viewYaw, cam } = scene);
  $('location').textContent = scene.location;
  $('player-name').textContent = `Playing as ${player.name}`;
}

function walkTo(actor, place, dt, speed) {
  const distance = distanceBetween(actor, place);
  if (distance < .015) return true;
  const share = Math.min(1, dt * speed / distance);
  actor.heading = turnToward(actor.heading, lookAt(actor, place), Math.min(1, dt * 12));
  actor.x = mix(actor.x, place.x, share);
  actor.z = mix(actor.z, place.z, share);
  actor.moving = true;
  return share === 1;
}

function updateSeating(dt) {
  const turn = Math.min(1, dt * 12);
  if (seating.phase === 'approach') {
    let arrived = true;
    for (const [actor, seat] of seating.pair) {
      if (walkTo(actor, seat, dt, 4.6)) actor.heading = turnToward(actor.heading, seat.heading, turn);
      else arrived = false;
    }
    if (arrived) seating.phase = 'sit';
  }
  if (seating.phase === 'sit' || seating.phase === 'rise') {
    const sitting = seating.phase === 'sit';
    seating.amount = Math.max(0, Math.min(1, seating.amount + dt / settleTime * (sitting ? 1 : -1)));
    for (const [actor, seat] of seating.pair) {
      actor.seat = seating.amount ** 2 * (3 - 2 * seating.amount);
      actor.heading = turnToward(actor.heading, seat.heading, turn);
    }
    if (sitting && seating.amount === 1) {
      seating.phase = 'seated';
      openDialogue();
    } else if (!sitting && seating.amount === 0) seating.phase = 'leave';
  }
  if (seating.phase === 'leave') {
    const walkedOut = seating.pair.map(([actor, seat]) => walkTo(actor, { x: seat.x, z: seat.z + .92 }, dt, 3.8));
    if (walkedOut.every(Boolean)) {
      seating = null;
      finishTarget();
    }
  }
}

function updateCast(target, dt) {
  if (seating) {
    updateSeating(reducedMotion.matches ? 1 : dt);
    return;
  }
  if (!target) return;
  if (tiktokTake) {
    player.heading = turnToward(player.heading, .18, Math.min(1, dt * 8));
    if (partner) {
      const spot = { x: player.x + (player.x > 7 ? -1.15 : 1.15), z: player.z };
      if (walkTo(partner, spot, dt, 4.4)) partner.heading = turnToward(partner.heading, -.14, Math.min(1, dt * 8));
    }
    return;
  }
  if (!dialog.hidden && lines[li]?.phone) {
    player.heading = turnToward(player.heading, .35, Math.min(1, dt * 8));
    return;
  }
  const npc = actors[target.npc];
  const turn = Math.min(1, dt * 9);
  if (partner && partner !== npc && !busy && target.lines.some(line => line.who === partner.name)) {
    if (distanceBetween(partner, player) > 1.45) {
      const angle = lookAt(player, partner);
      walkTo(partner, { x: player.x + Math.sin(angle) * 1.35, z: player.z + Math.cos(angle) * 1.35 }, dt, 4);
    }
  }
  if (currentRoom === 'house' && partner && npc === partner && !busy) walkTo(partner, target, dt, 4);

  const speaker = busy && !dialog.hidden ? actors[lines[li]?.who] : null;
  const listener = (speaker !== player && speaker) || npc || partner;
  if (listener && (busy || distanceBetween(player, listener) < 3.5)) {
    listener.heading = turnToward(listener.heading, lookAt(listener, player), turn);
    if (busy || !player.moving) player.heading = turnToward(player.heading, lookAt(player, listener), turn);
  }
  if (speaker === player && !npc && partner) partner.heading = turnToward(partner.heading, lookAt(partner, player), turn);
}

function updateCamera(target, speaker, dt) {
  let x = player.x, z = player.z, heading = yaw, height = 5.3, distance = 7;
  const line = dialog.hidden ? null : lines[li];
  if (seating && seating.phase !== 'leave' && (!speaker || distanceBetween(player, speaker) < 4)) {
    ({ x, z, heading, height, distance } = seating.camera);
  } else if (tiktokTake) {
    x = player.x + .5;
    heading = .12;
    height = 3.55;
    distance = 4.8;
  } else if (line?.phone) {
    heading = .36;
    height = 3.3;
    distance = 4.6;
  } else if (!dialog.hidden) {
    const other = (speaker && speaker !== player ? speaker : null) || actors[target?.npc] || partner;
    if (other) {
      const away = distanceBetween(player, other);
      const share = away > 4 ? .72 : .43;
      x = mix(player.x, other.x, share);
      z = mix(player.z, other.z, share);
      if (away > 4 || away < .1) heading += .25;
      else {
        const side = lookAt(player, other) - Math.PI / 2;
        heading = Math.cos(side - yaw) >= 0 ? side : side + Math.PI;
      }
      height = 4.15;
      distance = 5.8;
    }
  }
  const rate = reducedMotion.matches ? 1 : Math.min(1, dt * 6.7);
  view.x = mix(view.x, x, rate);
  view.z = mix(view.z, z, rate);
  view.height = mix(view.height, height, rate);
  view.distance = mix(view.distance, distance, rate);
  viewYaw = turnToward(viewYaw, heading, rate);
  cam = {
    x: view.x + Math.sin(viewYaw) * view.distance,
    y: view.height,
    z: view.z + Math.cos(viewYaw) * view.distance
  };
}

function anchorSpeech(actor) {
  if (!actor || dialog.hidden) return;
  const [px, py, depth] = project([actor.x, actor.head ?? 1.82, actor.z]);
  if (depth < .2 || !Number.isFinite(px) || !Number.isFinite(py)) {
    dialog.classList.remove('speech');
    return;
  }
  dialog.classList.add('speech');
  const x = px / W * innerWidth, y = py / H * innerHeight;
  const width = dialog.offsetWidth, height = dialog.offsetHeight;
  let left = Math.max(12, Math.min(innerWidth - width - 12, x - width / 2));
  const above = y - height - 16 >= 14 || y + height + 16 > innerHeight - 12;
  const top = Math.max(12, Math.min(innerHeight - height - 12, above ? y - height - 16 : y + 16));
  if (narrowScreen.matches) {
    const controls = hudTools.getBoundingClientRect();
    const besideControls = controls.left - width - 6;
    if (top < controls.bottom && top + height > controls.top && besideControls >= 12) {
      left = Math.min(left, besideControls);
    }
  }
  dialog.classList.toggle('tail-top', !above);
  dialog.style.setProperty('--bubble-x', `${Math.round(left)}px`);
  dialog.style.setProperty('--bubble-y', `${Math.round(top)}px`);
  dialog.style.setProperty('--tail-x', `${Math.max(16, Math.min(width - 16, x - left))}px`);
}

function movePlayer(dx, dz, npc) {
  const position = { x: player.x + dx, z: player.z + dz };
  const personalSpace = 1.06;
  if (npc) {
    const distance = distanceBetween(npc, position);
    if (distance < personalSpace && distance < distanceBetween(npc, player)) {
      const angle = lookAt(npc, distance < .01 ? player : position);
      position.x = npc.x + Math.sin(angle) * personalSpace;
      position.z = npc.z + Math.cos(angle) * personalSpace;
    }
  }
  player.x = Math.max(-9, Math.min(9, position.x));
  player.z = Math.max(-9, Math.min(9, position.z));
}

function render(t) {
  requestAnimationFrame(render);
  const dt = Math.min(.04, (t - last) / 1000 || 0);
  last = t;
  if (!active || !missionIntro.hidden) return;

  const mission = missions[idx];
  let target = mission.targets[step];
  if (!busy) {
    if (keys.q) yaw -= dt * 1.6;
    if (keys.r) yaw += dt * 1.6;
    const dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    const dz = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    if (dx || dz) {
      const length = Math.hypot(dx, dz);
      const speed = dt * (keys.shift ? 5.5 : 3.4);
      const moveX = dx * Math.cos(yaw) + dz * Math.sin(yaw);
      const moveZ = -dx * Math.sin(yaw) + dz * Math.cos(yaw);
      movePlayer(moveX * speed / length, moveZ * speed / length, actors[target?.npc]);
      player.heading = turnToward(player.heading, Math.atan2(moveX, moveZ), Math.min(1, dt * 12));
      player.moving = true;
    }
  }
  updateCast(target, dt);
  target = mission.targets[step];
  const speaker = dialog.hidden || tiktokTake ? null : actors[lines[li]?.who];
  updateCamera(target, speaker, dt);
  const line = dialog.hidden ? null : lines[li];
  drawRoom(currentRoom, t, line?.phone, Boolean(seating));
  for (const actor of Object.values(actors)) {
    actor.gait = mix(actor.gait, actor.moving ? 1 : 0, Math.min(1, dt * 12));
    actor.stride += dt * 14;
    actor.moving = false;
    const action = line?.phone ? (actor === player ? 'phone' : null)
      : line?.taste && actor.name === 'Sophie' ? 'taste'
      : currentRoom === 'exam' && actor.seat > .9 ? 'write'
      : tiktokTake && (actor === player || actor === partner) ? 'dance' : null;
    person(actor, t, actor === speaker && performance.now() < talkingUntil, action);
  }

  const distance = target && distanceBetween(player, target);
  const near = distance < interactRadius;
  if (!busy && target) drawObjectiveMarker(target, near, t);
  paintFaces();
  if (!busy && target) {
    label(target.x, 2.77, target.z, target.label, '#ffe3a2');
    label(player.x, player.head + .18, player.z, player.name);
    updateHint(distance, near);
  }
  anchorSpeech(speaker);
}

function updateHint(distance, near) {
  const message = near ? 'Ready to interact' : `Follow the gold marker · ${Math.ceil(distance)} m`;
  if (hintText.textContent !== message) hintText.textContent = message;
  if (hintKey.hidden === near) {
    hintKey.hidden = !near;
    hint.classList.toggle('is-near', near);
    act.disabled = !near;
  }
}

function showMissionIntro() {
  const mission = missions[idx];
  $('intro-number').textContent = `Mission ${String(idx + 1).padStart(2, '0')}`;
  $('intro-title').textContent = mission.title;
  $('intro-location').textContent = mission.targets[0].loc || mission.loc;
  introPreviousStep.hidden = idx === 0;
  keys = {};
  gameUI.hidden = true;
  missionIntro.hidden = false;
  introContinue.focus({ preventScroll: true });
  introTimer = setTimeout(enterMission, 3000);
}

function enterMission() {
  if (missionIntro.hidden) return;
  clearTimeout(introTimer);
  load();
  missionIntro.hidden = true;
  gameUI.hidden = false;
  canvas.focus({ preventScroll: true });
}

function load() {
  step = 0;
  currentRoom = null;
  updateMissionHud();
  beginObjective();
}

function updateMissionHud() {
  $('chapter').textContent = `Mission ${idx + 1} · ${missions[idx].title}`;
  $('memory-count').textContent = `${idx + 1} / ${missions.length} missions`;
}

function beginObjective() {
  const target = missions[idx].targets[step];
  prepareScene(target);
  busy = false;
  updateObjective();
  if (target.auto) startDialogue(target);
}

function updateObjective() {
  const target = missions[idx].targets[step];
  $('objective').textContent = target.label;
  previousStep.hidden = idx === 0 && step === 0;
  const distance = Math.hypot(player.x - target.x, player.z - target.z);
  updateHint(distance, distance < interactRadius);
  hint.hidden = false;
  $('touch').hidden = act.hidden = false;
}

function recordTikTok(choice) {
  if (tiktokTake) return;
  tiktokTake = { choice, started: performance.now() };
  choices.replaceChildren();
  next.hidden = true;
  previousLine.hidden = true;
  previousStep.disabled = true;
  dialog.classList.remove('speech', 'tail-top');
  $('speaker').textContent = 'TikTok';
  $('dialog-count').textContent = '';
  $('line').textContent = 'Recording… 5 seconds';
  dialog.focus();
  playTikTokCue();
  setTimeout(() => {
    tiktokTake = null;
    previousStep.disabled = false;
    advance();
  }, recordingDuration);
}

function interact() {
  if (!active || !missionIntro.hidden) return;
  if (busy) {
    if (!choices.children.length) advance();
    return;
  }
  const target = missions[idx].targets[step];
  if (distanceBetween(player, target) < interactRadius) startDialogue(target);
}

function startDialogue(target) {
  objectiveScenes.set(target, captureScene());
  dialogueScenes = [];
  busy = true;
  lines = target.lines;
  li = 0;
  hint.hidden = true;
  $('touch').hidden = act.hidden = true;
  $('controls').open = false;
  keys = {};
  if (target.seats && !target.sitAt) sitTogether(target);
  else openDialogue();
}

function sitTogether(target) {
  dialog.hidden = true;
  const [first, second] = target.seats.places;
  seating = {
    phase: 'approach', amount: 0, camera: target.seats.camera,
    pair: [[player, first], [actors[target.npc], second]]
  };
}

function openDialogue() {
  dialog.hidden = false;
  showLine();
  dialog.focus();
}

function showLine() {
  const line = lines[li];
  if (line.scene) prepareScene(missions[idx].targets[step], line.scene);
  dialogueScenes[li] = captureScene();
  talkingUntil = performance.now() + Math.min(4000, 450 + line.text.length * 30);
  const focusedChoice = choices.contains(document.activeElement);
  const focusedNext = document.activeElement === next;
  $('speaker').textContent = line.who;
  $('line').textContent = line.text;
  $('dialog-count').textContent = `${li + 1} / ${lines.length}`;
  $('dialog-feedback').hidden = true;
  choices.replaceChildren();
  next.hidden = Boolean(line.options);
  previousLine.hidden = li === 0;
  if (line.options) {
    line.options.forEach((option, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option;
      button.onclick = () => {
        if (line.correct === -1 || i === line.correct) {
          if (line.tiktok) recordTikTok(i);
          else advance();
          return;
        }
        $('dialog-feedback').textContent = 'Try again!';
        $('dialog-feedback').hidden = false;
        button.disabled = true;
        choices.querySelector('button:enabled')?.focus();
      };
      choices.appendChild(button);
    });
  }
  dialog.classList.remove('speech', 'tail-top');
  if (actors[line.who] && cam) anchorSpeech(actors[line.who]);
  if (focusedChoice || (focusedNext && next.hidden)) dialog.focus();
  beep();
}

function goToPreviousLine() {
  if (dialog.hidden || tiktokTake || li === 0) return;
  li--;
  restoreScene(dialogueScenes[li]);
  openDialogue();
}

function goToPreviousStep() {
  if (tiktokTake || (idx === 0 && step === 0 && missionTimer === undefined)) return;
  if (missionTimer !== undefined) {
    clearTimeout(missionTimer);
    missionTimer = undefined;
  } else if (step > 0) {
    step--;
  } else {
    idx--;
    step = missions[idx].targets.length - 1;
  }
  clearTimeout(introTimer);
  const resumeSound = !active && sound;
  active = true;
  overlay.hidden = missionIntro.hidden = toast.hidden = true;
  gameUI.hidden = false;
  progress.value = idx;
  const target = missions[idx].targets[step];
  restoreScene(objectiveScenes.get(target));
  updateMissionHud();
  updateObjective();
  canvas.focus();
  startDialogue(target);
  if (resumeSound) applySoundPreference();
}

function advance() {
  if (tiktokTake || dialog.hidden || li >= lines.length) return;
  li++;
  if (li < lines.length) {
    const target = missions[idx].targets[step];
    if (target.sitAt === li) sitTogether(target);
    else showLine();
    return;
  }
  dialog.hidden = true;
  canvas.focus();
  if (seating) seating.phase = 'rise';
  else finishTarget();
}

function finishTarget() {
  if (step + 1 < missions[idx].targets.length) {
    step++;
    beginObjective();
    return;
  }
  progress.value = idx + 1;
  toast.hidden = false;
  missionTimer = setTimeout(() => {
    missionTimer = undefined;
    toast.hidden = true;
    idx++;
    step = 0;
    if (idx === missions.length) ending();
    else showMissionIntro();
  }, 1350);
}

function ending() {
  active = false;
  stopSound();
  gameUI.hidden = true;
  overlay.replaceChildren($('ending-template').content.cloneNode(true));
  $('ending-mission-count').textContent = `All ${missions.length} missions complete`;
  overlay.hidden = false;
  overlay.scrollTop = 0;
  $('ending-previous-step').onclick = goToPreviousStep;
  $('replay-story').onclick = () => location.reload();
  drawBirthdayPortrait($('birthday-portrait'));
  overlay.querySelector('h2').focus({ preventScroll: true });
}

$('mission-count').textContent = missions.length;
progress.max = missions.length;

$('start').onclick = () => {
  overlay.hidden = true;
  active = true;
  showMissionIntro();
};
introContinue.onclick = enterMission;
introPreviousStep.onclick = goToPreviousStep;
next.onclick = advance;
previousLine.onclick = goToPreviousLine;
previousStep.onclick = goToPreviousStep;
act.onclick = interact;
$('sound').onclick = () => {
  sound = !sound;
  applySoundPreference();
};
addEventListener('keydown', event => {
  if (!active || !missionIntro.hidden || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  keys[key] = true;
  if (key.startsWith('arrow')) event.preventDefault();
  if (key === 'enter' && event.target.closest?.('button, summary')) return;
  if (!event.repeat && (key === 'e' || key === 'enter')) interact();
});
addEventListener('keyup', event => keys[event.key.toLowerCase()] = false);
addEventListener('blur', () => keys = {});
document.querySelectorAll('[data-key]').forEach(button => {
  const key = button.dataset.key;
  button.onpointerdown = event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    keys[key] = true;
  };
  button.onlostpointercapture = () => keys[key] = false;
});
requestAnimationFrame(render);
