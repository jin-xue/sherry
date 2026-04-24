/**
 * LightRays 背景（React Bits 思路）— vanilla + ogl，用于首屏 #heroPrism
 *
 * 优先从同目录 ./ogl.mjs 引入，离线 / file:// 双击打开时也能跑；
 * 拉取失败再退回 CDN，保证联网时也能用最新版本。
 */
let Renderer, Program, Triangle, Mesh;
try {
  ({ Renderer, Program, Triangle, Mesh } = await import('./ogl.mjs'));
} catch (_) {
  ({ Renderer, Program, Triangle, Mesh } = await import('https://esm.sh/ogl@1.0.11'));
}

function hexToRgb(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || '').trim());
  return m
    ? [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255]
    : [1, 1, 1];
}

function readCssAccentHex() {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    if (/^#([a-f0-9]{3}|[a-f0-9]{6})$/i.test(v)) return v;
  } catch (_) {}
  return '#8A9FFF';
}

function getAnchorAndDir(origin, w, h) {
  const outside = 0.2;
  switch (origin) {
    case 'top-left':
      return { anchor: [0, -outside * h], dir: [0, 1] };
    case 'top-right':
      return { anchor: [w, -outside * h], dir: [0, 1] };
    case 'left':
      return { anchor: [-outside * w, 0.5 * h], dir: [1, 0] };
    case 'right':
      return { anchor: [(1 + outside) * w, 0.5 * h], dir: [-1, 0] };
    case 'bottom-left':
      return { anchor: [0, (1 + outside) * h], dir: [0, -1] };
    case 'bottom-center':
      return { anchor: [0.5 * w, (1 + outside) * h], dir: [0, -1] };
    case 'bottom-right':
      return { anchor: [w, (1 + outside) * h], dir: [0, -1] };
    default:
      return { anchor: [0.5 * w, -outside * h], dir: [0, 1] };
  }
}

const VERT = `
attribute vec2 position;
varying vec2 vUv;
void main() {
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const FRAG = `
precision highp float;

uniform float iTime;
uniform vec2 iResolution;
uniform vec2 rayPos;
uniform vec2 rayDir;
uniform vec3 raysColor;
uniform float raysSpeed;
uniform float lightSpread;
uniform float rayLength;
uniform float pulsating;
uniform float fadeDistance;
uniform float saturation;
uniform vec2 mousePos;
uniform float mouseInfluence;
uniform float noiseAmount;
uniform float distortion;

varying vec2 vUv;

float noise(vec2 st) {
  return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
}

float rayStrength(vec2 raySource, vec2 rayRefDirection, vec2 coord,
                  float seedA, float seedB, float speed) {
  vec2 sourceToCoord = coord - raySource;
  vec2 dirNorm = normalize(sourceToCoord);
  float cosAngle = dot(dirNorm, rayRefDirection);

  float distortedAngle = cosAngle + distortion * sin(iTime * 2.0 + length(sourceToCoord) * 0.01) * 0.2;

  float spreadFactor = pow(max(distortedAngle, 0.0), 1.0 / max(lightSpread, 0.001));

  float distance = length(sourceToCoord);
  float maxDistance = iResolution.x * rayLength;
  float lengthFalloff = clamp((maxDistance - distance) / maxDistance, 0.0, 1.0);

  float fadeFalloff = clamp((iResolution.x * fadeDistance - distance) / (iResolution.x * fadeDistance), 0.5, 1.0);
  float pulse = pulsating > 0.5 ? (0.8 + 0.2 * sin(iTime * speed * 3.0)) : 1.0;

  float baseStrength = clamp(
    (0.45 + 0.15 * sin(distortedAngle * seedA + iTime * speed)) +
    (0.3 + 0.2 * cos(-distortedAngle * seedB + iTime * speed)),
    0.0, 1.0
  );

  return baseStrength * lengthFalloff * fadeFalloff * spreadFactor * pulse;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 coord = vec2(fragCoord.x, iResolution.y - fragCoord.y);

  vec2 finalRayDir = rayDir;
  if (mouseInfluence > 0.0) {
    vec2 mouseScreenPos = mousePos * iResolution.xy;
    vec2 md = mouseScreenPos - rayPos;
    float mlen = length(md);
    vec2 mouseDirection = mlen > 1.0 ? normalize(md) : rayDir;
    finalRayDir = normalize(mix(rayDir, mouseDirection, mouseInfluence));
  }

  vec4 rays1 = vec4(1.0) *
               rayStrength(rayPos, finalRayDir, coord, 36.2214, 21.11349, 1.5 * raysSpeed);
  vec4 rays2 = vec4(1.0) *
               rayStrength(rayPos, finalRayDir, coord, 22.3991, 18.0234, 1.1 * raysSpeed);

  fragColor = rays1 * 0.5 + rays2 * 0.4;

  if (noiseAmount > 0.0) {
    float n = noise(coord * 0.01 + iTime * 0.1);
    fragColor.rgb *= (1.0 - noiseAmount + noiseAmount * n);
  }

  float brightness = 1.0 - (coord.y / iResolution.y);
  fragColor.x *= 0.1 + brightness * 0.8;
  fragColor.y *= 0.3 + brightness * 0.6;
  fragColor.z *= 0.5 + brightness * 0.5;

  if (saturation != 1.0) {
    float gray = dot(fragColor.rgb, vec3(0.299, 0.587, 0.114));
    fragColor.rgb = mix(vec3(gray), fragColor.rgb, saturation);
  }

  fragColor.rgb *= raysColor * 1.22;
}

