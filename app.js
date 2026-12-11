const scene = document.querySelector('a-scene');
const catTarget = document.querySelector('#cat-target');
const dogTarget = document.querySelector('#dog-target');
const itemTarget = document.querySelector('#item-target');
const catMotion = document.querySelector('#cat-motion');
const catNormalModel = document.querySelector('#cat-normal-model');
const catGhostModel = document.querySelector('#cat-ghost-model-entity');
const dogMotion = document.querySelector('#dog-motion');
const itemMotion = document.querySelector('#item-motion');
const itemNormalModel = document.querySelector('#item-normal-model');
const itemTransformedModel = document.querySelector('#item-transformed-entity');
const powerRing = document.querySelector('#power-ring');
const dogPowerRing = document.querySelector('#dog-power-ring');
const catBattleAura = document.querySelector('#cat-battle-aura');
const dogBattleAura = document.querySelector('#dog-battle-aura');
const itemBattleAura = document.querySelector('#item-battle-aura');
const catStatus = document.querySelector('#cat-status');
const dogStatus = document.querySelector('#dog-status');
const itemStatus = document.querySelector('#item-status');
const catChip = document.querySelector('#cat-chip');
const dogChip = document.querySelector('#dog-chip');
const itemChip = document.querySelector('#item-chip');
const message = document.querySelector('#message');
const sfxToggle = document.querySelector('#sfx-toggle');

const demoMode = new URLSearchParams(location.search).has('demo');
// เก็บสถานะการ์ดแยกกัน ทำให้ส่องใบไหนก่อนก็ได้
const state = { catSeen: false, dogSeen: false, itemSeen: false };
let catPowered = false;
let catTransformed = false;
let dogPowered = false;
let itemTransformed = false;
let battleWasActive = false;

// --- Web Audio Sci-Fi Sound Synthesizer (Auto-unlock on first tap) ---
let audioCtx = null;
let noiseBuffer = null;
let sfxEnabled = true;
let audioUnlocked = false;
let justUnlockedAt = 0;
let lastBattlePulseMs = 0;

function updateSfxButton() {
  if (!sfxToggle) return;
  if (!sfxEnabled) {
    sfxToggle.classList.remove('on');
    sfxToggle.textContent = '🔇 เสียง: ปิด';
  } else if (!audioUnlocked) {
    sfxToggle.classList.add('on');
    sfxToggle.textContent = '🔊 แตะจอเพื่อเปิดเสียง';
  } else {
    sfxToggle.classList.add('on');
    sfxToggle.textContent = '🔊 เสียง: เปิด';
  }
}

function ensureAudioContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  audioUnlocked = audioCtx.state === 'running';
  return audioCtx;
}

function playSynthTone(startFreq, endFreq, duration, type = 'sawtooth', gainPeak = 0.25, delay = 0) {
  if (!sfxEnabled) return;
  try {
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(gainPeak, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  } catch (_) {
    // Ignore audio errors on restricted devices
  }
}

function playNoiseBurst(duration = 0.22, filterFreq = 1800, gainPeak = 0.22) {
  if (!sfxEnabled) return;
  try {
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;
    if (!noiseBuffer) {
      noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.4), ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    src.stop(ctx.currentTime + duration + 0.02);
  } catch (_) {}
}

function playTransformSfx() {
  playSynthTone(150, 620, 0.42, 'sawtooth', 0.22, 0);
  playSynthTone(225, 930, 0.42, 'triangle', 0.2, 0.05);
  playSynthTone(440, 1320, 0.35, 'sine', 0.16, 0.12);
  playNoiseBurst(0.28, 2200, 0.16);
}

function playPowerUpSfx() {
  playSynthTone(523, 659, 0.14, 'triangle', 0.2, 0);
  playSynthTone(659, 987, 0.16, 'triangle', 0.2, 0.1);
  playSynthTone(987, 1318, 0.22, 'sine', 0.18, 0.2);
}

function playBattleStartSfx() {
  playSynthTone(160, 48, 0.35, 'sawtooth', 0.28, 0);
  playSynthTone(1400, 260, 0.28, 'square', 0.16, 0);
  playNoiseBurst(0.3, 1600, 0.24);
}

function playBattlePulseSfx() {
  playSynthTone(980, 260, 0.14, 'sawtooth', 0.13, 0);
  playSynthTone(420, 740, 0.12, 'triangle', 0.1, 0.06);
  playNoiseBurst(0.1, 2600, 0.1);
}

function unlockAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    const onUnlocked = () => {
      const wasUnlocked = audioUnlocked;
      audioUnlocked = audioCtx && audioCtx.state === 'running';
      if (audioUnlocked && !wasUnlocked) justUnlockedAt = performance.now();
      updateSfxButton();
      if (audioUnlocked && !wasUnlocked && sfxEnabled) {
        playSynthTone(440, 880, 0.14, 'triangle', 0.18);
      }
    };
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().then(onUnlocked).catch(() => {});
    } else if (!audioUnlocked) {
      onUnlocked();
    }
  } catch (_) {}
}

