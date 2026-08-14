window.__ModuleLoader__.load({
  id: "dshicon",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
    var React = require("react");
    // Source: src/client.mounted.js (plugin function body; returns the plugin).
    var __plugin = (function () {
// DSHicon — Client half (MOUNTED variant): ambient status-driven ORB avatar.
// This is the browser bundle for mounting dshicon as a cordis.yml plugin row
// (see package.json's `dsh.client` + `exports["./client"]`). scripts/build-client.mjs
// wraps it into the `__ModuleLoader__.load({ id, factory })` bundle format served
// by the harness at /plugins/dshicon/client.js. The dynamic (cordis_define)
// variant lives in src/client.js; keep the ORB renderer and status mapping in
// sync between the two.
//
// Home base is the input card's tool row (`conversation.input.left`), 36px,
// but while a turn is running the orb TELEPORTS into the chat flow's
// "Deep diving..." turn-status row (the "thinking chain"), leading that text.
// DSH exposes NO slot there — TurnStatus is an internal component — so
// placement is a MutationObserver-driven DOM teleport of an imperatively
// created host element. React never owns that element, so the move never
// fights reconciliation; when the turn ends the orb returns to the input row.
// The ORB renderer below is a verbatim copy of assets/orb.js (createOrb only).
// Keep the two in sync when tuning the shader.
//
// Status sources (two channels, merged by priority):
//   1. `useSessions` store selector (instant): any running session,
//      `pendingInteraction` ('approval' | 'plan-review' | 'question').
//   2. Host poll (400 ms): fetch('/dshicon/status') — the mounted host half
//      (index.js) serves the state-machine JSON over its webServer route:
//      phase idle/thinking/tooling/error, active tool name, justFinished flash.

var createOrb = (function () {
var createOrb = function createOrb(container, config) {
  var cfg = {};
  var TAU = Math.PI * 2;

  var VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  var FRAG = `#version 300 es
precision highp float;
precision highp int;      // the hash needs full 32-bit ints; mediump would break it

uniform vec2  uRes;
uniform float uPhase;     // 0..TAU, wraps exactly once per loop
uniform vec3  uLab[4];    // palette stops, already in OkLab
uniform float uCount;
uniform float uScaleN;    // noise frequency
uniform float uFlow;      // how far the flow field carries the field per loop
uniform float uTurb;      // strength of the second, nested warp
uniform float uWobble;    // silhouette deformation
uniform float uIrid;      // fresnel-driven hue rotation
uniform float uShift;     // palette shift
uniform float uBalance;   // colour dominance exponent
uniform float uChroma;    // hue ripple amount
uniform float uContrast;  // lightness contrast around mid
uniform float uSoft;
uniform float uGlow;
uniform float uShading;
uniform float uSpec;
uniform float uRim;
uniform float uRefract;
uniform float uInner;     // internal scatter (fake subsurface)
uniform float uAberr;     // rim dispersion
uniform float uGrain;
uniform vec3  uLight;

out vec4 fragColor;

const float TAU = 6.28318530718;
const float RAD = 0.86;             // sphere radius in uv units, rest is glow room
const float RMAX = 1.0 / RAD;       // radius reached at the nearest canvas edge

uint hashU(uint x) {
  x ^= x >> 16; x *= 0x85EBCA6Bu;
  x ^= x >> 13; x *= 0xC2B2AE35u;
  x ^= x >> 16;
  return x;
}
uint hashU2(uvec2 p) { return hashU(p.x * 0x9E3779B9u ^ hashU(p.y)); }
uint hashU3(uvec3 p) { return hashU(p.x * 0x9E3779B9u ^ hashU(p.y) ^ hashU(p.z) * 0x27D4EB2Fu); }
float rand2(ivec2 p) { return float(hashU2(uvec2(p + 4096)) >> 8) / 16777216.0; }
float rand3(ivec3 p) { return float(hashU3(uvec3(p + 4096)) >> 8) / 16777216.0; }

float vnoise(vec2 p) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(rand2(i),                 rand2(i + ivec2(1, 0)), u.x),
             mix(rand2(i + ivec2(0, 1)),   rand2(i + ivec2(1, 1)), u.x), u.y);
}

float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int k = 0; k < 3; k++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; }
  return s / 0.875;
}

vec2 flowField(vec2 p) {
  float ang = TAU * vnoise(p + 11.3) + uPhase;
  float mag = 0.35 + 0.65 * vnoise(p + 27.9);
  return vec2(cos(ang), sin(ang)) * mag;
}

vec3 iridesce(vec3 lab, float f) {
  float a = uIrid * f * -2.2;
  float c = cos(a), s = sin(a);
  return vec3(lab.x, c * lab.y - s * lab.z, s * lab.y + c * lab.z);
}

vec3 labRamp(float x) {
  float xx = clamp(x, 0.0, 1.0) * (uCount - 1.0);
  vec3 c = mix(uLab[0], uLab[1], clamp(xx, 0.0, 1.0));
  c = mix(c, uLab[2], clamp(xx - 1.0, 0.0, 1.0));
  c = mix(c, uLab[3], clamp(xx - 2.0, 0.0, 1.0));
  return c;
}

vec3 paletteLab(float t) {
  float x = pow(clamp(0.5 + 0.5 * cos(TAU * t), 0.0, 1.0), uBalance);
  vec3 lab = labRamp(x);
  float ang = TAU * (t * 2.0 + 0.123);
  float amp = 0.17 * uChroma * length(lab.yz);
  lab.yz += amp * vec2(sin(ang), cos(ang * 1.37 + 1.1));
  float ch = length(lab.yz);
  if (ch > 0.33) lab.yz *= 0.33 / ch;
  lab.x = clamp(0.5 + (lab.x - 0.5) * uContrast, 0.0, 1.0);
  return lab;
}

vec3 oklabToLinear(vec3 c) {
  float l_ = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m_ = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s_ = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  vec3 lms = vec3(l_ * l_ * l_, m_ * m_ * m_, s_ * s_ * s_);
  return mat3( 4.0767416621, -1.2684380046, -0.0041960863,
              -3.3077115913,  2.6097574011, -0.7034186147,
               0.2309699292, -0.3413193965,  1.7076147010) * lms;
}

vec3 linearToSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(0.0031308, c));
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  uv /= RAD;

  if (uWobble > 0.0) {
    float r0 = length(uv);
    float th = atan(uv.y, uv.x + 1e-6);
    float wob = 0.60 * sin(3.0 * th + uPhase)
              + 0.40 * sin(5.0 * th - 2.0 * uPhase)
              + 0.25 * sin(7.0 * th + 3.0 * uPhase);
    uv *= 1.0 - uWobble * 0.055 * wob * smoothstep(0.0, 0.5, r0);
  }

  float r = length(uv);
  vec2 pd = uv / max(r, 1.0);       // clamp to unit disc so glow keeps rim colour
  float z = sqrt(max(1.0 - dot(pd, pd), 0.0));
  vec3 n = vec3(pd, z);             // analytic sphere normal

  vec2 p0 = (pd - n.xy * uRefract) * uScaleN;
  vec2 p1 = p0 + uFlow * flowField(p0);
  vec2 p2 = p1 + uTurb * flowField(p1 * 1.7 + 5.2);
  float noise = mix(0.5, fbm(p2 + 3.7), 1.35);
  float t = noise + uShift;

  float fres3 = pow(1.0 - n.z, 3.0);
  vec3 lab = iridesce(paletteLab(t), fres3);
  vec3 base;
  if (uAberr > 0.001) {
    float d = uAberr * 0.05 * r * r;
    base = vec3(oklabToLinear(iridesce(paletteLab(t - d), fres3)).r,
                oklabToLinear(lab).g,
                oklabToLinear(iridesce(paletteLab(t + d), fres3)).b);
  } else {
    base = oklabToLinear(lab);
  }
  base = max(base, 0.0);

  vec3 L = normalize(uLight);
  float diffD = clamp(dot(n, L), 0.0, 1.0);
  vec3 col = mix(base, vec3(diffD), uShading);

  vec2 op = pd + L.xy * 0.45;
  col += uInner * exp(-dot(op, op) * 2.2) * base;

  float fres = pow(1.0 - n.z, 8.0) * uRim;
  vec3 half_ = normalize(L + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(n, half_), 0.0), 24.3) * uSpec;
  col += fres + spec;

  vec3 lit = linearToSrgb(col);
  vec3 flat_ = linearToSrgb(base);

  float w = max(uSoft, 1.5 * fwidth(r));
  float body = 1.0 - smoothstep(1.0 - w, 1.0, r);
  float glowF = uGlow * exp(-max(r - 1.0, 0.0) * 20.0);
  glowF *= 1.0 - smoothstep(0.45, 1.0, (r - 1.0) / (RMAX - 1.0));
  float a = clamp(body + glowF * (1.0 - body), 0.0, 1.0);
  vec3 outCol = mix(flat_, lit, body);

  int frame = int(uPhase / TAU * 24.0);
  float gn = rand3(ivec3(ivec2(gl_FragCoord.xy), frame)) - 0.5;
  outCol += gn * (uGrain * 0.1 + 1.0 / 255.0);

  outCol = clamp(outCol, 0.0, 1.0);
  fragColor = vec4(outCol * a, a);   // premultiplied
}`;

  function hexToRGB(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var v = parseInt(h, 16);
    if (isNaN(v)) v = 0;
    return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
  }

  function srgbToOklab(hex) {
    var c = hexToRGB(hex).map(function (u) {
      return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
    });
    var l = 0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2];
    var m = 0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2];
    var s = 0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2];
    var l_ = Math.cbrt(l), m_ = Math.cbrt(m), s_ = Math.cbrt(s);
    return [
      0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
      1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
      0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_
    ];
  }

  var canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:100%;height:100%;display:block;';
  container.appendChild(canvas);

  var gl = null;
  try {
    gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power'
    });
  } catch (e) { gl = null; }

  if (!gl) {
    canvas.remove();
    var fb = document.createElement('div');
    fb.style.cssText = 'width:100%;height:100%;border-radius:50%;';
    container.appendChild(fb);
    var applyFallback = function (next) {
      for (var k in next) cfg[k] = next[k];
      var cs = (cfg.colors || ['#888888', '#444444']).slice(0, 4);
      fb.style.background = 'radial-gradient(circle at 35% 32%, ' + cs.join(', ') + ')';
    };
    applyFallback(config);
    return {
      update: applyFallback,
      capture: function () { return null; },
      destroy: function () { fb.remove(); },
      supported: false
    };
  }

  var prog = null, loc = {}, vals = {};

  function compile(type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('Orb shader compile failed: ' + log);
    }
    return sh;
  }

  function buildProgram() {
    var vs = compile(gl.VERTEX_SHADER, VERT);
    var fs = compile(gl.FRAGMENT_SHADER, FRAG);
    var p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error('Orb program link failed: ' + gl.getProgramInfoLog(p));
    }
    prog = p;
    loc = {};
    var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '');
      loc[name] = gl.getUniformLocation(p, name);
    }
    gl.useProgram(p);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    pushUniforms();
  }

  function pushUniforms() {
    if (!prog) return;
    gl.useProgram(prog);
    for (var k in vals) {
      var l = loc[k];
      if (!l) continue;
      var v = vals[k];
      if (typeof v === 'number') gl.uniform1f(l, v);
      else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
      else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
      else gl.uniform3fv(l, v);
    }
  }

  function update(next) {
    for (var k in next) cfg[k] = next[k];
    var cols = cfg.colors.slice(0, 4);
    while (cols.length < 4) cols.push(cols[cols.length - 1]);
    var lab = new Float32Array(12);
    for (var i = 0; i < 4; i++) {
      var v = srgbToOklab(cols[i]);
      lab[i * 3] = v[0]; lab[i * 3 + 1] = v[1]; lab[i * 3 + 2] = v[2];
    }
    vals.uLab = lab;
    vals.uCount = Math.max(2, Math.min(cfg.colors.length, 4));
    vals.uScaleN = 1.45 / Math.max(cfg.blobScale, 0.05);
    vals.uFlow = cfg.flow;
    vals.uTurb = cfg.turbulence;
    vals.uWobble = cfg.wobble;
    vals.uIrid = cfg.iridescence;
    vals.uShift = cfg.shift;
    vals.uBalance = Math.pow(5, (0.5 - cfg.balance) * 2);
    vals.uChroma = cfg.chroma;
    vals.uContrast = cfg.contrast;
    vals.uSoft = cfg.softness;
    vals.uGlow = cfg.glow;
    vals.uShading = cfg.shading;
    vals.uSpec = cfg.specular;
    vals.uRim = cfg.rim;
    vals.uRefract = cfg.refraction;
    vals.uInner = cfg.inner;
    vals.uAberr = cfg.aberration;
    vals.uGrain = cfg.grain;
    vals.uLight = [cfg.lightX, cfg.lightY, 0.65];
    pushUniforms();
    if (!running) render();
  }

  function resize(entry) {
    var w, h;
    var box = entry && entry.devicePixelContentBoxSize;
    if (box && box.length) {
      w = box[0].inlineSize;
      h = box[0].blockSize;
    } else {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.round((container.clientWidth || 1) * dpr);
      h = Math.round((container.clientHeight || 1) * dpr);
    }
    w = Math.max(1, w); h = Math.max(1, h);
    if (canvas.width === w && canvas.height === h) return false;
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
    vals.uRes = [w, h];
    pushUniforms();
    return true;
  }

  function render() {
    if (!prog) return;
    gl.useProgram(prog);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  var phase = 0, pending = 0, last = 0, raf = 0, running = false;
  var onScreen = true, reduced = false;
  var CAP = 1000 / 60;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    var dt = last ? Math.min(now - last, 100) : 16.7;
    last = now;
    pending += dt;
    if (pending < CAP - dt * 0.5) return;
    phase = (phase + (pending / 1000) / cfg.duration) % 1;
    pending = 0;
    vals.uPhase = phase * TAU;
    gl.useProgram(prog);
    gl.uniform1f(loc.uPhase, vals.uPhase);
    render();
  }

  function start() {
    if (running || reduced || !onScreen || !prog) return;
    running = true;
    last = 0;
    pending = 0;
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  vals.uPhase = 0;
  buildProgram();
  resize();
  update(config);

  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function applyMotionPref() {
    reduced = !!(mq && mq.matches);
    if (reduced) {
      stop();
      phase = 0;
      vals.uPhase = 0;
      pushUniforms();
      render();
    } else {
      start();
    }
  }
  if (mq && mq.addEventListener) mq.addEventListener('change', applyMotionPref);

  var ro = null;
  if (window.ResizeObserver) {
    ro = new ResizeObserver(function (entries) {
      if (resize(entries[0]) && !running) render();
    });
    try { ro.observe(container, { box: 'device-pixel-content-box' }); }
    catch (e) { ro.observe(container); }
  }

  var io = null;
  if (window.IntersectionObserver) {
    io = new IntersectionObserver(function (entries) {
      onScreen = entries[entries.length - 1].isIntersecting;
      if (onScreen) start(); else stop();
    }, { rootMargin: '120px' });
    io.observe(container);
  }

  function onLost(e) { e.preventDefault(); stop(); prog = null; }
  function onRestored() {
    buildProgram();
    resize();
    update({});
    applyMotionPref();
  }
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  applyMotionPref();

  function capture(size) {
    if (!prog) return null;
    size = Math.max(1, Math.min(Math.round(size || 2048), 4096));
    var pw = canvas.width, ph = canvas.height;
    canvas.width = size;
    canvas.height = size;
    gl.viewport(0, 0, size, size);
    vals.uRes = [size, size];
    pushUniforms();
    render();
    var px = new Uint8Array(size * size * 4);
    gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px);
    canvas.width = pw;
    canvas.height = ph;
    gl.viewport(0, 0, pw, ph);
    vals.uRes = [pw, ph];
    pushUniforms();
    render();
    return { width: size, height: size, premultiplied: px };
  }

  return {
    update: update,
    capture: capture,
    supported: true,
    destroy: function () {
      stop();
      if (ro) ro.disconnect();
      if (io) io.disconnect();
      if (mq && mq.removeEventListener) mq.removeEventListener('change', applyMotionPref);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      if (prog) gl.deleteProgram(prog);
      var ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
      canvas.remove();
    }
  };
};
return createOrb
})()