void main() {
  vec4 color;
  mainImage(color, gl_FragCoord.xy);
  gl_FragColor = color;
}
`;

export function mountLightRays(container, opts = {}) {
  if (!container) return () => {};

  const reduced =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return () => {};

  const {
    raysOrigin = 'top-center',
    raysColor = readCssAccentHex(),
    raysSpeed = 1.5,
    lightSpread = 0.8,
    rayLength = 1.2,
    pulsating = false,
    fadeDistance = 1.0,
    saturation = 1.0,
    followMouse = true,
    mouseInfluence = 0.1,
    noiseAmount = 0.1,
    distortion = 0.05,
  } = opts;

  let renderer;
  let mesh;
  let uniforms;
  let rafId = 0;
  let io;
  let ro;
  const mouseRef = { x: 0.5, y: 0.5 };
  const smoothMouseRef = { x: 0.5, y: 0.5 };

  function onMouseMove(e) {
    if (!followMouse || !container || !renderer) return;
    const rect = container.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    mouseRef.x = (e.clientX - rect.left) / rect.width;
    mouseRef.y = (e.clientY - rect.top) / rect.height;
  }

  function updatePlacement() {
    if (!container || !renderer || !uniforms) return;
    renderer.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const wCSS = container.clientWidth;
    const hCSS = container.clientHeight;
    renderer.setSize(wCSS, hCSS);
    const dpr = renderer.dpr;
    const w = wCSS * dpr;
    const h = hCSS * dpr;
    uniforms.iResolution.value[0] = w;
    uniforms.iResolution.value[1] = h;
    const { anchor, dir } = getAnchorAndDir(raysOrigin, w, h);
    uniforms.rayPos.value[0] = anchor[0];
    uniforms.rayPos.value[1] = anchor[1];
    uniforms.rayDir.value[0] = dir[0];
    uniforms.rayDir.value[1] = dir[1];
  }

  function syncUniformOpts() {
    if (!uniforms) return;
    const rgb = hexToRgb(raysColor);
    uniforms.raysColor.value[0] = rgb[0];
    uniforms.raysColor.value[1] = rgb[1];
    uniforms.raysColor.value[2] = rgb[2];
    uniforms.raysSpeed.value = raysSpeed;
    uniforms.lightSpread.value = lightSpread;
    uniforms.rayLength.value = rayLength;
    uniforms.pulsating.value = pulsating ? 1.0 : 0.0;
    uniforms.fadeDistance.value = fadeDistance;
    uniforms.saturation.value = saturation;
    uniforms.mouseInfluence.value = mouseInfluence;
    uniforms.noiseAmount.value = noiseAmount;
    uniforms.distortion.value = distortion;
  }

  let visible = false;

  function cleanup() {
    visible = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    window.removeEventListener('mousemove', onMouseMove);
    if (ro) {
      ro.disconnect();
      ro = null;
    }
    if (io) {
      io.disconnect();
      io = null;
    }
    if (renderer) {
      try {
        const lose = renderer.gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
        const c = renderer.gl.canvas;
        if (c && c.parentNode) c.parentNode.removeChild(c);
      } catch (_) {}
    }
    renderer = null;
    mesh = null;
    uniforms = null;
  }

  function loop(t) {
    if (!visible || !renderer || !uniforms || !mesh) return;
    uniforms.iTime.value = t * 0.001;
    if (followMouse && mouseInfluence > 0.0) {
      const smoothing = 0.92;
      smoothMouseRef.x = smoothMouseRef.x * smoothing + mouseRef.x * (1 - smoothing);
      smoothMouseRef.y = smoothMouseRef.y * smoothing + mouseRef.y * (1 - smoothing);
      uniforms.mousePos.value[0] = smoothMouseRef.x;
      uniforms.mousePos.value[1] = smoothMouseRef.y;
    }
    try {
      renderer.render({ scene: mesh });
      rafId = requestAnimationFrame(loop);
    } catch (_) {
      visible = false;
    }
  }

  function initGl() {
    if (renderer) return;
    while (container.firstChild) container.removeChild(container.firstChild);

    // OGL 默认 webgl2；本片段着色器使用 gl_FragColor（GLSL 100），在 WebGL2 下无法编译，光效会完全不显示
    renderer = new Renderer({
      dpr: Math.min(window.devicePixelRatio || 1, 2),
      alpha: true,
      webgl: 1,
    });
    const gl = renderer.gl;
    gl.canvas.style.width = '100%';
    gl.canvas.style.height = '100%';
    gl.canvas.style.display = 'block';
    container.appendChild(gl.canvas);

    uniforms = {
      iTime: { value: 0 },
      iResolution: { value: [1, 1] },
      rayPos: { value: [0, 0] },
      rayDir: { value: [0, 1] },
      raysColor: { value: [1, 1, 1] },
      raysSpeed: { value: raysSpeed },
      lightSpread: { value: lightSpread },
      rayLength: { value: rayLength },
      pulsating: { value: pulsating ? 1.0 : 0.0 },
      fadeDistance: { value: fadeDistance },
      saturation: { value: saturation },
      mousePos: { value: [0.5, 0.5] },
      mouseInfluence: { value: mouseInfluence },
      noiseAmount: { value: noiseAmount },
      distortion: { value: distortion },
    };
    syncUniformOpts();

    const geometry = new Triangle(gl);
    const program = new Program(gl, { vertex: VERT, fragment: FRAG, uniforms });
    mesh = new Mesh(gl, { geometry, program });

    updatePlacement();

    if (followMouse) window.addEventListener('mousemove', onMouseMove, { passive: true });

    ro = new ResizeObserver(() => updatePlacement());
    ro.observe(container);
  }

  io = new IntersectionObserver(
    (entries) => {
      const vis = entries.some((e) => e.isIntersecting);
      visible = vis;
      if (vis) {
        if (!renderer) initGl();
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(loop);
      } else {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    { threshold: 0.05, rootMargin: '80px' }
  );
  io.observe(container);

  return cleanup;
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl') || c.getContext('experimental-webgl'));
  } catch (_) {
    return false;
  }
}

const el = document.getElementById('heroPrism');
if (el) {
  if (!hasWebGL()) {
    el.classList.add('hero-prism--fallback');
  } else {
    try {
      mountLightRays(el, {
        raysOrigin: 'top-center',
        raysColor: readCssAccentHex(),
        raysSpeed: 1.5,
        lightSpread: 1.5,
        rayLength: 4,
        followMouse: true,
        mouseInfluence: 0.1,
        noiseAmount: 0.1,
        distortion: 0.05,
        pulsating: false,
        fadeDistance: 1.38,
        saturation: 1.08,
      });
    } catch (_) {
      el.classList.add('hero-prism--fallback');
    }
  }
}