['pointerdown', 'touchstart', 'click', 'keydown'].forEach((evt) => {
  window.addEventListener(evt, unlockAudio, { once: true, passive: true });
});

if (sfxToggle) {
  sfxToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!audioUnlocked || performance.now() - justUnlockedAt < 400) {
      sfxEnabled = true;
      unlockAudio();
      updateSfxButton();
      return;
    }
    sfxEnabled = !sfxEnabled;
    updateSfxButton();
    if (sfxEnabled) playSynthTone(360, 780, 0.16, 'triangle', 0.18);
  });
  updateSfxButton();
}

// --- Core Lab 06 Rules ---
function shouldPowerCat() {
  return state.catSeen && state.itemSeen;
}

function shouldTransformCat() {
  return state.catSeen && state.dogSeen;
}

function shouldPowerDog() {
  return state.dogSeen && state.itemSeen;
}

function shouldTransformItem() {
  return state.itemSeen && state.catSeen;
}

function isBattleActive() {
  return (state.catSeen && state.dogSeen) ||
         (state.catSeen && state.itemSeen) ||
         (state.dogSeen && state.itemSeen);
}

/**
 * Swap visibility between a normal entity and its transformed form.
 */
function swapModels(normalEl, transformedEl, transformed) {
  normalEl.setAttribute('visible', !transformed);
  transformedEl.setAttribute('visible', transformed);
}

/**
 * Toggle power-up ring visibility and floating/combat animation for a character entity.
 */
function applyMotionEffect(motionEl, ringEl, active, highIntensity = false) {
  if (ringEl) ringEl.setAttribute('visible', active);
  if (active || highIntensity) {
    motionEl.setAttribute('animation__power', {
      property: 'position',
      from: '0 0 0',
      to: highIntensity ? '0 0.16 0' : '0 0.12 0',
      dur: highIntensity ? 300 : 420,
      dir: 'alternate',
      loop: true,
      easing: 'easeInOutSine'
    });
  } else {
    motionEl.removeAttribute('animation__power');
    motionEl.setAttribute('position', '0 0 0');
  }
}

function formatStatusMessage(nextCatPowered, nextDogPowered, nextCatTransformed, nextItemTransformed) {
  if (nextCatTransformed && nextItemTransformed && nextDogPowered) {
    return '⚡ ศึก 3 ฝ่าย! Ghost Rider vs หมานักรบ vs ปลาร่างโหด!';
  }
  if (nextCatTransformed) return '🔥 แมวแปลงร่าง Ghost Rider ปะทะ หมานักรบ!';
  if (nextCatPowered && nextDogPowered) return '⚡ ทั้งแมวและหมาได้พลัง · ปลาแปลงร่างแล้ว!';
  if (nextCatPowered && nextItemTransformed) return '⚡ แมวได้พลัง ปะทะ ปลาร่างแปลงแล้ว!';
  if (nextDogPowered) return '⚡ หมานักรบรับพลังจากปลาแล้ว!';
  if (state.catSeen) return 'แมวพร้อมสู้ · ขยับการ์ดหมาหรือปลาเข้ากล้อง';
  if (state.dogSeen) return 'หมานักรบพร้อมสู้ · ขยับการ์ดแมวหรือปลาเข้ากล้อง';
  if (state.itemSeen) return 'ปลาพร้อม · ขยับการ์ดแมวหรือการ์ดหมาเข้ากล้อง';
  return 'ส่องการ์ดแมว การ์ดหมา หรือการ์ดไอเท็ม';
}