// ── Status → ORB parameter mapping ──────────────────────────────────────

var BASE = {
  colors: ['#7c93d8', '#c8d8f0'],
  duration: 10,
  blobScale: 3,
  flow: 0.35,
  turbulence: 0.25,
  shift: 0.21,
  balance: 0.5,
  chroma: 0.5,
  contrast: 0.75,
  rim: 0.55,
  specular: 0.2,
  inner: 0.38,
  wobble: 0,
  iridescence: 0.3,
  shading: 0.05,
  refraction: 0.25,
  lightX: -0.6,
  lightY: -0.75,
  aberration: 0.28,
  grain: 0,
  softness: 0.005,
  glow: 0.12,
}

var CONFIGS = {
  idle: { colors: ['#7c93d8', '#c8d8f0'], duration: 10, flow: 0.35, turbulence: 0.25, wobble: 0, iridescence: 0.3, glow: 0.12 },
  thinking: { colors: ['#8a5cf5', '#f0c6ff', '#a8f0d0'], duration: 5, flow: 0.9, turbulence: 0.6, iridescence: 0.55, chroma: 0.85, glow: 0.22, wobble: 0.12 },
  waiting: { colors: ['#f59e0b', '#7c2d12'], duration: 2.5, flow: 0.5, turbulence: 0.4, wobble: 0.3, glow: 0.25, iridescence: 0.2 },
  done: { colors: ['#4ade80', '#14532d'], duration: 3, flow: 0.6, turbulence: 0.4, glow: 0.3, iridescence: 0.6, wobble: 0.1 },
  error: { colors: ['#f87171', '#450a0a'], duration: 14, flow: 0.18, turbulence: 0.12, glow: 0.12, iridescence: 0.1 },
}

