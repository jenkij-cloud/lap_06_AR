const scene = document.querySelector('a-scene');
const catTarget = document.querySelector('#cat-target');
const dogTarget = document.querySelector('#dog-target');
const itemTarget = document.querySelector('#item-target');
const catMotion = document.querySelector('#cat-motion');
const catNormalModel = document.querySelector('#cat-normal-model');
const catGhostModel = document.querySelector('#cat-ghost-model-entity');
const dogMotion = document.querySelector('#dog-motion');
const itemNormalModel = document.querySelector('#item-normal-model');
const itemTransformedModel = document.querySelector('#item-transformed-entity');
const powerRing = document.querySelector('#power-ring');
const dogPowerRing = document.querySelector('#dog-power-ring');
const catStatus = document.querySelector('#cat-status');
const dogStatus = document.querySelector('#dog-status');
const itemStatus = document.querySelector('#item-status');
const message = document.querySelector('#message');

const demoMode = new URLSearchParams(location.search).has('demo');
// เก็บสถานะการ์ดแยกกัน ทำให้ส่องใบไหนก่อนก็ได้
const state = { catSeen: false, dogSeen: false, itemSeen: false };
let catPowered = false;
let catTransformed = false;
let dogPowered = false;
let itemTransformed = false;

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
  return state.itemSeen && (state.catSeen || state.dogSeen);
}

/**
 * Swap visibility between a normal entity and its transformed form.
 */
function swapModels(normalEl, transformedEl, transformed) {
  normalEl.setAttribute('visible', !transformed);
  transformedEl.setAttribute('visible', transformed);
}

/**
 * Toggle power-up ring visibility and floating animation for a character entity.
 */
function applyPowerState(motionEl, ringEl, active) {
  ringEl.setAttribute('visible', active);
  if (active) {
    motionEl.setAttribute('animation__power', {
      property: 'position', from: '0 0 0', to: '0 0.12 0',
      dur: 420, dir: 'alternate', loop: true, easing: 'easeInOutSine'
    });
  } else {
    motionEl.removeAttribute('animation__power');
    motionEl.setAttribute('position', '0 0 0');
  }
}

function formatStatusMessage(nextCatPowered, nextDogPowered, nextCatTransformed, nextItemTransformed) {
  if (nextCatTransformed && nextCatPowered && nextDogPowered) {
    return 'แมวเป็น Ghost Rider · ปลาแปลงร่าง และทั้งคู่ได้พลังแล้ว!';
  }
  if (nextCatTransformed) return 'แมวเห็นหมา · แปลงร่างเป็น Ghost Rider แล้ว!';
  if (nextCatPowered && nextDogPowered) return 'ทั้งแมวและหมาได้พลัง · ปลาแปลงร่างแล้ว!';
  if (nextCatPowered && nextItemTransformed) return 'แมวได้พลัง และปลาแปลงร่างแล้ว!';
  if (nextDogPowered && nextItemTransformed) return 'หมาได้พลัง และปลาแปลงร่างแล้ว!';
  if (nextCatPowered) return 'แมวได้พลังแล้ว!';
  if (nextDogPowered) return 'หมาได้พลังแล้ว!';
  if (state.catSeen) return 'แมวรอไอเท็มหรือหมา · ขยับการ์ดเข้ากล้อง';
  if (state.dogSeen) return 'หมารอไอเท็มหรือแมว · ขยับการ์ดเข้ากล้อง';
  if (state.itemSeen) return 'พบไอเท็ม · ขยับการ์ดแมวหรือการ์ดหมาเข้ากล้อง';
  return 'ส่องการ์ดแมว การ์ดหมา หรือการ์ดไอเท็ม';
}

function render() {
  // หน้าเดโม (?demo) ใช้เงื่อนไขที่เตรียมไว้ URL ปกติเรียกฟังก์ชันเงื่อนไขที่กำหนด
  const nextCatPowered = demoMode ? state.catSeen && state.itemSeen : shouldPowerCat();
  const nextCatTransformed = shouldTransformCat();
  const nextDogPowered = demoMode ? state.dogSeen && state.itemSeen : shouldPowerDog();
  const nextItemTransformed = shouldTransformItem();

  catStatus.textContent = state.catSeen ? 'พบแล้ว' : 'ยังไม่พบ';
  dogStatus.textContent = state.dogSeen ? 'พบแล้ว' : 'ยังไม่พบ';
  itemStatus.textContent = state.itemSeen ? 'พบแล้ว' : 'ยังไม่พบ';

  if (nextCatTransformed !== catTransformed) {
    catTransformed = nextCatTransformed;
    swapModels(catNormalModel, catGhostModel, catTransformed);
  }
  if (nextItemTransformed !== itemTransformed) {
    itemTransformed = nextItemTransformed;
    swapModels(itemNormalModel, itemTransformedModel, itemTransformed);
  }

  if (nextCatPowered !== catPowered) {
    catPowered = nextCatPowered;
    applyPowerState(catMotion, powerRing, catPowered);
  }
  if (nextDogPowered !== dogPowered) {
    dogPowered = nextDogPowered;
    applyPowerState(dogMotion, dogPowerRing, dogPowered);
  }

  message.classList.toggle('powered', catPowered || dogPowered || catTransformed || itemTransformed);
  message.textContent = formatStatusMessage(catPowered, dogPowered, catTransformed, itemTransformed);
}

// key ระบุว่าจะอัปเดต catSeen, dogSeen หรือ itemSeen ตามการ์ดที่ส่งเข้ามา
function watchTarget(target, key) {
  // พบการ์ดใบนี้ ให้ตั้งสถานะเป็น true แล้วตรวจเงื่อนไขอีกครั้ง
  target.addEventListener('targetFound', () => {
    state[key] = true;
    render();
  });
  // ติดตามการ์ดใบนี้ไม่ได้แล้ว ให้ตั้งสถานะเป็น false แล้วอัปเดตหน้าจอและพลัง
  target.addEventListener('targetLost', () => {
    state[key] = false;
    render();
  });
}

watchTarget(catTarget, 'catSeen');
watchTarget(dogTarget, 'dogSeen');
watchTarget(itemTarget, 'itemSeen');
scene.addEventListener('arReady', render);
scene.addEventListener('arError', () => {
  message.textContent = 'เปิด AR ไม่ได้ · ตรวจสิทธิ์กล้องและพาธไฟล์ .mind';
});
if (!window.isSecureContext) {
  message.textContent = 'เปิดผ่านลิงก์ HTTPS ของ GitHub Pages เพื่อใช้กล้อง';
}