function updateHudChips(nextCatTransformed, nextItemTransformed) {
  catStatus.textContent = !state.catSeen ? 'ยังไม่พบ' : (nextCatTransformed ? 'Ghost Rider!' : 'พบแล้ว');
  dogStatus.textContent = state.dogSeen ? (dogPowered ? 'Powered!' : 'พบแล้ว') : 'ยังไม่พบ';
  itemStatus.textContent = !state.itemSeen ? 'ยังไม่พบ' : (nextItemTransformed ? 'ร่างแปลง!' : 'พบแล้ว');

  catChip.classList.toggle('seen', state.catSeen);
  catChip.classList.toggle('transformed', nextCatTransformed);
  dogChip.classList.toggle('seen', state.dogSeen);
  dogChip.classList.toggle('transformed', state.dogSeen && state.catSeen);
  itemChip.classList.toggle('seen', state.itemSeen);
  itemChip.classList.toggle('transformed', nextItemTransformed);
}

function render() {
  const nextCatPowered = demoMode ? state.catSeen && state.itemSeen : shouldPowerCat();
  const nextCatTransformed = shouldTransformCat();
  const nextDogPowered = demoMode ? state.dogSeen && state.itemSeen : shouldPowerDog();
  const nextItemTransformed = shouldTransformItem();
  const battleNow = isBattleActive();

  updateHudChips(nextCatTransformed, nextItemTransformed);
  document.body.classList.toggle('battle-active', battleNow);

  if (nextCatTransformed !== catTransformed) {
    catTransformed = nextCatTransformed;
    swapModels(catNormalModel, catGhostModel, catTransformed);
    if (catTransformed) playTransformSfx();
  }

  if (nextItemTransformed !== itemTransformed) {
    itemTransformed = nextItemTransformed;
    swapModels(itemNormalModel, itemTransformedModel, itemTransformed);
    if (itemTransformed) playTransformSfx();
  }

  if (nextCatPowered !== catPowered || battleNow !== battleWasActive) {
    const gainedCatPower = nextCatPowered && !catPowered;
    catPowered = nextCatPowered;
    applyMotionEffect(catMotion, powerRing, catPowered, catTransformed);
    if (gainedCatPower && !catTransformed && !itemTransformed) playPowerUpSfx();
  }
  if (nextDogPowered !== dogPowered || battleNow !== battleWasActive) {
    const gainedDogPower = nextDogPowered && !dogPowered;
    dogPowered = nextDogPowered;
    applyMotionEffect(dogMotion, dogPowerRing, dogPowered, state.dogSeen && state.catSeen);
    if (gainedDogPower) playPowerUpSfx();
  }
  applyMotionEffect(itemMotion, null, false, itemTransformed);

  if (catBattleAura) catBattleAura.setAttribute('visible', state.catSeen && (catPowered || catTransformed));
  if (dogBattleAura) dogBattleAura.setAttribute('visible', state.dogSeen && (dogPowered || state.catSeen));
  if (itemBattleAura) itemBattleAura.setAttribute('visible', state.itemSeen && (itemTransformed || dogPowered));

  if (battleNow && !battleWasActive) {
    playBattleStartSfx();
    lastBattlePulseMs = performance.now();
  }
  battleWasActive = battleNow;

  message.classList.toggle('powered', catPowered || dogPowered || catTransformed || itemTransformed);
  message.textContent = formatStatusMessage(catPowered, dogPowered, catTransformed, itemTransformed);
}

// --- 3D World-Space Battle Beams & Energy Sparks (Three.js) ---
const battleFX = { initialized: false, pairs: [], sparks: [], group: null };