var TOOL_PALETTES = {
  bash: ['#34d399', '#065f46'],
  pwsh: ['#34d399', '#065f46'],
  write: ['#60a5fa', '#1e3a8a'],
  edit: ['#60a5fa', '#1e3a8a'],
  read: ['#a78bfa', '#4c1d95'],
  grep: ['#a78bfa', '#4c1d95'],
  glob: ['#a78bfa', '#4c1d95'],
  web_search: ['#22d3ee', '#155e75'],
  web_fetch: ['#22d3ee', '#155e75'],
  skill: ['#f9a8d4', '#831843'],
  subagent: ['#fbbf24', '#78350f'],
  subagent_fork: ['#fbbf24', '#78350f'],
  workflow: ['#fb923c', '#7c2d12'],
  todo_write: ['#94a3b8', '#1e293b'],
}
var TOOL_DEFAULT = ['#f472b6', '#831843']

function mergeConfig(override) {
  var out = {}
  for (var k in BASE) out[k] = BASE[k]
  if (override) for (var k2 in override) out[k2] = override[k2]
  return out
}

function toolConfig(tool) {
  var colors = (tool && TOOL_PALETTES[tool]) || TOOL_DEFAULT
  return mergeConfig({
    colors: colors,
    duration: 4,
    flow: 0.7,
    turbulence: 0.5,
    iridescence: 0.45,
    glow: 0.18,
  })
}

