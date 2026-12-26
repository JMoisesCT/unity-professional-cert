/*
 * Zona de conceptos: explicaciones con demos animadas e interactivas (canvas 2D, sin dependencias).
 *
 * Cada concepto:
 * {
 *   id, domain, practice: { d, t },          // enlace a la práctica relacionada (dominio y subtema canónico)
 *   text: { es: { title, summary, points[] }, en: { ... } },
 *   mount(host, lang) -> destroy()           // monta la demo dentro de host y devuelve una función de limpieza
 * }
 *
 * La app no llama a mount directamente, sino a UCP.mountDemo(concepto, host, lang), que añade el reproductor:
 * pausa, repetir, cámara lenta, inicio al entrar en pantalla y demostración automática (js/concepts/intros.js).
 */
(function () {
  'use strict';

  /* ---------------------------------------------------------
     Utilidades para las demos
     --------------------------------------------------------- */

  function colors() {
    const s = getComputedStyle(document.documentElement);
    const g = (n) => s.getPropertyValue(n).trim();
    return {
      bg: g('--bg-elev'), soft: g('--bg-soft'), border: g('--border'), text: g('--text'), muted: g('--text-soft'),
      accent: g('--accent'), accentSoft: g('--accent-soft'), ok: g('--ok'), okSoft: g('--ok-soft'),
      bad: g('--bad'), badSoft: g('--bad-soft'), warn: g('--warn'), warnSoft: g('--warn-soft')
    };
  }

  const FONT = '600 12px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const MONO = '600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  }

  // Canvas que se adapta al ancho del contenedor y a la densidad de píxeles.
  function makeCanvas(host, heightFn, onPointer) {
    const wrap = el('div', 'demo-stage');
    const cv = el('canvas', 'demo-canvas');
    wrap.appendChild(cv);
    host.appendChild(wrap);
    const st = { cv, ctx: cv.getContext('2d'), w: 300, h: 200 };
    const tk = mounting;
    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      st.w = Math.max(240, wrap.clientWidth);
      st.h = typeof heightFn === 'function' ? heightFn(st.w) : heightFn;
      cv.width = Math.round(st.w * dpr);
      cv.height = Math.round(st.h * dpr);
      cv.style.height = st.h + 'px';
      st.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (tk) tk.touch(); // cambiar el tamaño borra el canvas: hay que redibujar aunque esté en pausa
    }
    resize();
    let ro = null;
    if (window.ResizeObserver) { ro = new ResizeObserver(resize); ro.observe(wrap); }
    else window.addEventListener('resize', resize);
    if (onPointer) {
      cv.style.cursor = 'pointer';
      cv.addEventListener('click', (e) => {
        const r = cv.getBoundingClientRect();
        onPointer(e.clientX - r.left, e.clientY - r.top);
      });
    }
    st.destroy = () => { if (ro) ro.disconnect(); else window.removeEventListener('resize', resize); };
    return st;
  }

  // Reloj de una demo. Solo pide frames si está visible y sin pausa; en otro caso, touch() redibuja una vez.
  let mounting = null; // reloj de la demo que se está montando
  function createTicker() {
    const tk = { paused: false, visible: true, speed: 1, subs: [], onTick: null, onInteract: [] };
    let id = 0, last = 0, fresh = true, dirty = false, alive = true;
    const running = () => tk.visible && !tk.paused;
    function wake() { if (!id && alive && (running() || dirty)) id = requestAnimationFrame(frame); }
    function frame(now) {
      id = 0;
      if (!alive) return;
      const run = running();
      // El primer frame tras una pausa no avanza, y el timestamp de rAF nunca debe dar un dt negativo.
      const real = run && !fresh ? Math.max(0, Math.min(0.1, (now - last) / 1000)) : 0;
      last = now; fresh = !run; dirty = false;
      tk.subs.slice().forEach((s) => s(real));
      if (run && tk.onTick) tk.onTick(real * tk.speed);
      wake();
    }
    tk.wake = wake;
    tk.touch = () => { dirty = true; wake(); };
    tk.stop = () => { alive = false; cancelAnimationFrame(id); };
    return tk;
  }

  // fn(dt) en cada frame. Con { perFrame: true } (demos que cuentan frames), la cámara lenta
  // reduce cuántos frames se simulan en lugar de acortar dt.
  function loop(fn, opts) {
    const own = !mounting;
    const tk = mounting || createTicker();
    const perFrame = !!(opts && opts.perFrame);
    let acc = 0;
    const sub = (real) => {
      if (!perFrame || tk.speed >= 1 || !real) { fn(real * tk.speed); return; }
      acc += real;
      const step = 1 / (60 * tk.speed);
      if (acc < step) return;
      acc = Math.min(acc - step, step);
      fn(1 / 60);
    };
    tk.subs.push(sub);
    tk.touch();
    return () => { tk.subs = tk.subs.filter((s) => s !== sub); if (own) tk.stop(); };
  }

  function controls(host) {
    const c = el('div', 'demo-controls');
    host.appendChild(c);
    return c;
  }

  function button(parent, label, onClick, primary) {
    const b = el('button', 'btn demo-btn' + (primary ? ' btn-primary' : ''), label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    parent.appendChild(b);
    return b;
  }

  function seg(parent, options, value, onChange) {
    const g = el('div', 'seg-btns');
    g.setAttribute('role', 'group');
    const btns = options.map((o) => {
      const b = el('button', o.v === value ? 'on' : '', o.l);
      b.type = 'button';
      b.setAttribute('aria-pressed', o.v === value);
      b.addEventListener('click', () => {
        btns.forEach((x) => { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); });
        b.classList.add('on');
        b.setAttribute('aria-pressed', 'true');
        onChange(o.v);
      });
      g.appendChild(b);
      return b;
    });
    parent.appendChild(g);
    return g;
  }

  function slider(parent, label, min, max, step, value, onInput, format) {
    const w = el('label', 'demo-slider');
    const top = el('span', 'demo-slider-top');
    const name = el('span', '', label);
    const val = el('b', '', format ? format(value) : value);
    top.appendChild(name);
    top.appendChild(val);
    const input = el('input');
    input.type = 'range';
    input.min = min; input.max = max; input.step = step; input.value = value;
    input.addEventListener('input', () => {
      const v = Number(input.value);
      val.textContent = format ? format(v) : v;
      onInput(v);
    });
    w.appendChild(top);
    w.appendChild(input);
    parent.appendChild(w);
    return input;
  }

  // Texto de resultado: out(html, variantes). El hueco crece hasta el texto más alto visto y no encoge, para que
  // la página no salte; con `variantes` (los textos que pueden salir solos) se reserva desde el principio.
  function readout(host) {
    const r = el('div', 'demo-readout');
    host.appendChild(r);
    let min = 0, sizes = [], sizesKey = null, width = 0;
    const height = () => r.getBoundingClientRect().height;
    function fitHeight(reset) {
      if (reset) {
        min = 0; r.style.minHeight = '';
        sizes.forEach((s) => { r.innerHTML = s; min = Math.max(min, height()); });
        r.innerHTML = lastHTML;
      }
      min = Math.max(min, height());
      r.style.minHeight = min + 'px';
    }
    if (window.ResizeObserver) {
      new ResizeObserver(() => { if (r.clientWidth !== width) { width = r.clientWidth; fitHeight(true); } }).observe(r);
    }
    // El texto visible puede cambiar muchas veces por segundo. El lector de pantalla recibe una copia
    // solo después de que la persona toque algo, y cuando el mensaje (sin contar los números) se estabiliza.
    const live = el('div', 'sr-only');
    live.setAttribute('aria-live', 'polite');
    host.appendChild(live);
    let lastHTML = '', shape = '', until = 0, timer = 0;
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(() => { if (r.isConnected && live.textContent !== r.textContent) live.textContent = r.textContent; }, 900);
    };
    if (mounting) mounting.onInteract.push((e) => {
      until = performance.now() + 8000; later();
      // Al cambiar de modo, los textos son otros: se vuelve a medir.
      if (e.type === 'change' || (e.type === 'click' && e.target.closest('.seg-btns, .bit'))) sizesKey = null;
    });
    return (html, variants) => {
      const key = variants ? variants.join('|') : '';
      const reset = key !== sizesKey;
      if (html === lastHTML && !reset) return;
      if (html !== lastHTML) r.innerHTML = html;
      lastHTML = html;
      if (reset) { sizes = variants || []; sizesKey = key; }
      fitHeight(reset);
      if (performance.now() > until) return;
      const s = r.textContent.replace(/[\d.,]+/g, '#');
      if (s !== shape) { shape = s; later(); }
    };
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(ctx, s, x, y, color, opts) {
    opts = opts || {};
    ctx.font = opts.mono ? MONO : FONT;
    ctx.fillStyle = color;
    ctx.textAlign = opts.align || 'left';
    ctx.textBaseline = opts.base || 'middle';
    ctx.fillText(s, x, y);
  }

  function code(s) { return '<code>' + s + '</code>'; }

  function escHTML(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // Bloque de código C# con resaltado. set(code, lines) marca las líneas indicadas (índices desde 0).
  // lineClass puede ser 'hl' (resaltado), 'off' (código que no se compila / atenuado), 'ok' o 'bad'.
  function codeBlock(host) {
    const pre = el('pre', 'code demo-code');
    const c = el('code');
    pre.appendChild(c);
    host.appendChild(pre);
    let last = '';
    return (src, marks) => {
      marks = marks || {};
      const key = src + '|' + JSON.stringify(marks);
      if (key === last) return;
      last = key;
      const hl = UCP.highlight || escHTML;
      c.innerHTML = src.split('\n').map((line, i) => {
        const m = marks[i];
        return '<span class="cl' + (m ? ' cl-' + m : '') + '">' + (line ? hl(line) : ' ') + '</span>';
      }).join('');
    };
  }

  // Casilla de verificación con etiqueta.
  function toggle(parent, label, value, onChange) {
    const w = el('label', 'demo-toggle');
    const input = el('input');
    input.type = 'checkbox';
    input.checked = !!value;
    input.addEventListener('change', () => onChange(input.checked));
    w.appendChild(input);
    w.appendChild(el('span', '', label));
    parent.appendChild(w);
    return input;
  }

  // Arrastre con puntero (ratón o dedo) sobre el canvas de un stage. Coordenadas en píxeles CSS.
  function drag(stage, h) {
    const cv = stage.cv;
    cv.style.touchAction = 'none';
    cv.style.cursor = 'grab';
    let down = false;
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', (e) => { down = true; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* noop */ } const p = pos(e); if (h.down) h.down(p[0], p[1]); });
    cv.addEventListener('pointermove', (e) => { if (!down) return; const p = pos(e); if (h.move) h.move(p[0], p[1]); });
    const end = (e) => { if (!down) return; down = false; const p = pos(e); if (h.up) h.up(p[0], p[1]); };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
  }

  function arrow(ctx, x1, y1, x2, y2, color, width) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const hs = 6 + (width || 2);
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width || 2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * hs * 0.6, y2 - Math.sin(a) * hs * 0.6); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - hs * Math.cos(a - 0.45), y2 - hs * Math.sin(a - 0.45));
    ctx.lineTo(x2 - hs * Math.cos(a + 0.45), y2 - hs * Math.sin(a + 0.45));
    ctx.closePath(); ctx.fill();
  }

  // Caja con texto centrado (nodos de diagramas, estados, bloques).
  function box(ctx, x, y, w, h, label, fill, color, opts) {
    opts = opts || {};
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, w, h, opts.r === undefined ? 8 : opts.r); ctx.fill();
    if (opts.stroke) { ctx.strokeStyle = opts.stroke; ctx.lineWidth = opts.lw || 1.5; ctx.stroke(); }
    if (label) text(ctx, label, x + w / 2, y + h / 2, color, { align: 'center', mono: opts.mono });
  }

  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  // Kit compartido con los archivos de js/concepts/*.js
  UCP.conceptKit = { colors, FONT, MONO, el, makeCanvas, loop, controls, button, seg, slider, toggle, readout, roundRect, text, code, codeBlock, drag, arrow, box, lerp, clamp, ease, esc: escHTML };

  /* ---------------------------------------------------------
     Reproductor común: UCP.mountDemo(concepto, host, lang) -> destroy()
     --------------------------------------------------------- */

  const ICON = {
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>'
  };
  const PLAYER = {
    es: { pause: 'Pausa', play: 'Reanudar', again: 'Repetir', speed: 'Velocidad de la animación', auto: 'Demo automática · toca para seguir tú',
      reduced: 'En pausa porque tu dispositivo pide reducir el movimiento. Pulsa Reanudar para verla.', canvas: 'Animación: ', dec: ',' },
    en: { pause: 'Pause', play: 'Resume', again: 'Replay', speed: 'Animation speed', auto: 'Automatic demo · tap to take over',
      reduced: 'Paused because your device asks to reduce motion. Press Resume to watch it.', canvas: 'Animation: ', dec: '.' }
  };

  UCP.mountDemo = function (cc, host, lang) {
    const L = PLAYER[lang];
    const tk = createTicker();
    const body = el('div');
    host.appendChild(body);
    let destroy = null, io = null, started = false, touched = false, cancelIntro = null;
    let scripted = false; // true mientras la demostración automática maneja los controles

    // Barra: va justo debajo del canvas
    const bar = el('div', 'demo-player');
    const playB = button(bar, '', () => setPaused(!tk.paused));
    const againB = button(bar, '<i aria-hidden="true">↻</i><span>' + L.again + '</span>', repeat);
    againB.setAttribute('aria-label', L.again);
    const speeds = seg(bar, [1, 0.5, 0.25].map((v) => ({ v, l: '×' + String(v).replace('.', L.dec) })), 1, (v) => { tk.speed = v; });
    speeds.setAttribute('aria-label', L.speed);
    const note = el('p', 'demo-note');
    note.hidden = true;
    bar.appendChild(note);
    // Una vez usado, el aviso conserva su hueco para que el texto de debajo no salte.
    const say = (s) => { if (s) { note.textContent = s; note.hidden = false; } note.style.visibility = s ? '' : 'hidden'; };

    function setPaused(v) {
      tk.paused = v;
      playB.innerHTML = (v ? ICON.play : ICON.pause) + '<span>' + (v ? L.play : L.pause) + '</span>';
      playB.setAttribute('aria-label', v ? L.play : L.pause);
      if (!v && note.textContent === L.reduced) say('');
      tk.wake();
    }

    // Controles propios de la demo (sin los de la barra)
    const own = (sel) => Array.from(body.querySelectorAll(sel)).filter((e) => !bar.contains(e));

    function mountBody() {
      tk.onInteract = [];
      mounting = tk;
      try { destroy = cc.mount(body, lang); } finally { mounting = null; }
      const stage = body.querySelector('.demo-stage');
      stage.after(bar);
      const cv = stage.querySelector('canvas');
      cv.setAttribute('role', 'img');
      cv.setAttribute('aria-label', L.canvas + cc.text[lang].title);
      if (io) io.disconnect();
      if (window.IntersectionObserver) {
        // Empieza cuando se ve buena parte del canvas (sin contar la barra de navegación inferior del móvil).
        tk.visible = false;
        io = new IntersectionObserver((es) => {
          const e = es[es.length - 1];
          if (e.intersectionRatio >= 0.4) started = true;
          tk.visible = started && e.intersectionRatio > 0;
          tk.wake();
        }, { threshold: [0, 0.01, 0.4], rootMargin: '0px 0px -60px 0px' });
        io.observe(stage);
      }
    }
    function unmountBody() {
      if (cancelIntro) cancelIntro();
      if (destroy) destroy();
      destroy = null;
      tk.subs = [];
      body.textContent = '';
    }

    // Repetir: vuelve a montar la demo conservando los ajustes que haya elegido la persona.
    const STATE = '.seg-btns, .bit, .demo-toggle input, .demo-slider input';
    const read = (e) => (e.classList.contains('seg-btns') ? Array.from(e.children).findIndex((b) => b.classList.contains('on'))
      : e.classList.contains('bit') ? e.classList.contains('on') : e.type === 'checkbox' ? e.checked : e.value);
    function repeat() {
      const saved = touched ? own(STATE).map(read) : [];
      const focus = document.activeElement;
      unmountBody();
      mountBody();
      saved.forEach((v, i) => {
        const e = own(STATE)[i];
        if (!e || read(e) === v) return;
        if (e.classList.contains('seg-btns')) { if (e.children[v]) e.children[v].click(); }
        else if (e.type === 'range') { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }
        else e.click();
      });
      if (bar.contains(focus)) focus.focus({ preventScroll: true });
      setPaused(false);
      if (!touched) startIntro();
    }

    // Demostración automática de las demos que solo se mueven al usarlas (js/concepts/intros.js)
    function startIntro() {
      const steps = (UCP.demoIntros || {})[cc.id];
      if (!steps) return;
      let i = 0, wait = 1, slide = null, release = null, mark = null;
      const unmark = () => { if (mark) mark.classList.remove('demo-auto'); mark = null; };
      const point = (e, type, x, y) => {
        const r = e.getBoundingClientRect(), o = { clientX: r.left + x, clientY: r.top + y, bubbles: true };
        e.dispatchEvent(type === 'click' ? new MouseEvent(type, o) : new PointerEvent(type, o));
      };
      const end = () => { unmark(); if (release) release(); tk.onTick = null; cancelIntro = null; say(''); };
      cancelIntro = end;
      say(L.auto);
      tk.onTick = (dt) => { scripted = true; try { tick(dt); } finally { scripted = false; } };
      function tick(dt) {
        if (slide) {
          slide.k = Math.min(1, slide.k + dt / 1.2);
          slide.e.value = lerp(slide.from, slide.to, slide.k);
          slide.e.dispatchEvent(new Event('input', { bubbles: true }));
          if (slide.k < 1) return;
          slide = null;
        }
        wait -= dt;
        if (wait > 0) return;
        if (release) { release(); release = null; }
        if (i >= steps.length) { end(); return; }
        const s = steps[i++];
        unmark();
        wait = s.wait || 1.8;
        const e = 'b' in s ? own('button')[s.b] : 's' in s ? own('input[type=range]')[s.s] : 't' in s ? own('input[type=checkbox]')[s.t] : body.querySelector('canvas');
        if (!e) return;
        if (e.tagName !== 'CANVAS') { mark = e.closest('label') || e; mark.classList.add('demo-auto'); }
        if ('s' in s) slide = { e, k: 0, from: Number(e.value), to: s.to };
        else if (s.tap || s.hold) {
          const p = (s.tap || s.hold)(e.clientWidth, e.clientHeight);
          point(e, 'pointerdown', p[0], p[1]);
          if (s.tap) { point(e, 'pointerup', p[0], p[1]); point(e, 'click', p[0], p[1]); }
          else release = () => point(e, 'pointerup', p[0], p[1]);
        } else e.click();
      }
    }

    // Al usar la demo, se corta la demostración automática y, si estaba en pausa, se reanuda.
    function interact(e) {
      if (scripted || !e.isTrusted || bar.contains(e.target)) return; // click() genera input/change «trusted» en las casillas
      const onCanvas = e.target.tagName === 'CANVAS';
      const control = e.target.closest('button, .demo-toggle, .demo-slider');
      if (!onCanvas && !control) return;
      if (e.type !== 'pointermove') {
        touched = true;
        if (cancelIntro) cancelIntro();
        tk.onInteract.forEach((f) => f(e));
        if (tk.paused && (onCanvas || control.tagName === 'BUTTON')) setPaused(false);
      }
      tk.touch();
    }
    ['pointerdown', 'pointermove', 'click', 'input', 'change'].forEach((t) => body.addEventListener(t, interact, true));

    // El tema cambia los colores: hay que redibujar aunque esté en pausa.
    const mo = new MutationObserver(() => tk.touch());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    setPaused(reduce);
    mountBody();
    startIntro();
    if (reduce) say(L.reduced);
    return () => { unmountBody(); tk.stop(); mo.disconnect(); if (io) io.disconnect(); };
  };

  /* ---------------------------------------------------------
     1. Ciclo de vida y bucle de frames (FixedUpdate vs Update)
     --------------------------------------------------------- */

  function mountLifecycle(host, lang) {
    const L = {
      es: { fps: 'FPS del juego', key: 'Pulsar tecla (GetKeyDown)', frames: 'Frames (Update)', fixed: 'FixedUpdate (cada 0,02 s)',
        frame: 'Frame', calls: 'Orden en este frame', times: 'vez/veces',
        lost: '⚠️ Tecla en el frame {k}: ahí FixedUpdate <b>no se ejecutó</b>: si lees <code>GetKeyDown</code> en FixedUpdate, el salto se pierde.',
        caught: 'Tecla en el frame {k}: ahí FixedUpdate se ejecutó {n} vez/veces, así que esta vez se detectó… pero no está garantizado. Lee el input en <code>Update</code>.',
        slow: 'Cámara lenta ×0,2' },
      en: { fps: 'Game FPS', key: 'Press key (GetKeyDown)', frames: 'Frames (Update)', fixed: 'FixedUpdate (every 0.02 s)',
        frame: 'Frame', calls: 'Order in this frame', times: 'time(s)',
        lost: '⚠️ Key pressed in frame {k}: FixedUpdate <b>did not run</b> in it: if you read <code>GetKeyDown</code> in FixedUpdate, the jump is lost.',
        caught: 'Key pressed in frame {k}: FixedUpdate ran {n} time(s) in it, so it was detected this time… but that is not guaranteed. Read input in <code>Update</code>.',
        slow: 'Slow motion ×0.2' }
    }[lang];

    const FIXED = 0.02;
    const WINDOW = 0.3;
    let fps = 72;
    let t = 0;
    let keyFrame = -1;

    const ctl = controls(host);
    slider(ctl, L.fps, 15, 144, 1, fps, (v) => { fps = v; keyFrame = -1; });
    button(ctl, L.key, () => { keyFrame = Math.floor(t * fps); }, true);
    const stage = makeCanvas(host, 170);
    const out = readout(host);

    // Frame k ejecuta los pasos fijos j con j*FIXED en (T(k-1), T(k)].
    function fixedCount(k) {
      const T = k / fps, Tp = (k - 1) / fps;
      if (k === 0) return 1;
      return Math.floor(T / FIXED + 1e-9) - Math.floor(Tp / FIXED + 1e-9);
    }

    const stop = loop((dt) => {
      t += dt * 0.2;
      if (t > WINDOW) t = 0; // la tecla marcada se conserva para poder leer la explicación
      const c = colors();
      const { ctx, w, h } = stage;
      ctx.clearRect(0, 0, w, h);
      const pad = 12, x0 = pad, x1 = w - pad;
      const X = (time) => x0 + (time / WINDOW) * (x1 - x0);
      const frameDt = 1 / fps;
      const nFrames = Math.ceil(WINDOW * fps);
      const cur = Math.floor(t * fps);

      text(ctx, L.frames, x0, 14, c.muted);
      text(ctx, L.fixed, x0, 92, c.muted);
      text(ctx, L.slow, x1, 14, c.muted, { align: 'right' });

      for (let k = 0; k < nFrames; k++) {
        const a = X(k * frameDt), b = X(Math.min(WINDOW, (k + 1) * frameDt));
        const isCur = k === cur;
        ctx.fillStyle = isCur ? c.accent : (k % 2 ? c.soft : c.accentSoft);
        ctx.fillRect(a, 28, Math.max(1, b - a - 1), 36);
        if (k === keyFrame) {
          ctx.fillStyle = c.warn;
          ctx.fillRect(a, 24, Math.max(2, b - a - 1), 4);
          text(ctx, '⌨', (a + b) / 2, 76, c.warn, { align: 'center' });
        }
        // Líneas desde cada paso fijo hasta el frame que lo ejecuta.
        const T = k / fps;
        const n = fixedCount(k);
        for (let i = 0; i < n; i++) {
          const j = Math.floor(T / FIXED + 1e-9) - i;
          const fx = X(j * FIXED);
          if (fx > x1) continue;
          ctx.strokeStyle = isCur ? c.accent : c.border;
          ctx.lineWidth = isCur ? 2 : 1;
          ctx.beginPath();
          ctx.moveTo(fx, 108);
          ctx.lineTo(a + 1, 64);
          ctx.stroke();
        }
      }
      for (let j = 0; j * FIXED <= WINDOW; j++) {
        const fx = X(j * FIXED);
        ctx.fillStyle = j * FIXED <= t ? c.ok : c.muted;
        ctx.beginPath();
        ctx.arc(fx, 112, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Cabezal de reproducción
      const px = X(t);
      ctx.strokeStyle = c.text;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(px, 22); ctx.lineTo(px, 124); ctx.stroke();

      const n = fixedCount(cur);
      const head = L.frame + ' ' + cur + ': ' + (n ? 'FixedUpdate ×' + n + ' → ' : '');
      const tail = 'Update → LateUpdate → Render';
      if (w < 480) {
        // En móvil no cabe en una línea.
        text(ctx, head, x0, 140, c.text, { mono: true });
        text(ctx, tail, x0, 157, c.text, { mono: true });
      } else text(ctx, head + tail, x0, 146, c.text, { mono: true });

      let msg = '';
      if (keyFrame >= 0) {
        const kn = fixedCount(keyFrame);
        msg = (kn === 0 ? L.lost : L.caught.replace('{n}', kn)).replace('{k}', keyFrame);
      }
      out('<span>' + L.frame + ' ' + cur + ' · FixedUpdate: <b>' + n + '</b> ' + L.times + ' · 1 frame = ' + (frameDt * 1000).toFixed(1) + ' ms</span>' + (msg ? '<p>' + msg + '</p>' : ''));
    });
    return () => { stop(); stage.destroy(); };
  }

  /* ---------------------------------------------------------
     2. Time.deltaTime: movimiento independiente de los FPS
     --------------------------------------------------------- */

  function mountDeltaTime(host, lang) {
    const L = {
      es: { without: 'Sin deltaTime', with: 'Con Time.deltaTime', reset: 'Reiniciar', speed: 'velocidad real', laps: 'vueltas' },
      en: { without: 'Without deltaTime', with: 'With Time.deltaTime', reset: 'Reset', speed: 'actual speed', laps: 'laps' }
    }[lang];
    let useDt = false;
    const lanes = [{ fps: 30, x: 0, acc: 0, laps: 0 }, { fps: 144, x: 0, acc: 0, laps: 0 }];
    const ctl = controls(host);
    seg(ctl, [{ v: false, l: L.without }, { v: true, l: L.with }], false, (v) => { useDt = v; reset(); });
    button(ctl, L.reset, reset);
    const stage = makeCanvas(host, 150);
    const out = readout(host);
    const LEN = 10, PER_FRAME = 0.02, PER_SEC = 1.5;
    function reset() { lanes.forEach((l) => { l.x = 0; l.acc = 0; l.laps = 0; }); }

    const stop = loop((dt) => {
      lanes.forEach((l) => {
        l.acc += dt;
        const fdt = 1 / l.fps;
        while (l.acc >= fdt) {
          l.acc -= fdt;
          l.x += useDt ? PER_SEC * fdt : PER_FRAME;
          if (l.x >= LEN) { l.x -= LEN; l.laps++; }
        }
      });
      const c = colors();
      const { ctx, w } = stage;
      ctx.clearRect(0, 0, w, stage.h);
      const x0 = 70, x1 = w - 20;
      lanes.forEach((l, i) => {
        const y = 40 + i * 60;
        text(ctx, l.fps + ' FPS', 12, y, c.text);
        ctx.fillStyle = c.soft;
        roundRect(ctx, x0, y - 14, x1 - x0, 28, 8); ctx.fill();
        const px = x0 + (l.x / LEN) * (x1 - x0 - 24);
        ctx.fillStyle = i ? c.accent : c.warn;
        roundRect(ctx, px, y - 11, 24, 22, 5); ctx.fill();
      });
      const sp = (l) => (useDt ? PER_SEC : PER_FRAME * l.fps).toFixed(2);
      out(code(useDt ? 'transform.Translate(Vector3.right * speed * Time.deltaTime);' : 'transform.Translate(Vector3.right * speed);') +
        '<p>30 FPS → ' + L.speed + ' <b>' + sp(lanes[0]) + '</b> u/s (' + lanes[0].laps + ' ' + L.laps + ') · 144 FPS → <b>' + sp(lanes[1]) + '</b> u/s (' + lanes[1].laps + ' ' + L.laps + ')</p>');
    });
    return () => { stop(); stage.destroy(); };
  }

  /* ---------------------------------------------------------
     3. Tunneling: detección de colisiones Discrete vs Continuous
     --------------------------------------------------------- */

  function mountTunneling(host, lang) {
    const L = {
      es: { speed: 'Velocidad de la bala', hit: '✓ OnCollisionEnter: colisión detectada', miss: '✗ La bala atravesó la pared (tunneling)',
        step: 'Distancia por paso de física', wall: 'grosor de pared + bala' },
      en: { speed: 'Bullet speed', hit: '✓ OnCollisionEnter: collision detected', miss: '✗ The bullet passed through the wall (tunneling)',
        step: 'Distance per physics step', wall: 'wall + bullet thickness' }
    }[lang];
    let mode = 'discrete';
    let speed = 20;
    const R = 0.012, WALL_X = 0.72, WALL_W = 0.012, STEP = 0.02;
    let pos = 0.05, prev = [], state = 'moving', wait = 0, acc = 0;
    const ctl = controls(host);
    seg(ctl, [{ v: 'discrete', l: 'Discrete' }, { v: 'continuous', l: 'Continuous' }], mode, (v) => { mode = v; reset(); });
    slider(ctl, L.speed, 2, 60, 1, speed, (v) => { speed = v; reset(); }, (v) => v + ' u/s');
    const stage = makeCanvas(host, 130);
    const out = readout(host);
    function reset() { pos = 0.05; prev = []; state = 'moving'; wait = 0; acc = 0; }

    const stop = loop((dt) => {
      if (state === 'moving') {
        acc += dt * (10 / speed) / 3; // cámara lenta: cada disparo dura unos 3 s
        while (acc >= STEP && state === 'moving') {
          acc -= STEP;
          const next = pos + speed * STEP / 10; // 10 u = ancho de la escena
          prev.push(pos);
          if (mode === 'continuous' && pos + R <= WALL_X && next + R >= WALL_X) {
            pos = WALL_X - R; state = 'hit';
          } else {
            pos = next;
            if (Math.abs(pos - (WALL_X + WALL_W / 2)) <= R + WALL_W / 2) state = 'hit';
            else if (pos > 1.05) state = 'miss';
          }
        }
      } else {
        wait += dt;
        if (wait > 1.6) reset();
      }
      const c = colors();
      const { ctx, w, h } = stage;
      ctx.clearRect(0, 0, w, h);
      const X = (v) => 10 + v * (w - 20);
      const y = 60;
      ctx.fillStyle = state === 'hit' ? c.ok : c.text;
      ctx.fillRect(X(WALL_X), 18, Math.max(3, WALL_W * (w - 20)), 84);
      prev.forEach((p, i) => {
        ctx.globalAlpha = 0.15 + 0.5 * (i / prev.length);
        ctx.fillStyle = c.accent;
        ctx.beginPath(); ctx.arc(X(p), y, R * (w - 20), 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
      if (mode === 'continuous' && prev.length) {
        ctx.strokeStyle = c.accent; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(X(prev[0]), y); ctx.lineTo(X(Math.min(pos, 1.02)), y); ctx.stroke();
        ctx.setLineDash([]);
      }
      if (pos <= 1.05) {
        ctx.fillStyle = state === 'miss' ? c.bad : c.accent;
        ctx.beginPath(); ctx.arc(X(pos), y, R * (w - 20) + 1, 0, Math.PI * 2); ctx.fill();
      }
      if (state !== 'moving') {
        text(ctx, state === 'hit' ? L.hit : L.miss, w / 2, 118, state === 'hit' ? c.ok : c.bad, { align: 'center' });
      }
      const stepDist = (speed * STEP).toFixed(2), thick = ((WALL_W + 2 * R) * 10).toFixed(2);
      out(L.step + ': <b>' + stepDist + ' u</b> · ' + L.wall + ': <b>' + thick + ' u</b>' +
        (mode === 'discrete' && speed * STEP > (WALL_W + 2 * R) * 10 ? ' → ⚠️ ' + (lang === 'es' ? 'puede saltarse la pared' : 'it can skip the wall') : ''));
    });
    return () => { stop(); stage.destroy(); };
  }

  /* ---------------------------------------------------------
     4. ForceMode: velocidad resultante según el modo y la masa
     --------------------------------------------------------- */

  function mountForceMode(host, lang) {
    const L = {
      es: { mass: 'Masa del Rigidbody', time: 'tiempo (s)', vel: 'velocidad', applied: 'AddForce(10) durante 1 s en FixedUpdate', once: 'AddForce(10) una sola vez' },
      en: { mass: 'Rigidbody mass', time: 'time (s)', vel: 'velocity', applied: 'AddForce(10) for 1 s in FixedUpdate', once: 'AddForce(10) once' }
    }[lang];
    const MODES = [
      { id: 'Force', cont: true, mass: true },
      { id: 'Acceleration', cont: true, mass: false },
      { id: 'Impulse', cont: false, mass: true },
      { id: 'VelocityChange', cont: false, mass: false }
    ];
    let sel = 'Impulse', mass = 2, p = 0;
    const F = 10;
    const ctl = controls(host);
    seg(ctl, MODES.map((m) => ({ v: m.id, l: m.id })), sel, (v) => { sel = v; p = 0; });
    slider(ctl, L.mass, 0.5, 5, 0.5, mass, (v) => { mass = v; p = 0; }, (v) => v + ' kg');
    const stage = makeCanvas(host, (w) => (w < 500 ? 256 : 280));
    const out = readout(host);
    const vAt = (m, t) => {
      const k = m.mass ? F / mass : F;
      if (m.cont) return k * Math.min(t, 1);
      return t >= 0 ? k : 0;
    };
    // Distancia recorrida en t segundos (integral de la velocidad)
    const xAt = (m, t) => vAt(m, 2) * (m.cont ? (t < 1 ? t * t / 2 : t - 0.5) : t);
    const palette = (c) => ({ Force: c.accent, Acceleration: c.warn, Impulse: c.ok, VelocityChange: c.bad });

    const stop = loop((dt) => {
      p += dt;
      if (p > 3) p = 0;
      const c = colors();
      const col = palette(c);
      const { ctx, w, h } = stage;
      ctx.clearRect(0, 0, w, h);
      const x0 = 40, x1 = w - 14, y0 = h - 42, y1 = 74;
      const vmax = Math.max(...MODES.map((m) => vAt(m, 2))) * 1.15;
      const X = (t) => x0 + (t / 2) * (x1 - x0);
      const Y = (v) => y0 - (v / vmax) * (y0 - y1);
      ctx.strokeStyle = c.border; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x0, y0); ctx.lineTo(x1, y0); ctx.stroke();
      for (let s = 0; s <= 2; s += 0.5) text(ctx, String(s), X(s), y0 + 12, c.muted, { align: 'center' });
      text(ctx, L.time, (x0 + x1) / 2, y0 + 30, c.muted, { align: 'center' });
      text(ctx, L.vel, x0 + 4, y1, c.muted);
      const tEnd = Math.min(2, p);
      // Pista: la caja del modo elegido se mueve; las marcas señalan por dónde irían los otros modos
      const box0 = 34, side = 14 + mass * 2.4, floor = 44;
      const PX = (m) => box0 + (xAt(m, tEnd) / Math.max(...MODES.map((k) => xAt(k, 2)))) * (w - 76 - box0);
      ctx.strokeStyle = c.border; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(8, floor); ctx.lineTo(w - 8, floor); ctx.stroke();
      MODES.forEach((m) => {
        if (m.id === sel) return;
        ctx.globalAlpha = 0.45; ctx.fillStyle = col[m.id];
        ctx.fillRect(PX(m) - 1.5, floor - 12, 3, 12);
        ctx.globalAlpha = 1;
      });
      const cur = MODES.find((m) => m.id === sel), bx = PX(cur);
      ctx.fillStyle = col[sel];
      roundRect(ctx, bx - side / 2, floor - side, side, side, 4); ctx.fill();
      if (tEnd < (cur.cont ? 1 : 0.25)) arrow(ctx, bx + side / 2 + 2, floor - side / 2, bx + side / 2 + 26, floor - side / 2, c.text, 3);
      text(ctx, xAt(cur, tEnd).toFixed(1) + ' m', w - 8, floor + 12, col[sel], { align: 'right' });
      MODES.forEach((m) => {
        const active = m.id === sel;
        ctx.strokeStyle = col[m.id];
        ctx.globalAlpha = active ? 1 : 0.25;
        ctx.lineWidth = active ? 3 : 2;
        ctx.beginPath();
        const lim = active ? tEnd : 2;
        for (let i = 0; i <= 100; i++) {
          const tt = (i / 100) * lim;
          const vx = X(tt), vy = Y(vAt(m, tt));
          if (i === 0) ctx.moveTo(vx, Y(0));
          ctx.lineTo(vx, vy);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        if (active) text(ctx, m.id + ': ' + vAt(m, 2).toFixed(1) + ' m/s', x1, Y(vAt(m, 2)) - 10, col[m.id], { align: 'right' });
      });
      const m = MODES.find((x) => x.id === sel);
      const formula = m.mass ? 'Δv = F / m = ' + F + ' / ' + mass + ' = ' + (F / mass).toFixed(1) : 'Δv = ' + F + (lang === 'es' ? ' (ignora la masa)' : ' (ignores mass)');
      out('<b>ForceMode.' + m.id + '</b> · ' + (m.cont ? L.applied : L.once) + '<p>' + code(formula + ' m/s') + '</p>');
    });
    return () => { stop(); stage.destroy(); };
  }

  /* ---------------------------------------------------------
     5. LayerMask: bits, desplazamientos y raycast
     --------------------------------------------------------- */

  function mountLayerMask(host, lang) {
    const L = {
      es: { all: 'Todo (~0)', notPlayer: '~(1 << Player)', enemyGround: 'Enemy | Ground', none: 'Nada (0)', hit: 'El raycast golpea', nohit: 'El raycast no golpea nada', mask: 'Máscara' },
      en: { all: 'All (~0)', notPlayer: '~(1 << Player)', enemyGround: 'Enemy | Ground', none: 'Nothing (0)', hit: 'The raycast hits', nohit: 'The raycast hits nothing', mask: 'Mask' }
    }[lang];
    const NAMES = ['Default', 'TransparentFX', 'Ignore Raycast', '—', 'Water', 'UI', '—', '—', 'Player', 'Enemy', 'Ground', 'Pickup'];
    const BITS = NAMES.length;
    const FULL = (1 << BITS) - 1;
    const OBJECTS = [
      { layer: 8, x: 0.19, label: 'Player' },
      { layer: 11, x: 0.38, label: 'Pickup' },
      { layer: 4, x: 0.57, label: 'Water' },
      { layer: 9, x: 0.75, label: 'Enemy' },
      { layer: 10, x: 0.94, label: 'Ground' }
    ];
    let mask = FULL & ~(1 << 2);
    let ray = 0;

    const bitsWrap = el('div', 'bit-grid');
    host.appendChild(bitsWrap);
    const bitBtns = NAMES.map((n, i) => {
      const b = el('button', 'bit', '<small>' + i + '</small>' + n);
      b.type = 'button';
      b.addEventListener('click', () => { mask ^= (1 << i); ray = 0; sync(); });
      bitsWrap.appendChild(b);
      return b;
    });
    const ctl = controls(host);
    button(ctl, L.all, () => { mask = FULL; ray = 0; sync(); });
    button(ctl, L.notPlayer, () => { mask = FULL & ~(1 << 8); ray = 0; sync(); });
    button(ctl, L.enemyGround, () => { mask = (1 << 9) | (1 << 10); ray = 0; sync(); });
    button(ctl, L.none, () => { mask = 0; ray = 0; sync(); });
    const stage = makeCanvas(host, 120);
    const out = readout(host);

    function expr() {
      if (mask === FULL) return '~0';
      if (mask === 0) return '0';
      const on = [], off = [];
      for (let i = 0; i < BITS; i++) (mask & (1 << i) ? on : off).push(i);
      const nm = (i) => (NAMES[i] === '—' ? i : NAMES[i].replace(' ', ''));
      if (off.length === 1) return '~(1 << ' + nm(off[0]) + ')';
      if (off.length <= 2) return '~(' + off.map((i) => '(1 << ' + nm(i) + ')').join(' | ') + ')';
      return on.map((i) => '(1 << ' + nm(i) + ')').join(' | ');
    }
    function sync() { bitBtns.forEach((b, i) => b.classList.toggle('on', !!(mask & (1 << i)))); }
    sync();

    const stop = loop((dt) => {
      ray = Math.min(1, ray + dt * 0.8);
      const c = colors();
      const { ctx, w, h } = stage;
      ctx.clearRect(0, 0, w, h);
      const X = (v) => 16 + v * (w - 32);
      const y = 52;
      // El rayo sale de la cámara, detrás del Player: en 3D un raycast no detecta el collider en el que se origina.
      const rx0 = X(0) + 4;
      const hitObj = OBJECTS.filter((o) => mask & (1 << o.layer)).sort((a, b) => a.x - b.x)[0];
      const rx1 = hitObj ? X(hitObj.x) - 14 : w - 4;
      const cur = rx0 + (rx1 - rx0) * ray;
      OBJECTS.forEach((o) => {
        const inMask = !!(mask & (1 << o.layer));
        const isHit = hitObj === o && ray >= 1;
        ctx.fillStyle = isHit ? c.bad : (inMask ? c.accent : c.soft);
        ctx.strokeStyle = c.border;
        roundRect(ctx, X(o.x) - 14, y - 22, 28, 44, 6); ctx.fill(); ctx.stroke();
        text(ctx, o.label, X(o.x), y + 36, inMask ? c.text : c.muted, { align: 'center' });
        text(ctx, String(o.layer), X(o.x), y, inMask || isHit ? '#fff' : c.muted, { align: 'center' });
      });
      ctx.strokeStyle = c.warn; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(rx0, y); ctx.lineTo(cur, y); ctx.stroke();
      if (hitObj && ray >= 1) { ctx.fillStyle = c.warn; ctx.beginPath(); ctx.arc(rx1, y, 5, 0, Math.PI * 2); ctx.fill(); }
      // Cámara en tercera persona
      ctx.fillStyle = c.text;
      roundRect(ctx, 3, y - 7, 13, 14, 3); ctx.fill();
      ctx.beginPath(); ctx.moveTo(15, y); ctx.lineTo(21, y - 6); ctx.lineTo(21, y + 6); ctx.closePath(); ctx.fill();
      const bin = (mask >>> 0).toString(2).padStart(BITS, '0');
      out(L.mask + ': ' + code('int mask = ' + expr() + ';') + ' = <b>' + (mask === FULL ? -1 : mask) + '</b> ' + code(bin) +
        '<p>' + (hitObj ? L.hit + ' <b>' + hitObj.label + '</b> (layer ' + hitObj.layer + ')' : L.nohit) + '</p>');
    });
    return () => { stop(); stage.destroy(); };
  }

  /* ---------------------------------------------------------
     6. Object pooling vs Instantiate/Destroy
     --------------------------------------------------------- */

  function mountPooling(host, lang) {
    const L = {
      es: { rate: 'Disparos por segundo', naive: 'Instantiate / Destroy', pool: 'ObjectPool<T>', inst: 'Instantiate', destroy: 'Destroy', gets: 'Get/Release', created: 'creados', garbage: 'basura', frame: 'tiempo de frame', spike: 'GC spike' },
      en: { rate: 'Shots per second', naive: 'Instantiate / Destroy', pool: 'ObjectPool<T>', inst: 'Instantiate', destroy: 'Destroy', gets: 'Get/Release', created: 'created', garbage: 'garbage', frame: 'frame time', spike: 'GC spike' }
    }[lang];
    let rate = 10;
    const sides = [makeSide(false), makeSide(true)];
    function makeSide(pooled) {
      return { pooled, bullets: [], free: 0, created: 0, inst: 0, destroyed: 0, gets: 0, garbage: 0, flash: 0, samples: new Array(90).fill(6), acc: 0 };
    }
    const ctl = controls(host);
    slider(ctl, L.rate, 2, 30, 1, rate, (v) => { rate = v; });
    const stage = makeCanvas(host, (w) => (w < 560 ? 300 : 200));
    const out = readout(host);

    const stop = loop((dt) => {
      const c = colors();
      const { ctx, w, h } = stage;
      ctx.clearRect(0, 0, w, h);
      const vertical = w < 560;
      sides.forEach((s, i) => {
        let cost = 6 + Math.random() * 0.6;
        s.acc += dt;
        while (s.acc >= 1 / rate) {
          s.acc -= 1 / rate;
          if (s.pooled) {
            if (s.free > 0) s.free--; else { s.created++; cost += 1.2; }
            s.gets++;
          } else {
            s.inst++; s.garbage += 1; cost += 1.2;
          }
          s.bullets.push(0);
        }
        s.bullets = s.bullets.map((b) => b + dt * 0.9).filter((b) => {
          if (b < 1) return true;
          if (s.pooled) s.free++; else { s.destroyed++; s.garbage += 1; }
          return false;
        });
        if (!s.pooled && s.garbage >= 60) { s.garbage = 0; s.flash = 0.4; cost += 28; }
        s.flash = Math.max(0, s.flash - dt);
        s.samples.push(cost); s.samples.shift();

        const bx = vertical ? 10 : 10 + i * (w / 2), by = vertical ? 10 + i * (h / 2) : 10;
        const bw = vertical ? w - 20 : w / 2 - 20, bh = vertical ? h / 2 - 20 : h - 20;
        ctx.fillStyle = s.flash > 0 ? c.badSoft : c.soft;
        roundRect(ctx, bx, by, bw, bh, 10); ctx.fill();
        text(ctx, s.pooled ? L.pool : L.naive, bx + 10, by + 14, c.text, { mono: true });
        // Balas
        const laneY = by + 42;
        s.bullets.forEach((b) => {
          ctx.fillStyle = s.pooled ? c.ok : c.accent;
          ctx.beginPath(); ctx.arc(bx + 20 + b * (bw - 40), laneY, 5, 0, Math.PI * 2); ctx.fill();
        });
        // Pool de objetos inactivos o medidor de basura
        if (s.pooled) {
          for (let k = 0; k < Math.min(s.free, 24); k++) {
            ctx.fillStyle = c.border;
            ctx.fillRect(bx + 10 + k * 10, laneY + 18, 7, 7);
          }
        } else {
          ctx.fillStyle = c.border; ctx.fillRect(bx + 10, laneY + 18, bw - 20, 7);
          ctx.fillStyle = c.warn; ctx.fillRect(bx + 10, laneY + 18, (bw - 20) * (s.garbage / 60), 7);
          text(ctx, L.garbage, bx + bw - 10, laneY + 34, c.muted, { align: 'right' });
          if (s.flash > 0) text(ctx, L.spike + '!', bx + bw - 10, by + 14, c.bad, { align: 'right' });
        }
        // Gráfica de tiempo de frame
        const gy = by + bh - 10, gh = bh - 90;
        ctx.strokeStyle = s.pooled ? c.ok : c.accent; ctx.lineWidth = 1.5;
        ctx.beginPath();
        s.samples.forEach((v, k) => {
          const x = bx + 10 + (k / (s.samples.length - 1)) * (bw - 20);
          const y = gy - Math.min(1, v / 40) * gh;
          if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        });
        ctx.stroke();
        text(ctx, L.frame, bx + 10, gy - gh - 4, c.muted);
      });
      const a = sides[0], b = sides[1];
      const msg = (i, d, g, n) => '<b>' + L.naive + '</b>: ' + L.inst + ' ' + i + ' · ' + L.destroy + ' ' + d +
        '<br><b>' + L.pool + '</b>: ' + L.gets + ' ' + g + ' · ' + L.created + ' ' + n;
      out(msg(a.inst, a.destroyed, b.gets, b.created), [msg(9999, 9999, 9999, 99)]);
    }, { perFrame: true });
    return () => { stop(); stage.destroy(); };
  }

  /* ---------------------------------------------------------
     7. Animator: Has Exit Time y triggers
     --------------------------------------------------------- */

  function mountExitTime(host, lang) {
    const L = {
      es: { on: 'Has Exit Time: ON', off: 'Has Exit Time: OFF', trigger: 'SetTrigger("Attack")', stun: 'Aturdir (estado Stun)', reset: 'ResetTrigger("Attack")',
        pending: 'activo, esperando una transición que lo consuma', delay: 'Retraso desde SetTrigger', idle: 'Idle (en bucle)', attack: 'Attack', stunS: 'Stun (sin transición a Attack)', exit: 'Exit Time 0.9',
        inStun: 'En Stun ninguna transición usa <code>Attack</code>: el trigger se queda activo.', late: '⚠️ El trigger seguía activo desde el Stun y se consumió al volver a Idle: ataque "fantasma". Llama a <code>ResetTrigger</code> si ya no lo quieres.',
        cleared: '<code>ResetTrigger</code> limpió el trigger: no habrá ataque fantasma.' },
      en: { on: 'Has Exit Time: ON', off: 'Has Exit Time: OFF', trigger: 'SetTrigger("Attack")', stun: 'Stun (Stun state)', reset: 'ResetTrigger("Attack")',
        pending: 'set, waiting for a transition to consume it', delay: 'Delay since SetTrigger', idle: 'Idle (looping)', attack: 'Attack', stunS: 'Stun (no transition to Attack)', exit: 'Exit Time 0.9',
        inStun: 'No transition in Stun uses <code>Attack</code>: the trigger stays set.', late: '⚠️ The trigger was still set from the Stun and was consumed back in Idle: a "ghost" attack. Call <code>ResetTrigger</code> if you no longer want it.',
        cleared: '<code>ResetTrigger</code> cleared the trigger: no ghost attack.' }
    }[lang];
    const IDLE = 1.5, ATTACK = 0.8, EXIT = 0.9, STUN = 2.2;
    let exitTime = true, state = 'idle', tIdle = 0, tAtk = 0, tStun = 0, trig = false, trigAt = 0, now = 0, lastDelay = null;
    let trigInStun = false, note = '';
    const ctl = controls(host);
    seg(ctl, [{ v: true, l: L.on }, { v: false, l: L.off }], true, (v) => { exitTime = v; });
    button(ctl, L.trigger, () => { trig = true; trigAt = now; trigInStun = state === 'stun'; note = trigInStun ? L.inStun : ''; }, true);
    button(ctl, L.stun, () => { if (state !== 'attack') { state = 'stun'; tStun = 0; note = trig ? L.inStun : ''; trigInStun = trig; } });
    button(ctl, L.reset, () => { if (trig) note = L.cleared; trig = false; trigInStun = false; });
    const stage = makeCanvas(host, 200);
    const out = readout(host);

    const stop = loop((dt) => {
      now += dt;
      if (state === 'idle') {
        const prevN = (tIdle % IDLE) / IDLE;
        tIdle += dt;
        const n = (tIdle % IDLE) / IDLE;
        const crossed = (prevN < EXIT && n >= EXIT) || (n < prevN && prevN < EXIT);
        if (trig && (!exitTime || crossed)) {
          trig = false; state = 'attack'; tAtk = 0; lastDelay = now - trigAt;
          note = trigInStun ? L.late : ''; trigInStun = false;
        }
      } else if (state === 'attack') {
        tAtk += dt;
        if (tAtk >= ATTACK) { state = 'idle'; tIdle = 0; }
      } else {
        tStun += dt;
        if (tStun >= STUN) { state = 'idle'; tIdle = 0; }
      }
      const c = colors();
      const { ctx, w } = stage;
      ctx.clearRect(0, 0, w, stage.h);
      const bw = Math.min(150, w * 0.36);
      const drawState = (x, y, label, active, progress, color) => {
        ctx.fillStyle = active ? (color || c.accent) : c.soft;
        roundRect(ctx, x, y, bw, 46, 10); ctx.fill();
        text(ctx, label, x + bw / 2, y + 16, active ? '#fff' : c.text, { align: 'center' });
        ctx.fillStyle = active ? 'rgba(255,255,255,.35)' : c.border;
        ctx.fillRect(x + 10, y + 32, bw - 20, 5);
        ctx.fillStyle = active ? '#fff' : c.muted;
        ctx.fillRect(x + 10, y + 32, (bw - 20) * progress, 5);
      };
      const xA = 14, xB = w - bw - 14, xS = (w - bw) / 2;
      drawState(xA, 20, L.idle, state === 'idle', (tIdle % IDLE) / IDLE);
      drawState(xB, 20, L.attack, state === 'attack', state === 'attack' ? tAtk / ATTACK : 0);
      drawState(xS, 112, w < 420 ? 'Stun' : L.stunS, state === 'stun', state === 'stun' ? tStun / STUN : 0, c.warn);
      if (exitTime) {
        ctx.fillStyle = c.warn;
        ctx.fillRect(xA + 10 + (bw - 20) * EXIT - 1, 48, 2, 13);
        text(ctx, L.exit, xA + 10 + (bw - 20) * EXIT, 74, c.warn, { align: 'center' });
      }
      ctx.strokeStyle = trig && state === 'idle' ? c.warn : c.border; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(xA + bw + 6, 43); ctx.lineTo(xB - 10, 43); ctx.stroke();
      ctx.fillStyle = trig && state === 'idle' ? c.warn : c.border;
      ctx.beginPath(); ctx.moveTo(xB - 4, 43); ctx.lineTo(xB - 12, 38); ctx.lineTo(xB - 12, 48); ctx.fill();
      // Stun vuelve a Idle (sin transición hacia Attack)
      ctx.strokeStyle = c.border; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(xS, 135); ctx.lineTo(xA + bw / 2, 135); ctx.lineTo(xA + bw / 2, 70); ctx.stroke();
      ctx.setLineDash([]);
      // Indicador del trigger
      ctx.fillStyle = trig ? c.warn : c.soft;
      ctx.beginPath(); ctx.arc(22, 182, 8, 0, Math.PI * 2); ctx.fill();
      text(ctx, 'Attack (trigger)' + (trig ? (w < 420 ? ' ●' : ' — ' + L.pending) : ''), 38, 182, trig ? c.warn : c.muted);
      out(L.delay + ': <b>' + (lastDelay === null ? '—' : Math.round(lastDelay * 1000) + ' ms') + '</b>' + (note ? '<p>' + note + '</p>' : ''));
    });
    return () => { stop(); stage.destroy(); };
  }

  /* ---------------------------------------------------------
     8. NavMesh: pathfinding, obstáculos con Carve y costes de área
     --------------------------------------------------------- */

  function mountNavMesh(host, lang) {
    const L = {
      es: { doorOpen: 'Puerta abierta', doorClosed: 'Puerta cerrada (Carve)', swamp: 'Pantano', cost1: 'coste 1', cost5: 'coste 5', blocked: 'Not Walkable', tap: 'Toca una celda para mover el destino.', len: 'Longitud', cost: 'coste total', snapped: 'El destino (rojo) está fuera de la NavMesh: el agente va al <b>punto válido más cercano</b> (verde). Si no hubiera ninguno cerca, <code>SetDestination</code> devolvería <code>false</code>.' },
      en: { doorOpen: 'Door open', doorClosed: 'Door closed (Carve)', swamp: 'Swamp', cost1: 'cost 1', cost5: 'cost 5', blocked: 'Not Walkable', tap: 'Tap a cell to move the destination.', len: 'Length', cost: 'total cost', snapped: 'The destination (red) is off the NavMesh: the agent goes to the <b>closest valid point</b> (green). If there were none nearby, <code>SetDestination</code> would return <code>false</code>.' }
    }[lang];
    const COLS = 16, ROWS = 10;
    let doorOpen = true, swampCost = 5;
    let start = { x: 1, y: 5 }, wanted = { x: 14, y: 5 }, goal = wanted; // wanted: celda pedida; goal: punto válido de la malla
    const wall = (x, y) => x === 7 && !(y === 0) && !(y === 4 || y === 5);
    const door = (x, y) => x === 7 && (y === 4 || y === 5);
    const swamp = (x, y) => x >= 10 && x <= 12 && y >= 2 && y <= 8;
    function cellCost(x, y) {
      if (wall(x, y)) return Infinity;
      if (door(x, y) && !doorOpen) return Infinity;
      if (swamp(x, y)) return swampCost;
      return 1;
    }
    // Celda transitable más cercana (como hace SetDestination con un destino fuera de la malla).
    function nearest(p) {
      if (cellCost(p.x, p.y) !== Infinity) return p;
      let best = p, bd = Infinity;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const d = Math.hypot(x - p.x, y - p.y);
        if (d < bd && cellCost(x, y) !== Infinity) { bd = d; best = { x, y }; }
      }
      return best;
    }
    // La fila 0 siempre está libre, así que entre dos celdas transitables siempre hay ruta.
    function astar() {
      const key = (x, y) => y * COLS + x;
      const g = new Map([[key(start.x, start.y), 0]]);
      const from = new Map();
      const open = [{ x: start.x, y: start.y, f: 0 }];
      const hfn = (x, y) => Math.hypot(goal.x - x, goal.y - y);
      const closed = new Set();
      while (open.length) {
        open.sort((a, b) => a.f - b.f);
        const cur = open.shift();
        const k = key(cur.x, cur.y);
        if (closed.has(k)) continue;
        closed.add(k);
        if (cur.x === goal.x && cur.y === goal.y) {
          const path = [{ x: cur.x, y: cur.y }];
          let kk = k;
          while (from.has(kk)) { kk = from.get(kk); path.unshift({ x: kk % COLS, y: Math.floor(kk / COLS) }); }
          return { path, cost: g.get(k) };
        }
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          if (!dx && !dy) continue;
          const nx = cur.x + dx, ny = cur.y + dy;
          if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
          const cc = cellCost(nx, ny);
          if (cc === Infinity) continue;
          if (dx && dy && (cellCost(cur.x + dx, cur.y) === Infinity || cellCost(cur.x, cur.y + dy) === Infinity)) continue;
          const ng = g.get(k) + cc * (dx && dy ? Math.SQRT2 : 1);
          const nk = key(nx, ny);
          if (!g.has(nk) || ng < g.get(nk)) {
            g.set(nk, ng); from.set(nk, k);
            open.push({ x: nx, y: ny, f: ng + hfn(nx, ny) });
          }
        }
      }
      return null;
    }
    let result = astar(), agentT = 0;
    function replan() {
      // El agente replanifica desde su posición actual (celda más cercana).
      const i = Math.max(0, Math.min(result.path.length - 1, Math.floor(agentT)));
      start = nearest(result.path[i]);
      goal = nearest(wanted);
      result = astar();
      agentT = 0;
    }
    const ctl = controls(host);
    seg(ctl, [{ v: true, l: L.doorOpen }, { v: false, l: L.doorClosed }], true, (v) => { doorOpen = v; replan(); });
    seg(ctl, [{ v: 1, l: L.swamp + ' · ' + L.cost1 }, { v: 5, l: L.cost5 }, { v: Infinity, l: L.blocked }], 5, (v) => { swampCost = v; replan(); });
    let geo = { cell: 20, ox: 0, oy: 0 };
    const stage = makeCanvas(host, (w) => Math.round(Math.min(w, 720) / COLS * ROWS) + 4, (px, py) => {
      const x = Math.floor((px - geo.ox) / geo.cell), y = Math.floor((py - geo.oy) / geo.cell);
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
      wanted = { x, y };
      replan();
    });
    const out = readout(host);

    const stop = loop((dt) => {
      const c = colors();
      const { ctx, w, h } = stage;
      ctx.clearRect(0, 0, w, h);
      const cell = Math.floor(Math.min(w / COLS, (h - 4) / ROWS));
      geo = { cell, ox: Math.floor((w - cell * COLS) / 2), oy: 2 };
      const cx = (x) => geo.ox + x * cell, cy = (y) => geo.oy + y * cell;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        let fill = c.soft;
        if (swamp(x, y)) fill = swampCost === Infinity ? c.border : c.warnSoft;
        if (wall(x, y)) fill = c.text;
        if (door(x, y)) fill = doorOpen ? c.okSoft : c.bad;
        ctx.fillStyle = fill;
        ctx.fillRect(cx(x) + 1, cy(y) + 1, cell - 2, cell - 2);
      }
      ctx.strokeStyle = c.accent; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.beginPath();
      result.path.forEach((p, i) => { const X = cx(p.x) + cell / 2, Y = cy(p.y) + cell / 2; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
      ctx.stroke();
      agentT = Math.min(result.path.length - 1, agentT + dt * 4);
      const i = Math.floor(agentT), f = agentT - i;
      const a = result.path[i], b = result.path[Math.min(i + 1, result.path.length - 1)];
      const ax = cx(a.x + (b.x - a.x) * f) + cell / 2, ay = cy(a.y + (b.y - a.y) * f) + cell / 2;
      ctx.fillStyle = c.accent;
      ctx.beginPath(); ctx.arc(ax, ay, cell * 0.35, 0, Math.PI * 2); ctx.fill();
      if (agentT >= result.path.length - 1) { start = { x: goal.x, y: goal.y }; }
      const off = goal !== wanted;
      if (off) {
        ctx.strokeStyle = c.bad; ctx.lineWidth = 2; ctx.setLineDash([3, 3]);
        ctx.strokeRect(cx(wanted.x) + 2, cy(wanted.y) + 2, cell - 4, cell - 4);
        ctx.beginPath(); ctx.moveTo(cx(wanted.x) + cell / 2, cy(wanted.y) + cell / 2); ctx.lineTo(cx(goal.x) + cell / 2, cy(goal.y) + cell / 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = c.ok; ctx.lineWidth = 3;
      ctx.strokeRect(cx(goal.x) + 3, cy(goal.y) + 3, cell - 6, cell - 6);
      out(L.tap + '<p>' + L.len + ': <b>' + (result.path.length - 1) + '</b> · ' + L.cost + ': <b>' + result.cost.toFixed(1) + '</b></p>' +
        (off ? '<p>⚠️ ' + L.snapped + '</p>' : ''));
    });
    return () => { stop(); stage.destroy(); };
  }

  /* ---------------------------------------------------------
     9. material vs sharedMaterial vs MaterialPropertyBlock
     --------------------------------------------------------- */

  function mountMaterials(host, lang) {
    const L = {
      es: { tap: 'Toca un enemigo para seleccionarlo.', mat: '.material = rojo', shared: '.sharedMaterial = azul', mpb: 'PropertyBlock = verde', reset: 'Reiniciar', inMem: 'Materiales en memoria', assetChanged: '⚠️ El asset compartido cambió (en el Editor el cambio queda guardado).', batch: 'Con property block: el objeto deja de ser compatible con el SRP Batcher.' },
      en: { tap: 'Tap an enemy to select it.', mat: '.material = red', shared: '.sharedMaterial = blue', mpb: 'PropertyBlock = green', reset: 'Reset', inMem: 'Materials in memory', assetChanged: '⚠️ The shared asset changed (in the Editor the change is saved).', batch: 'With a property block: the object is no longer SRP Batcher compatible.' }
    }[lang];
    const N = 5;
    let shared, enemies, selected, sharedChanged;
    function reset() {
      shared = '#9aa4b8';
      enemies = Array.from({ length: N }, () => ({ instance: null, block: null, shown: '#9aa4b8' }));
      selected = 2; sharedChanged = false;
    }
    reset();
    const ctl = controls(host);
    button(ctl, L.mat, () => { enemies[selected].instance = '#ef4444'; });
    button(ctl, L.shared, () => { shared = '#3d6bff'; sharedChanged = true; });
    button(ctl, L.mpb, () => { enemies[selected].block = '#16a34a'; });
    button(ctl, L.reset, reset);
    let geo = { gap: 60, x0: 30 };
    const stage = makeCanvas(host, 150, (px) => {
      const i = Math.round((px - geo.x0) / geo.gap);
      if (i >= 0 && i < N) selected = i;
    });
    const out = readout(host);
    const mix = (a, b, t) => {
      const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
      const ch = (s) => [(s >> 16) & 255, (s >> 8) & 255, s & 255];
      const ca = ch(pa), cb = ch(pb);
      return '#' + ca.map((v, i) => Math.round(v + (cb[i] - v) * t).toString(16).padStart(2, '0')).join('');
    };

    const stop = loop((dt) => {
      const c = colors();
      const { ctx, w, h } = stage;
      ctx.clearRect(0, 0, w, h);
      geo = { gap: (w - 60) / (N - 1), x0: 30 };
      enemies.forEach((e, i) => {
        const target = e.block || e.instance || shared;
        e.shown = mix(e.shown, target, Math.min(1, dt * 8));
        const x = geo.x0 + i * geo.gap, y = 56;
        if (i === selected) {
          ctx.strokeStyle = c.warn; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = e.shown;
        ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill();
        const tag = e.instance ? 'Instance' : 'Shared';
        text(ctx, tag, x, 96, e.instance ? c.bad : c.muted, { align: 'center' });
        if (e.block) text(ctx, 'MPB', x, 112, c.ok, { align: 'center' });
      });
      const inst = enemies.filter((e) => e.instance).length;
      const blocks = enemies.filter((e) => e.block).length;
      out(L.tap + '<p>' + L.inMem + ': <b>' + (1 + inst) + '</b> (1 shared + ' + inst + ' instance)</p>' +
        (sharedChanged ? '<p>' + L.assetChanged + '</p>' : '') + (blocks ? '<p>' + L.batch + '</p>' : ''));
    });
    return () => { stop(); stage.destroy(); };
  }

  /* ---------------------------------------------------------
     10. Time.timeScale: qué se detiene al pausar
     --------------------------------------------------------- */

  function mountTimeScale(host, lang) {
    const L = {
      es: { ts: 'Time.timeScale', scaled: 'Update + deltaTime', unscaled: 'Update + unscaledDeltaTime', physics: 'FixedUpdate (física)', animN: 'Animator · Normal', animU: 'Animator · Unscaled Time', wfs: 'WaitForSeconds(1)', wfsr: 'WaitForSecondsRealtime(1)', updates: 'Llamadas a Update', fixedCalls: 'Llamadas a FixedUpdate' },
      en: { ts: 'Time.timeScale', scaled: 'Update + deltaTime', unscaled: 'Update + unscaledDeltaTime', physics: 'FixedUpdate (physics)', animN: 'Animator · Normal', animU: 'Animator · Unscaled Time', wfs: 'WaitForSeconds(1)', wfsr: 'WaitForSecondsRealtime(1)', updates: 'Update calls', fixedCalls: 'FixedUpdate calls' }
    }[lang];
    let ts = 1;
    const s = { animN: 0, animU: 0, a: 0, b: 0, ballY: 0, ballV: 0, fixedAcc: 0, wfs: 0, wfsAcc: 0, wfsr: 0, wfsrAcc: 0, updates: 0, fixed: 0 };
    const ctl = controls(host);
    const sl = slider(ctl, L.ts, 0, 2, 0.1, ts, (v) => { ts = v; }, (v) => v.toFixed(1));
    const quick = el('div', 'seg-btns');
    [0, 0.5, 1, 2].forEach((v) => {
      const b = el('button', '', String(v));
      b.type = 'button';
      b.addEventListener('click', () => { ts = v; sl.value = v; sl.dispatchEvent(new Event('input')); });
      quick.appendChild(b);
    });
    ctl.appendChild(quick);
    const stage = makeCanvas(host, (w) => (w < 520 ? 390 : 282));
    const out = readout(host);

    const stop = loop((dt) => {
      const sdt = dt * ts;
      s.updates++;
      s.animN = (s.animN + sdt * 0.8) % 1;
      s.animU = (s.animU + dt * 0.8) % 1;
      s.a = (s.a + sdt * 0.4) % 1;
      s.b = (s.b + dt * 0.4) % 1;
      s.fixedAcc += sdt;
      while (s.fixedAcc >= 0.02) {
        s.fixedAcc -= 0.02; s.fixed++;
        s.ballV += 9.8 * 0.02; s.ballY += s.ballV * 0.02;
        if (s.ballY >= 1) { s.ballY = 1; s.ballV = -Math.abs(s.ballV) * 0.92; if (Math.abs(s.ballV) < 1.2) s.ballV = -4.2; }
      }
      s.wfsAcc += sdt; if (s.wfsAcc >= 1) { s.wfsAcc -= 1; s.wfs++; }
      s.wfsrAcc += dt; if (s.wfsrAcc >= 1) { s.wfsrAcc -= 1; s.wfsr++; }

      const c = colors();
      const { ctx, w, h } = stage;
      ctx.clearRect(0, 0, w, h);
      // En pantallas estrechas cada fila pone la etiqueta encima de su pista.
      const narrow = w < 520;
      const lx = 12, tx = narrow ? 12 : Math.min(210, w * 0.45), tw = w - tx - 14;
      const LH = narrow ? 16 : 0;
      let y = narrow ? 14 : 22;
      const rowAt = (label, hgt) => {
        const cy = narrow ? y + LH + hgt / 2 - 4 : y + (hgt - 22) / 2;
        text(ctx, label, lx, narrow ? y : cy, c.text, { mono: true });
        y += LH + hgt + (narrow ? 6 : 12);
        return cy;
      };
      const track = (cy, v, color) => {
        ctx.fillStyle = c.soft; roundRect(ctx, tx, cy - 9, tw, 18, 9); ctx.fill();
        ctx.fillStyle = color; ctx.beginPath(); ctx.arc(tx + 9 + v * (tw - 18), cy, 7, 0, Math.PI * 2); ctx.fill();
      };
      track(rowAt(L.scaled, 22), s.a, ts === 0 ? c.muted : c.accent);
      track(rowAt(L.unscaled, 22), s.b, c.ok);
      const py = rowAt(L.physics, 44);
      ctx.fillStyle = c.soft; roundRect(ctx, tx, py - 22, tw, 44, 8); ctx.fill();
      ctx.fillStyle = ts === 0 ? c.muted : c.warn;
      ctx.beginPath(); ctx.arc(tx + tw / 2, py - 16 + s.ballY * 30, 6, 0, Math.PI * 2); ctx.fill();
      // Botón de menú animado por un Animator (pulso): Normal usa deltaTime, Unscaled Time usa el tiempo real.
      const pulse = (cy, phase, color) => {
        const r = 6 + 4 * Math.sin(phase * Math.PI * 2);
        ctx.fillStyle = c.soft; roundRect(ctx, tx, cy - 11, 64, 22, 7); ctx.fill();
        ctx.fillStyle = color; roundRect(ctx, tx + 32 - r * 2.4, cy - r, r * 4.8, r * 2, 5); ctx.fill();
        text(ctx, 'Play', tx + 76, cy, c.muted);
      };
      pulse(rowAt(L.animN, 22), s.animN, ts === 0 ? c.muted : c.accent);
      pulse(rowAt(L.animU, 22), s.animU, c.ok);
      text(ctx, '⏱ ' + s.wfs, tx, rowAt(L.wfs, 18), ts === 0 ? c.muted : c.accent, { mono: true });
      text(ctx, '⏱ ' + s.wfsr, tx, rowAt(L.wfsr, 18), c.ok, { mono: true });
      text(ctx, 'Time.deltaTime = ' + (sdt).toFixed(4), lx, y + 2, c.muted, { mono: true });
      out(L.updates + ': <b>' + s.updates + '</b> · ' + L.fixedCalls + ': <b>' + s.fixed + '</b>' +
        (ts === 0 ? '<p>' + (lang === 'es'
          ? 'Con <code>timeScale = 0</code>: Update sigue corriendo, FixedUpdate y <code>WaitForSeconds</code> se congelan, lo <i>unscaled</i> continúa. El menú con Animator en <b>Normal</b> se queda quieto; en <b>Unscaled Time</b> sigue animándose.'
          : 'With <code>timeScale = 0</code>: Update keeps running, FixedUpdate and <code>WaitForSeconds</code> freeze, <i>unscaled</i> keeps going. The menu with its Animator on <b>Normal</b> freezes; on <b>Unscaled Time</b> it keeps animating.') + '</p>' : ''));
    });
    return () => { stop(); stage.destroy(); };
  }

  /* ---------------------------------------------------------
     Catálogo
     --------------------------------------------------------- */

  UCP.concepts = [
    {
      id: 'ciclo-de-vida', questions: ['core-01', 'core-06'], domain: 'team', practice: { d: 'team', t: 'Ciclo de vida' }, icon: '🔁', mount: mountLifecycle,
      text: {
        es: {
          title: 'Bucle de frames: Update vs FixedUpdate',
          summary: 'Unity dibuja un frame tras otro a la velocidad que puede (FPS variables), pero la física avanza en pasos fijos de 0,02 s. Por eso, en un frame, `FixedUpdate` puede ejecutarse 0, 1 o varias veces. Cambia los FPS y pulsa la tecla para ver por qué el input de un solo frame se pierde si lo lees en `FixedUpdate`.',
          points: ['Orden de inicio: `Awake` → `OnEnable` → `Start`.', 'En cada frame: `FixedUpdate` (0..n veces) → `Update` → `LateUpdate` → render.', 'A FPS altos hay frames **sin** `FixedUpdate`; a FPS bajos hay frames con **varios**.', 'Input de un frame (`GetKeyDown`, `WasPressedThisFrame`) en `Update`; fuerzas en `FixedUpdate`.']
        },
        en: {
          title: 'Frame loop: Update vs FixedUpdate',
          summary: 'Unity renders frames as fast as it can (variable FPS), but physics advances in fixed 0.02 s steps. So in a given frame, `FixedUpdate` can run 0, 1 or several times. Change the FPS and press the key to see why one-frame input is lost if you read it in `FixedUpdate`.',
          points: ['Startup order: `Awake` → `OnEnable` → `Start`.', 'Every frame: `FixedUpdate` (0..n times) → `Update` → `LateUpdate` → render.', 'At high FPS some frames have **no** `FixedUpdate`; at low FPS some frames have **several**.', 'One-frame input (`GetKeyDown`, `WasPressedThisFrame`) goes in `Update`; forces go in `FixedUpdate`.']
        }
      }
    },
    {
      id: 'delta-time', questions: ['core-09'], domain: 'core', practice: { d: 'core', t: 'Movimiento' }, icon: '⏩', mount: mountDeltaTime,
      text: {
        es: {
          title: 'Time.deltaTime: movimiento independiente de los FPS',
          summary: 'Si mueves algo una cantidad fija por frame, se mueve más rápido cuantos más FPS haya. Multiplicar por `Time.deltaTime` (segundos desde el frame anterior) convierte la velocidad en unidades por segundo. Compara los dos carriles con y sin deltaTime.',
          points: ['Sin deltaTime: velocidad real = valor × FPS.', 'Con deltaTime: misma velocidad en cualquier equipo.', 'En `FixedUpdate`, `Time.deltaTime` devuelve `fixedDeltaTime` automáticamente.', 'Limitar los FPS no es la solución: el problema es la unidad de la velocidad.']
        },
        en: {
          title: 'Time.deltaTime: FPS-independent movement',
          summary: 'If you move something a fixed amount per frame, it moves faster the higher the FPS. Multiplying by `Time.deltaTime` (seconds since the previous frame) turns speed into units per second. Compare both lanes with and without deltaTime.',
          points: ['Without deltaTime: actual speed = value × FPS.', 'With deltaTime: the same speed on any machine.', 'Inside `FixedUpdate`, `Time.deltaTime` returns `fixedDeltaTime` automatically.', 'Capping FPS is not the fix: the problem is the unit of the speed.']
        }
      }
    },
    {
      id: 'tunneling', questions: ['core-03'], domain: 'core', practice: { d: 'core', t: 'Física' }, icon: '💥', mount: mountTunneling,
      text: {
        es: {
          title: 'Tunneling: Discrete vs Continuous',
          summary: 'Con detección **Discrete**, la física solo comprueba la posición en cada paso. Si un objeto rápido avanza más que el grosor de la pared en un paso, puede estar antes de la pared en un paso y después en el siguiente, sin tocarla nunca. **Continuous** comprueba el recorrido entre pasos. Sube la velocidad y compara.',
          points: ['Problema: objetos rápidos y paredes finas.', 'Solución: Collision Detection `Continuous`, `Continuous Dynamic` o `Continuous Speculative`.', 'Alternativa: un raycast entre la posición anterior y la actual.', 'Continuous cuesta más CPU: úsalo solo en objetos que lo necesiten.']
        },
        en: {
          title: 'Tunneling: Discrete vs Continuous',
          summary: 'With **Discrete** detection, physics only checks the position at each step. If a fast object moves more than the wall thickness in one step, it can be before the wall on one step and past it on the next, never touching it. **Continuous** checks the path between steps. Increase the speed and compare.',
          points: ['Problem: fast objects and thin walls.', 'Fix: Collision Detection `Continuous`, `Continuous Dynamic` or `Continuous Speculative`.', 'Alternative: a raycast between the previous and current position.', 'Continuous costs more CPU: use it only on objects that need it.']
        }
      }
    },
    {
      id: 'force-mode', questions: ['core-12'], domain: 'core', practice: { d: 'core', t: 'Física' }, icon: '🚀', mount: mountForceMode,
      text: {
        es: {
          title: 'ForceMode: Force, Acceleration, Impulse, VelocityChange',
          summary: 'Los cuatro modos de `AddForce` se diferencian en dos cosas: si son **continuos** (pensados para aplicarse en cada `FixedUpdate`) o **instantáneos**, y si **tienen en cuenta la masa**. Cambia la masa y observa qué curvas cambian.',
          points: ['`Force`: continuo, usa la masa (empujar un coche).', '`Acceleration`: continuo, ignora la masa.', '`Impulse`: instantáneo, usa la masa (salto, explosión).', '`VelocityChange`: instantáneo, ignora la masa.']
        },
        en: {
          title: 'ForceMode: Force, Acceleration, Impulse, VelocityChange',
          summary: 'The four `AddForce` modes differ in two ways: whether they are **continuous** (meant to be applied every `FixedUpdate`) or **instantaneous**, and whether they **take mass into account**. Change the mass and see which curves change.',
          points: ['`Force`: continuous, uses mass (pushing a car).', '`Acceleration`: continuous, ignores mass.', '`Impulse`: instantaneous, uses mass (jump, explosion).', '`VelocityChange`: instantaneous, ignores mass.']
        }
      }
    },
    {
      id: 'layer-mask', questions: ['core-04'], domain: 'core', practice: { d: 'core', t: 'Raycasts y capas' }, icon: '🎯', mount: mountLayerMask,
      text: {
        es: {
          title: 'LayerMask: máscaras de bits y raycasts',
          summary: 'Una `LayerMask` es un entero donde cada bit representa una capa. `1 << n` activa solo la capa `n`, `|` combina capas y `~` invierte la máscara. Activa y desactiva capas y mira qué objeto golpea el raycast que sale de la cámara, situada detrás del Player.',
          points: ['`1 << LayerMask.NameToLayer("Enemy")` → solo Enemy.', '`~(1 << player)` → todo menos Player (el raycast de la cámara no choca con tu propio personaje).', '`LayerMask.GetMask("Enemy", "Ground")` es una forma legible de combinar.', 'Ojo: pasar el **índice** de la capa (8) en lugar de la máscara (`1 << 8`) es un error clásico.', 'En 3D, un raycast no detecta el collider **en el que se origina**; en 2D sí, salvo que desactives `Physics2D.queriesStartInColliders`.']
        },
        en: {
          title: 'LayerMask: bit masks and raycasts',
          summary: 'A `LayerMask` is an integer where each bit represents a layer. `1 << n` enables only layer `n`, `|` combines layers and `~` inverts the mask. Toggle layers and see which object is hit by the raycast coming from the camera, placed behind the Player.',
          points: ['`1 << LayerMask.NameToLayer("Enemy")` → Enemy only.', '`~(1 << player)` → everything except Player (the camera raycast does not hit your own character).', '`LayerMask.GetMask("Enemy", "Ground")` is a readable way to combine.', 'Watch out: passing the layer **index** (8) instead of the mask (`1 << 8`) is a classic bug.', 'In 3D, a raycast does not detect the collider **it starts inside**; in 2D it does, unless you disable `Physics2D.queriesStartInColliders`.']
        }
      }
    },
    {
      id: 'object-pooling', questions: ['scn-06', 'scn-07'], domain: 'scene', practice: { d: 'scene', t: 'Object pooling' }, icon: '♻️', mount: mountPooling,
      text: {
        es: {
          title: 'Object pooling vs Instantiate/Destroy',
          summary: 'Crear y destruir objetos constantemente cuesta CPU y genera basura que, tarde o temprano, el Garbage Collector limpia de golpe (un pico en el tiempo de frame). Un pool reutiliza objetos desactivados. Sube los disparos por segundo y compara las gráficas.',
          points: ['`ObjectPool<T>`: `Get()` saca un objeto y `Release(obj)` lo devuelve.', 'Callbacks: `createFunc`, `actionOnGet`, `actionOnRelease`, `actionOnDestroy`.', 'Ventajas: menos `Instantiate`/`Destroy` y menos picos de GC.', 'Coste: los objetos inactivos siguen ocupando memoria.']
        },
        en: {
          title: 'Object pooling vs Instantiate/Destroy',
          summary: 'Creating and destroying objects constantly costs CPU and generates garbage that the Garbage Collector eventually cleans up all at once (a frame-time spike). A pool reuses deactivated objects. Increase the shots per second and compare the graphs.',
          points: ['`ObjectPool<T>`: `Get()` takes an object and `Release(obj)` returns it.', 'Callbacks: `createFunc`, `actionOnGet`, `actionOnRelease`, `actionOnDestroy`.', 'Benefits: fewer `Instantiate`/`Destroy` calls and fewer GC spikes.', 'Cost: inactive objects still use memory.']
        }
      }
    },
    {
      id: 'exit-time', questions: ['art-05', 'art-06'], domain: 'art', practice: { d: 'art', t: 'Animación 3D' }, icon: '🎬', mount: mountExitTime,
      text: {
        es: {
          title: 'Animator: Has Exit Time y triggers',
          summary: 'Con **Has Exit Time** activado, una transición solo puede ocurrir cuando la animación actual llega a su Exit Time, aunque la condición ya se cumpla. Mientras tanto, el trigger se queda activo esperando. Pulsa `SetTrigger` con la opción activada y desactivada y compara el retraso. Después aturde al personaje y pulsa `SetTrigger` durante el Stun: verás que el trigger sigue activo y provoca un ataque al volver a Idle.',
          points: ['Acciones inmediatas (atacar, saltar): desactiva Has Exit Time.', 'Un trigger sigue activo hasta que una transición lo consume.', 'Si nadie lo consume, puede dispararse más tarde: usa `ResetTrigger`.', 'Guarda los IDs con `Animator.StringToHash`.']
        },
        en: {
          title: 'Animator: Has Exit Time and triggers',
          summary: 'With **Has Exit Time** enabled, a transition can only happen when the current animation reaches its Exit Time, even if the condition is already met. Meanwhile, the trigger stays set, waiting. Press `SetTrigger` with the option on and off and compare the delay. Then stun the character and press `SetTrigger` during the Stun: the trigger stays set and causes an attack when it gets back to Idle.',
          points: ['Immediate actions (attack, jump): disable Has Exit Time.', 'A trigger stays set until a transition consumes it.', 'If nothing consumes it, it can fire later: use `ResetTrigger`.', 'Cache IDs with `Animator.StringToHash`.']
        }
      }
    },
    {
      id: 'navmesh', questions: ['scn-09', 'scn-10', 'scn-14'], domain: 'scene', practice: { d: 'scene', t: 'Navegación' }, icon: '🧭', mount: mountNavMesh,
      text: {
        es: {
          title: 'NavMesh: rutas, Carve y costes de área',
          summary: 'El agente busca la ruta de **menor coste** (A*), no necesariamente la más corta. Cierra la puerta (un `NavMeshObstacle` con **Carve** recorta la malla) o cambia el coste del pantano y mira cómo el agente recalcula la ruta. Toca el mapa para mover el destino.',
          points: ['Obstáculo que bloquea rutas: `NavMeshObstacle` + **Carve**.', 'Evitar una zona sin prohibirla: área con **coste** mayor.', 'Not Walkable: el área queda fuera de la malla; un destino ahí se ajusta al punto válido más cercano.', 'Llegada: `!agent.pathPending && agent.remainingDistance <= agent.stoppingDistance`.']
        },
        en: {
          title: 'NavMesh: paths, Carve and area costs',
          summary: 'The agent looks for the **lowest-cost** path (A*), not necessarily the shortest. Close the door (a `NavMeshObstacle` with **Carve** cuts the mesh) or change the swamp cost and see how the agent recalculates its path. Tap the map to move the destination.',
          points: ['Obstacle that blocks paths: `NavMeshObstacle` + **Carve**.', 'Avoid an area without forbidding it: an area with a higher **cost**.', 'Not Walkable: the area is left out of the mesh; a destination there snaps to the closest valid point.', 'Arrival: `!agent.pathPending && agent.remainingDistance <= agent.stoppingDistance`.']
        }
      }
    },
    {
      id: 'materiales', questions: ['art-01', 'art-03'], domain: 'art', practice: { d: 'art', t: 'Materiales' }, icon: '🎨', mount: mountMaterials,
      text: {
        es: {
          title: 'material vs sharedMaterial vs MaterialPropertyBlock',
          summary: 'Cinco enemigos comparten un material. Selecciona uno y prueba cada opción: `.material` crea una **instancia** solo para ese renderer, `.sharedMaterial` cambia el **asset** para todos y un `MaterialPropertyBlock` cambia el valor solo en ese renderer **sin** crear materiales nuevos.',
          points: ['`.material`: copia por objeto (memoria, rompe el batching; destrúyela al terminar).', '`.sharedMaterial`: afecta a todos y, en el Editor, modifica el asset.', '`MaterialPropertyBlock`: valores por renderer sin instancias.', 'En URP, los property blocks hacen el objeto incompatible con el SRP Batcher.']
        },
        en: {
          title: 'material vs sharedMaterial vs MaterialPropertyBlock',
          summary: 'Five enemies share one material. Select one and try each option: `.material` creates an **instance** just for that renderer, `.sharedMaterial` changes the **asset** for everyone and a `MaterialPropertyBlock` changes the value only on that renderer **without** creating new materials.',
          points: ['`.material`: a copy per object (memory, breaks batching; destroy it when done).', '`.sharedMaterial`: affects everyone and, in the Editor, modifies the asset.', '`MaterialPropertyBlock`: per-renderer values without instances.', 'In URP, property blocks make the object incompatible with the SRP Batcher.']
        }
      }
    },
    {
      id: 'time-scale', questions: ['sys-04', 'sys-05'], domain: 'systems', practice: { d: 'systems', t: 'Pausa y tiempo' }, icon: '⏸️', mount: mountTimeScale,
      text: {
        es: {
          title: 'Time.timeScale: qué se detiene al pausar',
          summary: 'Poner `Time.timeScale = 0` no detiene el juego entero: `Update` se sigue llamando, pero `Time.deltaTime` vale 0, la física se detiene y `WaitForSeconds` se congela. Lo que usa tiempo **unscaled** sigue funcionando. Mueve el slider y observa cada fila (también los dos Animator del menú de pausa).',
          points: ['`Update`: se sigue llamando (por eso puedes leer el input del menú de pausa).', '`FixedUpdate`: deja de ejecutarse con timeScale 0.', '`WaitForSeconds` se congela; `WaitForSecondsRealtime` sigue.', 'UI animada en pausa: `unscaledDeltaTime` o Animator en **Unscaled Time**.']
        },
        en: {
          title: 'Time.timeScale: what stops when you pause',
          summary: 'Setting `Time.timeScale = 0` does not stop the whole game: `Update` is still called, but `Time.deltaTime` is 0, physics stops and `WaitForSeconds` freezes. Anything using **unscaled** time keeps working. Move the slider and watch each row (including the two Animators of the pause menu).',
          points: ['`Update`: still called (that is why you can read pause-menu input).', '`FixedUpdate`: stops running with timeScale 0.', '`WaitForSeconds` freezes; `WaitForSecondsRealtime` keeps going.', 'Animated UI while paused: `unscaledDeltaTime` or an Animator on **Unscaled Time**.']
        }
      }
    }
  ];
})();