function createClashPair(colorHex, boltColorHex) {
  const outerGeo = new THREE.CylinderGeometry(0.05, 0.05, 1, 10, 1, true);
  const outerMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const outerMesh = new THREE.Mesh(outerGeo, outerMat);

  const coreGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 8, 1, true);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);

  const orbGeo = new THREE.IcosahedronGeometry(0.085, 1);
  const orbMat = new THREE.MeshBasicMaterial({
    color: boltColorHex,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const clashOrb = new THREE.Mesh(orbGeo, orbMat);

  const ringGeo = new THREE.TorusGeometry(0.15, 0.013, 8, 24);
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const clashRing = new THREE.Mesh(ringGeo, ringMat);

  const boltGeo = new THREE.SphereGeometry(0.042, 10, 10);
  const boltMat = new THREE.MeshBasicMaterial({
    color: boltColorHex,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const boltA = new THREE.Mesh(boltGeo, boltMat);
  const boltB = new THREE.Mesh(boltGeo, boltMat);

  const container = new THREE.Group();
  container.visible = false;
  container.add(outerMesh, coreMesh, clashOrb, clashRing, boltA, boltB);
  battleFX.group.add(container);

  return { container, outerMesh, coreMesh, clashOrb, clashRing, boltA, boltB };
}

function initBattleEffects() {
  if (battleFX.initialized || typeof THREE === 'undefined' || !scene.object3D) return;
  battleFX.initialized = true;

  battleFX.group = new THREE.Group();
  scene.object3D.add(battleFX.group);

  // Pair 0: Cat vs Dog (Fire Orange clash)
  battleFX.pairs.push(createClashPair(0xff5a1f, 0xffd04e));
  // Pair 1: Cat vs Fish (Gold-Emerald clash)
  battleFX.pairs.push(createClashPair(0x00ffa6, 0xffe28b));
  // Pair 2: Dog vs Fish (Cyber Cyan link)
  battleFX.pairs.push(createClashPair(0x00e5ff, 0x7b61ff));

  // Reusable radial impact spark pool
  const sparkGeo = new THREE.OctahedronGeometry(0.024, 0);
  const sparkColors = [0xff5a1f, 0xffd04e, 0x00e5ff, 0x00ffa6];
  for (let i = 0; i < 24; i++) {
    const sparkMat = new THREE.MeshBasicMaterial({
      color: sparkColors[i % sparkColors.length],
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(sparkGeo, sparkMat);
    mesh.visible = false;
    battleFX.group.add(mesh);
    battleFX.sparks.push({
      mesh,
      dir: new THREE.Vector3(Math.cos(i * 1.7), Math.sin(i * 2.3), Math.cos(i * 0.9)).normalize(),
      phase: (i / 24) * Math.PI * 2,
      pairIndex: i % 3
    });
  }

  const UP = new THREE.Vector3(0, 1, 0);
  const posA = new THREE.Vector3();
  const posB = new THREE.Vector3();
  const scaleA = new THREE.Vector3();
  const scaleB = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const dummyPos = new THREE.Vector3();
  const dummyQuat = new THREE.Quaternion();
  const localChestOffset = new THREE.Vector3(0, 0, 0.25);

  function getTargetChestPos(targetEl, outVec, outScale) {
    targetEl.object3D.updateMatrixWorld(true);
    outVec.copy(localChestOffset).applyMatrix4(targetEl.object3D.matrixWorld);
    targetEl.object3D.matrixWorld.decompose(dummyPos, dummyQuat, outScale);
  }

  function updatePairBeam(pair, active, elA, elB, t, clashAnchors, pairIdx) {
    if (!active || !elA.object3D.visible || !elB.object3D.visible) {
      pair.container.visible = false;
      return;
    }
    getTargetChestPos(elA, posA, scaleA);
    getTargetChestPos(elB, posB, scaleB);
    const cardScale = (scaleA.x + scaleB.x) * 0.5;
    const dist = posA.distanceTo(posB);
    if (cardScale <= 0.001 || dist < 0.05 * cardScale) {
      pair.container.visible = false;
      return;
    }

    pair.container.visible = true;
    mid.addVectors(posA, posB).multiplyScalar(0.5);
    clashAnchors[pairIdx] = { pos: mid.clone(), scale: cardScale };

    dir.subVectors(posB, posA).normalize();
    quat.setFromUnitVectors(UP, dir);

    const pulse = (1 + 0.28 * Math.sin(t * 14 + pairIdx)) * cardScale;
    pair.outerMesh.position.copy(mid);
    pair.outerMesh.quaternion.copy(quat);
    pair.outerMesh.scale.set(pulse, dist, pulse);

    const corePulse = (0.85 + 0.2 * Math.cos(t * 20)) * cardScale;
    pair.coreMesh.position.copy(mid);
    pair.coreMesh.quaternion.copy(quat);
    pair.coreMesh.scale.set(corePulse, dist, corePulse);

    const orbScale = (0.8 + 0.45 * Math.sin(t * 12 + pairIdx)) * cardScale;
    pair.clashOrb.position.copy(mid);
    pair.clashOrb.scale.setScalar(orbScale);
    pair.clashOrb.rotation.set(t * 4, t * 5, 0);

    pair.clashRing.position.copy(mid);
    pair.clashRing.rotation.set(t * 6, t * 4.5, pairIdx);
    pair.clashRing.scale.setScalar((0.9 + 0.35 * Math.cos(t * 10)) * cardScale);

    const travelA = (t * 1.9 + pairIdx * 0.3) % 1;
    const travelB = 1 - ((t * 2.1 + pairIdx * 0.5) % 1);
    pair.boltA.position.lerpVectors(posA, posB, travelA);
    pair.boltA.scale.setScalar(cardScale);
    pair.boltB.position.lerpVectors(posA, posB, travelB);
    pair.boltB.scale.setScalar(cardScale);
  }

  function tickFX(nowMs) {
    const t = nowMs * 0.001;
    const clashAnchors = [null, null, null];

    updatePairBeam(battleFX.pairs[0], state.catSeen && state.dogSeen, catTarget, dogTarget, t, clashAnchors, 0);
    updatePairBeam(battleFX.pairs[1], state.catSeen && state.itemSeen, catTarget, itemTarget, t, clashAnchors, 1);
    updatePairBeam(battleFX.pairs[2], state.dogSeen && state.itemSeen, dogTarget, itemTarget, t, clashAnchors, 2);

    for (let i = 0; i < battleFX.sparks.length; i++) {
      const s = battleFX.sparks[i];
      const anchor = clashAnchors[s.pairIndex] || clashAnchors[0] || clashAnchors[1] || clashAnchors[2];
      if (!anchor) {
        s.mesh.visible = false;
        continue;
      }
      s.mesh.visible = true;
      const cycle = (t * 2.4 + s.phase) % 1;
      const radius = (0.04 + cycle * 0.38) * anchor.scale;
      s.mesh.position.copy(anchor.pos).addScaledVector(s.dir, radius);
      s.mesh.rotation.set(t * 5 + i, t * 4, 0);
      const scale = (1 - cycle) * 1.35 * anchor.scale;
      s.mesh.scale.setScalar(Math.max(0.05 * anchor.scale, scale));
      s.mesh.material.opacity = 1 - cycle;
    }

    if (battleWasActive && sfxEnabled && audioUnlocked && nowMs - lastBattlePulseMs > 1250) {
      lastBattlePulseMs = nowMs;
      playBattlePulseSfx();
    }

    requestAnimationFrame(tickFX);
  }

  requestAnimationFrame(tickFX);
}

// key ระบุว่าจะอัปเดต catSeen, dogSeen หรือ itemSeen ตามการ์ดที่ส่งเข้ามา
function watchTarget(target, key) {
  target.addEventListener('targetFound', () => {
    state[key] = true;
    render();
  });
  target.addEventListener('targetLost', () => {
    state[key] = false;
    render();
  });
}

watchTarget(catTarget, 'catSeen');
watchTarget(dogTarget, 'dogSeen');
watchTarget(itemTarget, 'itemSeen');

if (scene.hasLoaded) {
  initBattleEffects();
} else {
  scene.addEventListener('loaded', initBattleEffects);
}

scene.addEventListener('arReady', () => {
  initBattleEffects();
  render();
});
scene.addEventListener('arError', () => {
  message.textContent = 'เปิด AR ไม่ได้ · ตรวจสิทธิ์กล้องและพาธไฟล์ .mind';
});
if (!window.isSecureContext) {
  message.textContent = 'เปิดผ่านลิงก์ HTTPS ของ GitHub Pages เพื่อใช้กล้อง';
}