function configFor(state) {
  if (state && state.kind === 'tooling') return toolConfig(state.tool)
  var c = (state && CONFIGS[state.kind]) || CONFIGS.idle
  return mergeConfig(c)
}

// ── Avatar component ────────────────────────────────────────────────────

var HOST_CSS = [
  '.dshorb-dock { display: inline-flex; align-items: center; margin: 0 6px; }',
  '.dshorb-dock:empty { display: none; }',
  '.dshorb-host {',
  '  display: inline-block; vertical-align: middle;',
  '  width: 36px; height: 36px;',
  '  pointer-events: none; flex: none;',
  '  filter: drop-shadow(0 3px 10px rgba(15, 15, 35, 0.28));',
  '  transition: width .2s ease, height .2s ease, opacity .25s ease, transform .25s ease;',
  '}',
  // Inside the running turn-status row: smaller (24px, spec §V), leads the
  // "Deep diving..." text with a ~10px gap, vertically centred in the 26px row.
  '.dshorb-host[data-dshorb="dive"] {',
  '  width: 24px; height: 24px;',
  '  margin-right: 10px;',
  '  align-self: center;',
  '}',
].join('\n')

// ── Placement ───────────────────────────────────────────────────────────
// DSH renders the running turn's "Deep diving..." status as an internal
// <div role="status" aria-live="polite"> inside the chat flow column
// (`[data-chat-flow]`) — there is NO slot for it. The orb reaches that row by
// teleporting its own imperatively-created host element into it while a turn
// runs, and back into the input tool row otherwise. The host is never
// React-managed, so the move never fights reconciliation; a MutationObserver
// plus a polling backstop re-asserts placement if React recycles the node.
var ORB_OWNER = false   // singleton guard: one orb + coordinator globally

