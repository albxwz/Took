'use strict';

/* ===== Осы жерді өзгертуге болады ===== */
const WHATSAPP  = '77716953072';                          // жауап келетін нөмір, тек цифрлар
const TOI_DATE  = new Date('2027-12-12T18:00:00+05:00');  // той уақыты (Қазақстан)
const SCROLL_AFTER = 5000;   // ашылғаннан кейін неше мс соң өзі жылжиды
const SCROLL_SPEED = 62;     // жылжу жылдамдығы, пиксель/секунд
const MUSIC_LOOP_FROM = 42;  // музыка біткенде осы секундтан қайталанады (дикторсыз жер)
/* ====================================== */

const $ = id => document.getElementById(id);
const intro = $('intro'), photo = $('introPhoto'), audio = $('audio'), sound = $('sound');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let opened = false;

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
scrollTo(0, 0);

/* ---------- Ашылу экраны: фотоны салу ---------- */
const img = new Image();
intro.classList.add('waiting');

function cover(c, w, h, fy) {
  const k = Math.max(w / img.width, h / img.height), iw = img.width * k, ih = img.height * k;
  c.drawImage(img, (w - iw) / 2, (h - ih) * fy, iw, ih);
}
function drawIntro() {
  if (opened || !img.width) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = photo.width = Math.round(innerWidth * dpr), h = photo.height = Math.round(innerHeight * dpr);
  const c = photo.getContext('2d');
  c.imageSmoothingQuality = 'high';
  if (w / h > .8) {                       // кең экран: ортада фото, екі жағында бұлыңғыр фон
    const t = document.createElement('canvas'); t.width = 36; t.height = Math.max(1, Math.round(36 * h / w));
    cover(t.getContext('2d'), t.width, t.height, .4);
    c.drawImage(t, 0, 0, w, h);
    c.fillStyle = 'rgba(38,44,28,.62)'; c.fillRect(0, 0, w, h);
    const iw = h * img.width / img.height;
    c.drawImage(img, (w - iw) / 2, 0, iw, h);
  } else cover(c, w, h, .4);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(38,44,28,.12)'); g.addColorStop(.28, 'rgba(38,44,28,.34)');
  g.addColorStop(.5, 'rgba(38,44,28,.62)'); g.addColorStop(.72, 'rgba(38,44,28,.34)');
  g.addColorStop(1, 'rgba(38,44,28,.2)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  intro.classList.remove('waiting');
}
img.onload = drawIntro;
img.src = 'photo-couple.jpg';
addEventListener('resize', drawIntro);

/* ---------- Фотоның ауаға шашылуы ---------- */
function dissolveGL(dx, dy, done) {
  const cv = document.createElement('canvas');
  cv.width = photo.width; cv.height = photo.height;
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return false;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, `
    precision highp float;
    attribute vec2 a; uniform vec2 res, dir; uniform float T, cell; varying vec2 uv; varying float t;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); }
    void main(){
      uv = a / res;
      float r = h(a * .013), s = h(a * .031 + 4.);
      float front = dot(uv - .5, dir) / (abs(dir.x) + abs(dir.y)) + .5;
      float delay = (1. - front) * .42 + n(uv * vec2(5., 8.)) * .22 + r * .04;
      t = clamp((T - delay) / (.30 + .12 * s), 0., 1.);
      float m = t * t * (1.6 - .6 * t), A = min(res.x, 900.);
      vec2 w = vec2(n(uv*6. + T*1.7) - .5, n(uv*6. + 20. - T*1.4) - .5);
      vec2 pos = a + dir * m * A * (.25 + r * .75) + w * m * A * 1.1 + vec2(s - .5, -.28 - r * .3) * m * A * .45;
      vec2 q = pos / res * 2. - 1.;
      gl_Position = vec4(q.x, -q.y, 0., 1.);
      gl_PointSize = cell * mix(1., .35 + r * .75, smoothstep(0., .35, t));
    }`));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform sampler2D tex; uniform vec2 res; uniform float cell; varying vec2 uv; varying float t;
    void main(){
      vec2 o = gl_PointCoord - .5;
      if (t > .04 && dot(o, o) > .25) discard;
      vec3 c = texture2D(tex, uv + o * cell / res).rgb;
      c = mix(c, vec3(1., .97, .88), smoothstep(.05, .5, t) * .35);
      float al = 1. - smoothstep(.4, 1., t);
      gl_FragColor = vec4(c * al, al);
    }`));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return false;
  gl.useProgram(p);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, photo); }
  catch (e) { return false; }            // файл компьютерден тікелей ашылғанда
  const W = cv.width, H = cv.height, cell = Math.max(4, Math.ceil(Math.sqrt(W * H / 110000)));
  const pts = [];
  for (let y = cell / 2; y < H + cell; y += cell) for (let x = cell / 2; x < W + cell; x += cell) pts.push(x, y);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  const u = k => gl.getUniformLocation(p, k);
  gl.uniform2f(u('res'), W, H); gl.uniform2f(u('dir'), dx, dy); gl.uniform1f(u('cell'), cell);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.viewport(0, 0, W, H);
  const uT = u('T');
  animate(T => { gl.uniform1f(uT, T * 1.1); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, pts.length / 2); }, cv, done);
  return true;
}

function dissolve2D(dx, dy, done) {
  const cv = document.createElement('canvas'), W = cv.width = photo.width, H = cv.height = photo.height;
  const c = cv.getContext('2d'), cell = Math.max(10, Math.sqrt(W * H / 9000)) | 0, ps = [];
  for (let y = 0; y < H; y += cell) for (let x = 0; x < W; x += cell) {
    const f = ((x / W - .5) * dx + (y / H - .5) * dy) / (Math.abs(dx) + Math.abs(dy)) + .5;
    const wave = Math.sin(x / W * 9 + 1) * Math.cos(y / H * 11) * .5 + .5, r = Math.random();
    ps.push({ x, y, r, s: Math.random() - .5, d: (1 - f) * .42 + wave * .18 + r * .06 });
  }
  const A = Math.min(W, 900);
  animate(T => {
    c.clearRect(0, 0, W, H);
    for (const p of ps) {
      const t = Math.min(1, Math.max(0, (T * 1.1 - p.d) / .38));
      if (t >= 1) continue;
      const m = t * t, k = cell * (1 - t * .6);
      c.globalAlpha = 1 - t;
      c.drawImage(photo, p.x, p.y, cell, cell,
        p.x + m * A * (dx * (.25 + p.r * .75) + p.s * .6), p.y + m * A * (dy * (.25 + p.r * .75) - .2 + p.s * .5), k, k);
    }
  }, cv, done);
}

function animate(draw, cv, done) {
  const t0 = performance.now(), dur = 2900;
  draw(0); intro.insertBefore(cv, photo); photo.style.visibility = 'hidden';
  (function tick(now) {
    const T = Math.min(1, Math.max(0, (now - t0) / dur));
    draw(T);
    T < 1 ? requestAnimationFrame(tick) : done();
  })(t0);
}

/* ---------- Ашу: сыйпау, тінтуір, пернетақта ---------- */
function open(dx, dy) {
  if (opened) return;
  opened = true;
  const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
  scrollTo(0, 0);
  document.body.classList.remove('locked');
  document.body.classList.add('opened');
  intro.classList.add('open');
  sound.hidden = false;
  const done = () => intro.remove();
  if (calm || !img.width) { intro.classList.add('fade'); setTimeout(done, 1300); }
  else if (!dissolveGL(dx, dy, done)) dissolve2D(dx, dy, done);
  play();
  setTimeout(startScroll, SCROLL_AFTER);
}
let from = null;
intro.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; });
intro.addEventListener('pointermove', e => {
  if (!from) return;
  const dx = e.clientX - from[0], dy = e.clientY - from[1];
  if (Math.hypot(dx, dy) > 36) open(dx, dy);
});
intro.addEventListener('pointerup', () => { if (from) open(.8, -.6); });
intro.addEventListener('pointercancel', () => { from = null; });
intro.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
intro.addEventListener('wheel', e => { e.preventDefault(); open(0, e.deltaY > 0 ? -1 : 1); }, { passive: false });
addEventListener('keydown', e => { if (!opened && ['Enter', ' ', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); open(.8, -.6); } });

/* ---------- Музыка мен диктор (бір файлда біріктірілген) ---------- */
let muted = false;
const gestures = ['pointerup', 'touchend', 'click', 'keydown'];
function play() {
  if (!opened || muted || !audio.paused) return;
  const p = audio.play();
  if (p) p.then(() => gestures.forEach(g => removeEventListener(g, play, true))).catch(() => {});
}
// браузер дыбысты бірден жібермесе, саусақ көтерілген сәтте қайта қосамыз
gestures.forEach(g => addEventListener(g, play, true));
audio.addEventListener('ended', () => { audio.currentTime = MUSIC_LOOP_FROM; audio.play().catch(() => {}); });
sound.addEventListener('click', () => {
  muted = !muted;
  muted ? audio.pause() : audio.play().catch(() => {});
  sound.classList.toggle('muted', muted);
  sound.setAttribute('aria-label', muted ? 'Дыбысты қосу' : 'Дыбысты өшіру');
});
document.addEventListener('visibilitychange', () => {
  if (!opened || muted) return;
  document.hidden ? audio.pause() : audio.play().catch(() => {});
});

/* ---------- Өздігінен жылжу ---------- */
let running = false, pausedUntil = 0, stopped = false;
function startScroll() {
  if (running || stopped) return;
  running = true;
  let y = scrollY, last = performance.now(), v = 0;
  (function step(now) {
    if (stopped) return;
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
    const max = document.documentElement.scrollHeight - innerHeight;
    if (now < pausedUntil || touching) { y = scrollY; v = 0; }
    else {
      if (Math.abs(scrollY - y) > 3) y = scrollY;
      v += (SCROLL_SPEED - v) * Math.min(1, dt * 1.5);             // жұмсақ басталу
      y += Math.min(v, Math.max(10, (max - y) * 1.2)) * dt;        // жұмсақ тоқтау
      if (y >= max - .5) { scrollTo(0, max); stopped = true; return; }
      scrollTo(0, y);
    }
    requestAnimationFrame(step);
  })(last);
}
// қонақ өзі жылжытса, күтеміз, 3 секундтан соң жалғастырамыз
let touching = false;
const pause = () => { pausedUntil = performance.now() + 3000; };
addEventListener('touchstart', () => { touching = true; }, { passive: true });
['touchend', 'touchcancel'].forEach(n => addEventListener(n, () => { touching = false; if (opened) pause(); }, { passive: true }));
addEventListener('wheel', () => { if (opened && running) pause(); }, { passive: true });
addEventListener('mousedown', () => { if (running) pause(); });
addEventListener('keydown', () => { if (running) pause(); });
// анкета толтырса немесе картаны басса, толық тоқтайды
const stop = () => { if (opened) stopped = true; };
$('form').addEventListener('click', stop);
$('form').addEventListener('focusin', stop);
addEventListener('blur', () => setTimeout(() => { if (document.activeElement && document.activeElement.tagName === 'IFRAME') stop(); }, 0));

/* ---------- 2GIS картасы: виджеттің ең аз ені 500px, телефонда кішірейтіп сыйғызамыз ---------- */
const map = document.querySelector('.map'), frame = map.querySelector('iframe');
function fitMap() {
  const k = Math.min(1, map.clientWidth / 500);
  frame.style.width = 100 / k + '%'; frame.style.height = 100 / k + '%'; frame.style.transform = 'scale(' + k + ')';
}
fitMap(); addEventListener('resize', fitMap);

/* ---------- Кері санақ ---------- */
function tick() {
  const s = Math.floor((TOI_DATE - Date.now()) / 1000);
  if (s <= 0) { $('timer').className = 'flowers done'; $('timer').textContent = 'Той басталды!'; clearInterval(timer); return; }
  $('d').textContent = Math.floor(s / 86400);
  $('h').textContent = Math.floor(s / 3600) % 24;
  $('m').textContent = Math.floor(s / 60) % 60;
  $('s').textContent = s % 60;
}
const timer = setInterval(tick, 1000); tick();

/* ---------- Анкета ---------- */
const MAX = 20;
let count = 1;
function setCount(n) {
  count = Math.min(MAX, Math.max(1, n));
  $('num').textContent = count;
  $('minus').disabled = count === 1; $('plus').disabled = count === MAX;
}
$('minus').onclick = () => setCount(count - 1);
$('plus').onclick = () => setCount(count + 1);
setCount(1);

const form = $('form'), nameBox = $('name');
form.addEventListener('change', () => { $('guests').hidden = form.answer.value === 'no'; });
nameBox.addEventListener('input', () => { nameBox.removeAttribute('aria-invalid'); $('err').textContent = ''; });
form.addEventListener('submit', e => {
  e.preventDefault();
  const name = nameBox.value.trim();
  if (!name) {
    nameBox.setAttribute('aria-invalid', 'true');
    $('err').textContent = 'Есіміңізді жазыңыз';
    nameBox.focus();
    return;
  }
  const yes = form.answer.value === 'yes';
  const text = ['Арман & Жанелінің тойы, 12.12.2027', '', 'Есімі: ' + name,
    'Жауабы: ' + (yes ? 'Әрине келемін' : 'Келе алмаймын')].concat(yes ? ['Адам саны: ' + count] : []).join('\n');
  const url = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(text);
  const w = window.open(url, '_blank');
  if (w) w.opener = null; else location.href = url;
});
