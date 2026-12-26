// A WebGL2 scene without a library: a planet and a sky with textures from image files, and stars that are drawn as
// textured points.
const canvas = document.getElementById("view");
const hint = document.getElementById("hint");
const speedButton = document.getElementById("speed");

const SKY_VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

// Every pixel looks for the planet: a sphere needs no triangles.
const SKY_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec2 uSpin;
uniform float uTime;
uniform sampler2D uPlanet;
uniform sampler2D uNebula;
out vec4 color;

const float PI = 3.14159265;
const vec3 CENTER = vec3(0.0, 0.0, -3.6);
const vec3 SUN = normalize(vec3(-0.7, 0.55, 0.6));

vec3 turn(vec3 p, vec2 spin) {
  float c = cos(spin.y), s = sin(spin.y);
  p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
  c = cos(spin.x); s = sin(spin.x);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}

vec4 around(sampler2D map, vec3 p) {
  vec2 uv = vec2(atan(p.z, p.x) / (2.0 * PI), acos(clamp(p.y, -1.0, 1.0)) / PI);
  // The jump from 1 to 0 would pick the smallest mipmap and show as a line.
  float other = fract(uv.x + 0.5) - 0.5;
  vec2 dx = abs(dFdx(uv.x)) < abs(dFdx(other)) ? vec2(dFdx(uv.x), dFdx(uv.y)) : vec2(dFdx(other), dFdx(uv.y));
  vec2 dy = abs(dFdy(uv.x)) < abs(dFdy(other)) ? vec2(dFdy(uv.x), dFdy(uv.y)) : vec2(dFdy(other), dFdy(uv.y));
  return textureGrad(map, uv, dx, dy);
}

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uSize) / min(uSize.x, uSize.y);
  vec3 ray = normalize(vec3(p, -2.2));
  color = vec4(around(uNebula, turn(ray, vec2(uTime * 0.01 + uSpin.x * 0.1, uSpin.y * 0.1))).rgb, 1.0);

  float along = dot(ray, CENTER);
  float near2 = dot(CENTER, CENTER) - along * along;
  float edge = sqrt(near2);
  if (near2 < 1.0) {
    vec3 normal = normalize(ray * (along - sqrt(1.0 - near2)) - CENTER);
    vec3 ground = around(uPlanet, turn(normal, uSpin)).rgb;
    float light = smoothstep(-0.15, 0.9, dot(normal, SUN));
    float rim = pow(1.0 - max(dot(normal, -ray), 0.0), 3.0);
    vec3 lit = ground * (0.06 + light * 1.1) + vec3(0.35, 0.6, 1.0) * rim * (0.15 + light);
    color.rgb = mix(color.rgb, lit, smoothstep(1.0, 0.99, edge));
  } else {
    color.rgb += vec3(0.3, 0.55, 1.0) * 0.55 * exp(-(edge - 1.0) * 14.0) * smoothstep(-0.9, 0.6, dot(normalize(p), SUN.xy));
  }
}`;

const STAR_VERTEX = `#version 300 es
layout(location = 0) in vec4 aStar;
uniform vec2 uSize;
uniform float uDistance;
uniform float uTime;
out vec3 vColor;
void main() {
  float depth = 1.0 + mod(aStar.z - uDistance, 30.0);
  float small = min(uSize.x, uSize.y);
  gl_Position = vec4(aStar.xy / depth * small / uSize * 2.2, 0.0, 1.0);
  float twinkle = 0.75 + 0.25 * sin(uTime * 2.0 + aStar.w * 40.0);
  gl_PointSize = small * 0.11 * (0.5 + aStar.w) / depth + 3.0;
  float seen = smoothstep(31.0, 22.0, depth) * smoothstep(1.0, 2.0, depth) * twinkle;
  vColor = mix(vec3(0.65, 0.8, 1.0), vec3(1.0, 0.88, 0.7), aStar.w) * seen;
}`;

const STAR_FRAGMENT = `#version 300 es
precision mediump float;
uniform sampler2D uStar;
in vec3 vColor;
out vec4 color;
void main() { color = vec4(vColor * texture(uStar, gl_PointCoord).a, 1.0); }`;

function fail(message) {
  const error = document.getElementById("error");
  error.textContent = message;
  error.hidden = false;
  hint.hidden = speedButton.hidden = true;
}

function program(gl, vertex, fragment) {
  const made = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made));
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(made, i);
    uniforms[name] = gl.getUniformLocation(made, name);
  }
  return { made, uniforms };
}

async function texture(gl, address) {
  const image = new Image();
  // An activity has no origin of its own, so WebGL takes only pictures that were asked for like this.
  image.crossOrigin = "anonymous";
  image.src = address;
  await image.decode();
  const made = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, made);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return made;
}

async function start() {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (gl === null) return fail("This device can’t show 3D graphics (WebGL2).");
  const sky = program(gl, SKY_VERTEX, SKY_FRAGMENT);
  const stars = program(gl, STAR_VERTEX, STAR_FRAGMENT);
  const [planetMap, nebulaMap, starMap] = await Promise.all(["planet.jpg", "nebula.jpg", "star.png"].map((name) => texture(gl, `textures/${name}`)));

  const COUNT = 1400;
  const data = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) data.set([(Math.random() - 0.5) * 24, (Math.random() - 0.5) * 24, Math.random() * 30, Math.random()], i * 4);
  const empty = gl.createVertexArray();
  const field = gl.createVertexArray();
  gl.bindVertexArray(field);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

  const spin = { x: 0.6, y: 0.3, dx: 0.12, dy: 0 };
  let dragged;
  canvas.addEventListener("pointerdown", (event) => {
    dragged = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (dragged === undefined) return;
    const scale = 3 / Math.min(innerWidth, innerHeight);
    const seconds = Math.max((event.timeStamp - dragged.at) / 1000, 0.004);
    const [dx, dy] = [(event.clientX - dragged.x) * scale, (event.clientY - dragged.y) * scale];
    spin.x += dx;
    spin.y = Math.max(-1.3, Math.min(1.3, spin.y + dy));
    spin.dx = Math.max(-4, Math.min(4, dx / seconds));
    dragged = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    hint.classList.add("seen");
  });
  for (const name of ["pointerup", "pointercancel"]) canvas.addEventListener(name, () => { dragged = undefined; });

  let isWarp = false;
  speedButton.addEventListener("click", () => {
    isWarp = !isWarp;
    speedButton.setAttribute("aria-pressed", String(isWarp));
  });

  let speed = 1.2;
  let distance = 0;
  let last = performance.now();
  requestAnimationFrame(function draw(now) {
    const step = Math.min((now - last) / 1000, 0.1);
    last = now;
    speed += ((isWarp ? 16 : 1.2) - speed) * Math.min(step * 2, 1);
    distance = (distance + speed * step) % 30;
    if (dragged === undefined) {
      spin.dx += (0.12 - spin.dx) * Math.min(step * 1.5, 1);
      spin.x += spin.dx * step;
    }

    const ratio = Math.min(devicePixelRatio, 2);
    const [width, height] = [Math.round(canvas.clientWidth * ratio), Math.round(canvas.clientHeight * ratio)];
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    gl.viewport(0, 0, width, height);

    gl.disable(gl.BLEND);
    gl.useProgram(sky.made);
    gl.bindVertexArray(empty);
    gl.uniform2f(sky.uniforms.uSize, width, height);
    gl.uniform2f(sky.uniforms.uSpin, spin.x, spin.y);
    gl.uniform1f(sky.uniforms.uTime, now / 1000);
    gl.uniform1i(sky.uniforms.uPlanet, 0);
    gl.uniform1i(sky.uniforms.uNebula, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, planetMap);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, nebulaMap);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(stars.made);
    gl.bindVertexArray(field);
    gl.uniform2f(stars.uniforms.uSize, width, height);
    gl.uniform1f(stars.uniforms.uDistance, distance);
    gl.uniform1f(stars.uniforms.uTime, now / 1000);
    gl.uniform1i(stars.uniforms.uStar, 2);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, starMap);
    gl.drawArrays(gl.POINTS, 0, COUNT);
    requestAnimationFrame(draw);
  });
}

start().catch((error) => fail(`Something went wrong: ${error.message}`));