function findDiveAnchor() {
  var flow = document.querySelector('[data-chat-flow]')
  if (!flow) return null
  var rows = flow.querySelectorAll('[role="status"][aria-live="polite"]')
  return rows.length ? rows[rows.length - 1] : null
}

// Mounted status transport: the host half (index.js) serves the state machine
// JSON at /dshicon/status over the webServer route. Returns null on any
// failure so the orb degrades to store-only states (idle/running/waiting).
function fetchStatus() {
  return fetch('/dshicon/status', { cache: 'no-store' })
    .then(function (res) {
      if (!res.ok) return null
      return res.json()
    })
    .catch(function () { return null })
}

function OrbAvatar(props) {
  var useSessions = (props && typeof props.useSessions === 'function')
    ? props.useSessions
    : function () { return undefined }

  var anyRunning = useSessions(function (s) {
    return s.ids.some(function (id) {
      var row = s.byId[id]
      return !!row && row.running === true
    })
  })

  var pending = useSessions(function (s) {
    var cur = s.current ? s.byId[s.current] : undefined
    if (cur && cur.pendingInteraction) return cur.pendingInteraction
    for (var i = 0; i < s.ids.length; i++) {
      var row = s.byId[s.ids[i]]
      if (row && row.pendingInteraction) return row.pendingInteraction
    }
    return undefined
  })

  var hostStatePair = React.useState(null)
  var hostState = hostStatePair[0]
  var setHostState = hostStatePair[1]
  var donePair = React.useState(false)
  var showDone = donePair[0]
  var setShowDone = donePair[1]
  var errorPair = React.useState(false)
  var showError = errorPair[0]
  var setShowError = errorPair[1]

  // Timer helpers come from the apply closure (ctx is not a module-scope
  // global in the client evaluator — it exists only as apply's parameter).
  var timer = (props && props.timer) || null

  React.useEffect(function () {
    if (!timer) return
    var inFlight = false
    var doneTimer = null
    var errTimer = null
    var stop = timer.interval(async function () {
      if (inFlight) return
      inFlight = true
      try {
        var s = await fetchStatus()
        setHostState(s)
        if (s && s.justFinished === true) {
          setShowDone(true)
          if (doneTimer) doneTimer()
          doneTimer = timer.timeout(function () { doneTimer = null; setShowDone(false) }, 5000)
        }
        if (s && s.phase === 'error') {
          setShowError(true)
          if (errTimer) errTimer()
          errTimer = timer.timeout(function () { errTimer = null; setShowError(false) }, 6000)
        }
      } catch (e) {
        // Host half missing — store-only states (idle/running/waiting) remain.
      } finally {
        inFlight = false
      }
    }, 400)
    return function () {
      stop()
      if (doneTimer) doneTimer()
      if (errTimer) errTimer()
    }
  }, [])

  function derive() {
    if (pending) return { kind: 'waiting', pendingKind: pending }
    if (showError) return { kind: 'error' }
    if (showDone) return { kind: 'done' }
    if (hostState && hostState.phase === 'tooling') return { kind: 'tooling', tool: hostState.tool || null }
    if (hostState && hostState.phase === 'thinking') return { kind: 'thinking' }
    if (anyRunning) return { kind: 'thinking' }
    return { kind: 'idle' }
  }
  var state = derive()

  // The orb host is created once on mount and teleported between two homes by
  // the mount effect below; this state effect only pushes the current palette.
  var dockRef = React.useRef(null)
  var orbRef = React.useRef(null)

  React.useEffect(function () {
    if (orbRef.current) orbRef.current.update(configFor(state))
  }, [state.kind, state.tool, state.pendingKind])

  React.useEffect(function () {
    var dock = dockRef.current
    if (!dock) return
    if (ORB_OWNER) return            // another mount already owns the orb
    ORB_OWNER = true

    // Persistent host element — created imperatively (never React-managed),
    // so reparenting it never triggers reconciliation.
    var host = document.createElement('div')
    host.className = 'dshorb-host'
    host.setAttribute('data-dshorb', 'dock')
    host.setAttribute('aria-hidden', 'true')
    dock.appendChild(host)

    var orb
    try {
      orb = createOrb(host, mergeConfig(CONFIGS.idle))
    } catch (e) {
      console.error('dshorb: orb creation failed', e)
      host.remove()
      ORB_OWNER = false
      return
    }
    orbRef.current = orb
    try { orb.update(configFor(state)) } catch (e) {}

    // Move the host INTO the "Deep diving..." row while a turn runs, back to
    // the input tool row otherwise. insertBefore(firstChild) makes the orb
    // LEAD the dive text. A no-op when already in the right parent, so the
    // MutationObserver never loops.
    function place() {
      var anchor = findDiveAnchor()
      if (anchor && host.parentElement !== anchor) {
        host.setAttribute('data-dshorb', 'dive')
        anchor.insertBefore(host, anchor.firstChild)
      } else if (!anchor && host.parentElement !== dock) {
        host.setAttribute('data-dshorb', 'dock')
        dock.appendChild(host)
      }
    }

    var observer = new MutationObserver(place)
    observer.observe(document.body, { childList: true, subtree: true })
    // Polling backstop via the injected timer service (returns a disposer);
    // mounted bundles also run in the dynamic runner, where raw setInterval
    // is trapped, so never use the browser global here.
    var ivStop = timer ? timer.interval(place, 350) : null
    place()

    return function () {
      observer.disconnect()
      if (ivStop) ivStop()
      orbRef.current = null
      try { orb.destroy() } catch (e) {}
      host.remove()
      ORB_OWNER = false
    }
  }, [])

  return React.createElement('div', { ref: dockRef, className: 'dshorb-dock' })
}

// ── Plugin ──────────────────────────────────────────────────────────────

return {
  inject: ['timer'],
  apply(ctx) {
    const slots = ctx.get('slots')
    if (slots === undefined) return
    // Mounted bundles have no `styles` env (that is dynamic-runner-only), so
    // inject the orb CSS as a plain <style> tag owned by this fiber.
    ctx.effect(() => {
      const tag = document.createElement('style')
      tag.setAttribute('data-plugin', 'dshicon')
      tag.textContent = HOST_CSS
      document.head.appendChild(tag)
      return () => { tag.remove() }
    }, 'dshicon: host css')
    const timer = {
      interval: (cb, delay) => ctx.interval(cb, delay),
      timeout: (cb, delay) => ctx.timeout(cb, delay),
    }
    slots.inject('conversation.input.left', () => slots.register(
      { name: 'conversation.input.left', id: 'dshorb', order: 100 },
      (props) => React.createElement(OrbAvatar, Object.assign({}, props, { timer })),
    ))
  },
}

    })();
    Object.assign(exports, __plugin);
    return module.exports;
  }
});
