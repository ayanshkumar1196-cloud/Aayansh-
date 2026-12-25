(function () {
  'use strict';

  /* ---------------------------------------------------------
     GLOBAL APP STATE
  --------------------------------------------------------- */
  const state = {
    playing: true,
    wireframe: false,
    speed: 1.0,
    light: 'gold',
    heroScene: 'knot',
    speaking: false,
    speakPulse: 0,
    scrollProgress: 0
  };

  const LIGHT_PRESETS = {
    gold: {
      keyColor: [1.0, 0.84, 0.56],
      rimColor: [0.28, 0.85, 0.80],
      baseColor: [0.76, 0.58, 0.31],
      ambient: [0.10, 0.12, 0.16],
      bgTop: [0.055, 0.070, 0.105],
      wireColor: [0.91, 0.72, 0.42],
      canvasHex1: '#dfa857',
      canvasHex2: '#40d4c8'
    },
    cyan: {
      keyColor: [0.46, 0.92, 0.89],
      rimColor: [0.55, 0.72, 1.0],
      baseColor: [0.28, 0.74, 0.72],
      ambient: [0.08, 0.13, 0.17],
      bgTop: [0.035, 0.078, 0.115],
      wireColor: [0.36, 0.88, 0.83],
      canvasHex1: '#40d4c8',
      canvasHex2: '#89b4ff'
    },
    noir: {
      keyColor: [0.98, 0.96, 0.93],
      rimColor: [0.68, 0.72, 0.78],
      baseColor: [0.70, 0.71, 0.73],
      ambient: [0.11, 0.11, 0.12],
      bgTop: [0.055, 0.055, 0.062],
      wireColor: [0.88, 0.86, 0.82],
      canvasHex1: '#f3efe6',
      canvasHex2: '#8d95a3'
    }
  };

  const PROJECT_INFO = {
    orbital: {
      cat: '3D Web',
      title: 'Cosmic Gyro Engine',
      desc: 'Interlocking precision gimbal rings rotating smoothly around a faceted luminous core. Built with real-time 3-point studio lighting and continuous orbital phase offsets.',
      geo: '3 Torus Gimbal Rings + Octahedral Core',
      shade: 'Blinn-Phong PBR + Fresnel Rim'
    },
    ribbon: {
      cat: 'Interactive',
      title: 'Fluid Wave Ribbon',
      desc: 'A continuous sculptural aerodynamic ribbon twisting smoothly in 3D space. Smooth surface normals catch sweeping metallic highlights from every orbit angle.',
      geo: 'Parametric Twisted Wave Surface',
      shade: 'Studio Key/Rim Specular + Tone Curve'
    },
    prism: {
      cat: '3D Web',
      title: 'Crystal Prism Vault',
      desc: 'A faceted geometric octahedron core framed by orbiting crystalline shards and an angled ring. Designed to showcase clean geometric symmetry.',
      geo: 'Faceted Octahedron + 12 Orbit Shards',
      shade: 'Sharp Facet Normals + Fresnel Edge'
    },
    shutter: {
      cat: 'Creative',
      title: 'Solaris Shutter',
      desc: 'Twelve interlocking aperture blades arranged in a radial iris, gently breathing in synchronized rotation like a futuristic camera lens.',
      geo: '12 Beveled Radial Shutter Blades',
      shade: 'Metallic Brushed Highlight Shader'
    }
  };

  /* ---------------------------------------------------------
     TINY MATRIX MATH (Column-major 4x4)
  --------------------------------------------------------- */
  function mat4Identity() {
    return new Float32Array([
      1,0,0,0,
      0,1,0,0,
      0,0,1,0,
      0,0,0,1
    ]);
  }

  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        out[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return out;
  }

  function mat4Perspective(fov, aspect, near, far) {
    const f = 1.0 / Math.tan(fov / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }

  function mat4Translate(x, y, z) {
    const m = mat4Identity();
    m[12] = x; m[13] = y; m[14] = z;
    return m;
  }

  function mat4Scale(sx, sy, sz) {
    const m = mat4Identity();
    m[0] = sx; m[5] = sy; m[10] = sz;
    return m;
  }

  function mat4RotateX(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    return new Float32Array([
      1,0,0,0,
      0,c,s,0,
      0,-s,c,0,
      0,0,0,1
    ]);
  }

  function mat4RotateY(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    return new Float32Array([
      c,0,-s,0,
      0,1,0,0,
      s,0,c,0,
      0,0,0,1
    ]);
  }

  function mat4RotateZ(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    return new Float32Array([
      c,s,0,0,
      -s,c,0,0,
      0,0,1,0,
      0,0,0,1
    ]);
  }

  function normalize3(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }

  function cross3(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }

  function sub3(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  }

  function makeWireIndices(triIndices) {
    const edges = new Uint16Array(triIndices.length * 2);
    let k = 0;
    for (let i = 0; i < triIndices.length; i += 3) {
      const a = triIndices[i], b = triIndices[i + 1], c = triIndices[i + 2];
      edges[k++] = a; edges[k++] = b;
      edges[k++] = b; edges[k++] = c;
      edges[k++] = c; edges[k++] = a;
    }
    return edges;
  }

  function finalizeMesh(positions, normals, indices) {
    const pos = new Float32Array(positions);
    const nor = new Float32Array(normals);
    const idx = new Uint16Array(indices);
    const wire = makeWireIndices(idx);
    return { positions: pos, normals: nor, indices: idx, wireIndices: wire };
  }

  function appendTransformed(target, src, m) {
    const base = target.positions.length / 3;
    for (let i = 0; i < src.positions.length; i += 3) {
      const x = src.positions[i], y = src.positions[i + 1], z = src.positions[i + 2];
      target.positions.push(
        m[0]*x + m[4]*y + m[8]*z + m[12],
        m[1]*x + m[5]*y + m[9]*z + m[13],
        m[2]*x + m[6]*y + m[10]*z + m[14]
      );
      const nx = src.normals[i], ny = src.normals[i + 1], nz = src.normals[i + 2];
      const rn = normalize3([
        m[0]*nx + m[4]*ny + m[8]*nz,
        m[1]*nx + m[5]*ny + m[9]*nz,
        m[2]*nx + m[6]*ny + m[10]*nz
      ]);
      target.normals.push(rn[0], rn[1], rn[2]);
    }
    for (let i = 0; i < src.indices.length; i++) {
      target.indices.push(src.indices[i] + base);
    }
  }

  /* ---------------------------------------------------------
     PROCEDURAL 3D GEOMETRY BUILDERS
  --------------------------------------------------------- */
  function buildTorus(R, r, segU, segV) {
    const pos = [], nor = [], idx = [];
    for (let i = 0; i <= segU; i++) {
      const u = (i / segU) * Math.PI * 2;
      const cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j <= segV; j++) {
        const v = (j / segV) * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        const x = (R + r * cv) * cu;
        const y = (R + r * cv) * su;
        const z = r * sv;
        pos.push(x, y, z);
        nor.push(cv * cu, cv * su, sv);
      }
    }
    const row = segV + 1;
    for (let i = 0; i < segU; i++) {
      for (let j = 0; j < segV; j++) {
        const a = i * row + j;
        const b = (i + 1) * row + j;
        const c = (i + 1) * row + j + 1;
        const d = i * row + j + 1;
        idx.push(a, b, d, b, c, d);
      }
    }
    return finalizeMesh(pos, nor, idx);
  }

  function buildTorusKnot(p, q, tubularSegs, radialSegs, radius, tube) {
    function pt(u) {
      const cu = Math.cos(u), su = Math.sin(u);
      const qu = (q / p) * u;
      const cq = Math.cos(qu), sq = Math.sin(qu);
      const rr = radius * (2 + cq) * 0.5;
      return [rr * cu, rr * su, radius * 0.5 * sq];
    }
    const pos = [], nor = [], idx = [];
    for (let i = 0; i <= tubularSegs; i++) {
      const u = (i / tubularSegs) * p * Math.PI * 2;
      const P = pt(u);
      const P2 = pt(u + 0.01);
      const T = normalize3(sub3(P2, P));
      const Nref = [0, 0, 1];
      let B = normalize3(cross3(T, Nref));
      if (Math.hypot(B[0], B[1], B[2]) < 0.01) B = [1, 0, 0];
      const N = normalize3(cross3(B, T));
      for (let j = 0; j <= radialSegs; j++) {
        const v = (j / radialSegs) * Math.PI * 2;
        const cv = -Math.cos(v), sv = Math.sin(v);
        const nx = cv * N[0] + sv * B[0];
        const ny = cv * N[1] + sv * B[1];
        const nz = cv * N[2] + sv * B[2];
        pos.push(P[0] + tube * nx, P[1] + tube * ny, P[2] + tube * nz);
        nor.push(nx, ny, nz);
      }
    }
    const row = radialSegs + 1;
    for (let i = 0; i < tubularSegs; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * row + j;
        const b = (i + 1) * row + j;
        const c = (i + 1) * row + j + 1;
        const d = i * row + j + 1;
        idx.push(a, b, d, b, c, d);
      }
    }
    return finalizeMesh(pos, nor, idx);
  }

  function buildOctahedron(scale) {
    const s = scale;
    const verts = [
      [0, s, 0], [s, 0, 0], [0, 0, s],
      [-s, 0, 0], [0, 0, -s], [0, -s, 0]
    ];
    const tris = [
      [0,2,1], [0,1,4], [0,4,3], [0,3,2],
      [5,1,2], [5,4,1], [5,3,4], [5,2,3]
    ];
    const pos = [], nor = [], idx = [];
    let k = 0;
    for (const t of tris) {
      const a = verts[t[0]], b = verts[t[1]], c = verts[t[2]];
      const n = normalize3(cross3(sub3(b, a), sub3(c, a)));
      for (const p of [a, b, c]) {
        pos.push(p[0], p[1], p[2]);
        nor.push(n[0], n[1], n[2]);
        idx.push(k++);
      }
    }
    return finalizeMesh(pos, nor, idx);
  }

  function buildBox(w, h, d) {
    const hw = w/2, hh = h/2, hd = d/2;
    const faces = [
      { n: [0,0,1],  v: [[-hw,-hh,hd],[hw,-hh,hd],[hw,hh,hd],[-hw,hh,hd]] },
      { n: [0,0,-1], v: [[hw,-hh,-hd],[-hw,-hh,-hd],[-hw,hh,-hd],[hw,hh,-hd]] },
      { n: [1,0,0],  v: [[hw,-hh,hd],[hw,-hh,-hd],[hw,hh,-hd],[hw,hh,hd]] },
      { n: [-1,0,0], v: [[-hw,-hh,-hd],[-hw,-hh,hd],[-hw,hh,hd],[-hw,hh,-hd]] },
      { n: [0,1,0],  v: [[-hw,hh,hd],[hw,hh,hd],[hw,hh,-hd],[-hw,hh,-hd]] },
      { n: [0,-1,0], v: [[-hw,-hh,-hd],[hw,-hh,-hd],[hw,-hh,hd],[-hw,-hh,hd]] }
    ];
    const pos = [], nor = [], idx = [];
    let k = 0;
    for (const f of faces) {
      for (const v of f.v) {
        pos.push(v[0], v[1], v[2]);
        nor.push(f.n[0], f.n[1], f.n[2]);
      }
      idx.push(k, k+1, k+2, k, k+2, k+3);
      k += 4;
    }
    return finalizeMesh(pos, nor, idx);
  }

  function buildWaveRibbon() {
    const uSeg = 72, vSeg = 14;
    const pos = [], nor = [], idx = [];
    for (let i = 0; i <= uSeg; i++) {
      const u = (i / uSeg) * Math.PI * 2;
      const twist = u * 1.5;
      const R = 1.25 + 0.18 * Math.sin(u * 3);
      for (let j = 0; j <= vSeg; j++) {
        const v = ((j / vSeg) - 0.5) * 0.68;
        const ct = Math.cos(twist), st = Math.sin(twist);
        const cu = Math.cos(u), su = Math.sin(u);
        const radial = R + v * ct;
        const x = radial * cu;
        const y = radial * su;
        const z = v * st + 0.24 * Math.sin(u * 2);
        pos.push(x, y, z);
        const nx = st * cu;
        const ny = st * su;
        const nz = -ct;
        const nn = normalize3([nx, ny, nz]);
        nor.push(nn[0], nn[1], nn[2]);
      }
    }
    const row = vSeg + 1;
    for (let i = 0; i < uSeg; i++) {
      for (let j = 0; j < vSeg; j++) {
        const a = i * row + j;
        const b = (i + 1) * row + j;
        const c = (i + 1) * row + j + 1;
        const d = i * row + j + 1;
        idx.push(a, b, d, b, c, d);
      }
    }
    return finalizeMesh(pos, nor, idx);
  }

  function buildOrbitalScene() {
    const acc = { positions: [], normals: [], indices: [] };
    appendTransformed(acc, buildTorus(1.42, 0.085, 64, 16), mat4RotateX(0.35));
    appendTransformed(acc, buildTorus(1.06, 0.08, 56, 14), mat4Mul(mat4RotateY(0.85), mat4RotateX(1.15)));
    appendTransformed(acc, buildTorus(0.72, 0.068, 48, 12), mat4Mul(mat4RotateZ(0.6), mat4RotateY(1.35)));
    appendTransformed(acc, buildOctahedron(0.42), mat4Identity());
    return finalizeMesh(acc.positions, acc.normals, acc.indices);
  }

  function buildPrismScene() {
    const acc = { positions: [], normals: [], indices: [] };
    appendTransformed(acc, buildOctahedron(0.88), mat4Mul(mat4Scale(0.82, 1.35, 0.82), mat4RotateY(0.3)));
    appendTransformed(acc, buildTorus(1.48, 0.055, 60, 12), mat4RotateX(1.22));
    const shard = buildOctahedron(0.16);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = 1.48;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * 0.48;
      const z = Math.sin(a) * r;
      const m = mat4Mul(mat4Translate(x, y, z), mat4Mul(mat4RotateY(a), mat4Scale(0.8, 1.45, 0.8)));
      appendTransformed(acc, shard, m);
    }
    return finalizeMesh(acc.positions, acc.normals, acc.indices);
  }

  function buildShutterScene() {
    const acc = { positions: [], normals: [], indices: [] };
    appendTransformed(acc, buildTorus(1.52, 0.075, 64, 14), mat4Identity());
    const blade = buildBox(0.96, 0.30, 0.085);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      let m = mat4RotateZ(a);
      m = mat4Mul(m, mat4Translate(0.94, 0.28, (i % 2 === 0 ? 0.05 : -0.05)));
      m = mat4Mul(m, mat4RotateZ(0.62));
      m = mat4Mul(m, mat4RotateX(0.32));
      appendTransformed(acc, blade, m);
    }
    appendTransformed(acc, buildOctahedron(0.32), mat4Identity());
    return finalizeMesh(acc.positions, acc.normals, acc.indices);
  }

  function buildPolyMatrix() {
    const acc = { positions: [], normals: [], indices: [] };
    appendTransformed(acc, buildOctahedron(1.18), mat4Identity());
    appendTransformed(acc, buildTorus(1.55, 0.045, 56, 10), mat4RotateX(Math.PI / 3));
    appendTransformed(acc, buildTorus(1.55, 0.045, 56, 10), mat4Mul(mat4RotateY(Math.PI / 3), mat4RotateX(0.5)));
    return finalizeMesh(acc.positions, acc.normals, acc.indices);
  }

  const GEOMETRIES = {
    knot: buildTorusKnot(2, 3, 128, 18, 1.18, 0.26),
    orbital: buildOrbitalScene(),
    prism: buildPrismScene(),
    ribbon: buildWaveRibbon(),
    shutter: buildShutterScene(),
    poly: buildPolyMatrix()
  };

  /* ---------------------------------------------------------
     WEBGL SHADERS (Studio 3-point lighting + Fresnel + ACES)
  --------------------------------------------------------- */
  const VS_SRC = `
    attribute vec3 aPos;
    attribute vec3 aNor;
    uniform mat4 uModel;
    uniform mat4 uViewProj;
    varying vec3 vWorldPos;
    varying vec3 vWorldNor;
    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vWorldNor = normalize(mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNor);
      gl_Position = uViewProj * wp;
    }
  `;

  const FS_SRC = `
    precision mediump float;
    varying vec3 vWorldPos;
    varying vec3 vWorldNor;
    uniform vec3 uCamPos;
    uniform vec3 uKeyColor;
    uniform vec3 uRimColor;
    uniform vec3 uBaseColor;
    uniform vec3 uAmbient;
    uniform float uIsWire;
    uniform vec3 uWireColor;
    uniform float uPulse;

    vec3 aces(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      if (uIsWire > 0.5) {
        gl_FragColor = vec4(uWireColor * (0.95 + 0.25 * uPulse), 0.85);
        return;
      }
      vec3 N = normalize(vWorldNor);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(uCamPos - vWorldPos);

      vec3 Lkey = normalize(vec3(2.8, 3.4, 3.2));
      vec3 Lrim = normalize(vec3(-3.2, 1.1, -2.2));
      vec3 Lfill = normalize(vec3(0.2, -2.5, 1.5));

      float dKey = max(dot(N, Lkey), 0.0);
      float dRim = max(dot(N, Lrim), 0.0);
      float dFill = max(dot(N, Lfill), 0.0);

      vec3 Hkey = normalize(Lkey + V);
      float sKey = pow(max(dot(N, Hkey), 0.0), 42.0);
      vec3 Hrim = normalize(Lrim + V);
      float sRim = pow(max(dot(N, Hrim), 0.0), 22.0);

      float fres = pow(1.0 - max(dot(N, V), 0.0), 3.2);
      float hemi = 0.5 + 0.5 * N.y;

      vec3 col = uBaseColor * uAmbient * (0.7 + 0.6 * hemi);
      col += uBaseColor * uKeyColor * dKey * 1.12;
      col += uKeyColor * sKey * 1.35;
      col += uRimColor * dRim * 0.58;
      col += uRimColor * sRim * 0.65;
      col += uBaseColor * 0.16 * dFill;
      col += mix(uRimColor, uKeyColor, 0.32) * fres * (0.72 + 0.45 * uPulse);

      col = aces(col);
      col = pow(col, vec3(1.0 / 2.2));
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function compileShader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  /* ---------------------------------------------------------
     REUSABLE 3D VIEWPORT CLASS (WebGL + Canvas2D Fallback)
  --------------------------------------------------------- */
  class Viewport3D {
    constructor(canvas, sceneName, options = {}) {
      this.canvas = canvas;
      this.sceneName = sceneName;
      this.distance = options.distance || 4.15;
      this.offsetX = options.offsetX || 0;
      this.baseRotX = options.rotX !== undefined ? options.rotX : 0.38;
      this.baseRotY = options.rotY !== undefined ? options.rotY : 0.45;
      this.rotX = this.baseRotX;
      this.rotY = this.baseRotY;
      this.velX = 0;
      this.velY = 0;
      this.localWire = null;
      this.autoSpin = options.autoSpin !== undefined ? options.autoSpin : 0.52;
      this.visible = true;
      this.dragging = false;
      this.lastX = 0;
      this.lastY = 0;
      this.time = Math.random() * 10;

      this.gl = null;
      this.ctx2d = null;
      this.buffers = {};

      try {
        const gl = canvas.getContext('webgl', { antialias: true, alpha: true, powerPreference: 'high-performance' }) ||
                   canvas.getContext('experimental-webgl', { antialias: true, alpha: true });
        if (gl) {
          const vs = compileShader(gl, gl.VERTEX_SHADER, VS_SRC);
          const fs = compileShader(gl, gl.FRAGMENT_SHADER, FS_SRC);
          if (vs && fs) {
            const prog = gl.createProgram();
            gl.attachShader(prog, vs);
            gl.attachShader(prog, fs);
            gl.linkProgram(prog);
            if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
              this.gl = gl;
              this.prog = prog;
              this.loc = {
                aPos: gl.getAttribLocation(prog, 'aPos'),
                aNor: gl.getAttribLocation(prog, 'aNor'),
                uModel: gl.getUniformLocation(prog, 'uModel'),
                uViewProj: gl.getUniformLocation(prog, 'uViewProj'),
                uCamPos: gl.getUniformLocation(prog, 'uCamPos'),
                uKeyColor: gl.getUniformLocation(prog, 'uKeyColor'),
                uRimColor: gl.getUniformLocation(prog, 'uRimColor'),
                uBaseColor: gl.getUniformLocation(prog, 'uBaseColor'),
                uAmbient: gl.getUniformLocation(prog, 'uAmbient'),
                uIsWire: gl.getUniformLocation(prog, 'uIsWire'),
                uWireColor: gl.getUniformLocation(prog, 'uWireColor'),
                uPulse: gl.getUniformLocation(prog, 'uPulse')
              };
              this.uploadGeometry(sceneName);
            }
          }
        }
      } catch (err) {
        this.gl = null;
      }

      if (!this.gl) {
        this.ctx2d = canvas.getContext('2d');
      }

      this.resize();
      if (options.interactive) {
        this.bindDrag(options.dragTarget || canvas);
      }
    }

    uploadGeometry(name) {
      if (!this.gl || this.buffers[name]) return;
      const gl = this.gl;
      const g = GEOMETRIES[name];
      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, g.positions, gl.STATIC_DRAW);

      const norBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, norBuf);
      gl.bufferData(gl.ARRAY_BUFFER, g.normals, gl.STATIC_DRAW);

      const idxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.indices, gl.STATIC_DRAW);

      const wireBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wireBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.wireIndices, gl.STATIC_DRAW);

      this.buffers[name] = {
        posBuf, norBuf, idxBuf, wireBuf,
        count: g.indices.length,
        wireCount: g.wireIndices.length
      };
    }

    setScene(name) {
      this.sceneName = name;
      if (this.gl) this.uploadGeometry(name);
    }

    resetAngle() {
      this.rotX = this.baseRotX;
      this.rotY = this.baseRotY;
      this.velX = 0;
      this.velY = 0;
    }

    bindDrag(el) {
      el.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button, a, input, select')) return;
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      });
      window.addEventListener('pointermove', (e) => {
        if (!this.dragging) return;
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.velY = dx * 0.009;
        this.velX = dy * 0.009;
        this.rotY += this.velY;
        this.rotX += this.velX;
      });
      window.addEventListener('pointerup', () => {
        this.dragging = false;
      });
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
    }

    render(dt, useHeroParallax = false) {
      if (!this.visible) return;
      const w = this.canvas.width;
      const h = this.canvas.height;
      if (!w || !h) return;

      if (state.playing) {
        this.time += dt * state.speed;
        if (!this.dragging) {
          this.rotY += dt * this.autoSpin * state.speed;
        }
      }

      if (!this.dragging) {
        this.rotY += this.velY;
        this.rotX += this.velX;
        this.velX *= 0.91;
        this.velY *= 0.91;
      }

      const preset = LIGHT_PRESETS[state.light];
      const isWire = this.localWire !== null ? this.localWire : state.wireframe;
      const breath = 1.0 + 0.03 * Math.sin(this.time * 1.6) + state.speakPulse * 0.14;
      const dynDist = useHeroParallax ? this.distance + state.scrollProgress * 1.6 : this.distance;
      const aspect = w / h;

      let m = mat4Translate(this.offsetX * (aspect > 1.1 ? 1 : 0), Math.sin(this.time * 1.1) * 0.08, 0);
      m = mat4Mul(m, mat4RotateY(this.rotY));
      m = mat4Mul(m, mat4RotateX(this.rotX + Math.sin(this.time * 0.7) * 0.14));
      m = mat4Mul(m, mat4Scale(breath, breath, breath));

      const proj = mat4Perspective(0.76, aspect, 0.1, 40.0);
      const view = mat4Translate(0, 0, -dynDist);
      const vp = mat4Mul(proj, view);

      if (this.gl) {
        const gl = this.gl;
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.useProgram(this.prog);

        const b = this.buffers[this.sceneName];
        gl.bindBuffer(gl.ARRAY_BUFFER, b.posBuf);
        gl.enableVertexAttribArray(this.loc.aPos);
        gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, b.norBuf);
        gl.enableVertexAttribArray(this.loc.aNor);
        gl.vertexAttribPointer(this.loc.aNor, 3, gl.FLOAT, false, 0, 0);

        gl.uniformMatrix4fv(this.loc.uModel, false, m);
        gl.uniformMatrix4fv(this.loc.uViewProj, false, vp);
        gl.uniform3f(this.loc.uCamPos, 0, 0, dynDist);
        gl.uniform3fv(this.loc.uKeyColor, preset.keyColor);
        gl.uniform3fv(this.loc.uRimColor, preset.rimColor);
        gl.uniform3fv(this.loc.uBaseColor, preset.baseColor);
        gl.uniform3fv(this.loc.uAmbient, preset.ambient);
        gl.uniform3fv(this.loc.uWireColor, preset.wireColor);
        gl.uniform1f(this.loc.uPulse, state.speakPulse);

        if (isWire) {
          gl.uniform1f(this.loc.uIsWire, 1.0);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.wireBuf);
          gl.drawElements(gl.LINES, b.wireCount, gl.UNSIGNED_SHORT, 0);
        } else {
          gl.uniform1f(this.loc.uIsWire, 0.0);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.idxBuf);
          gl.drawElements(gl.TRIANGLES, b.count, gl.UNSIGNED_SHORT, 0);
        }
      } else if (this.ctx2d) {
        this.renderFallback2D(m, vp, w, h, preset, isWire);
      }
    }

    renderFallback2D(m, vp, w, h, preset, isWire) {
      const ctx = this.ctx2d;
      ctx.clearRect(0, 0, w, h);
      const g = GEOMETRIES[this.sceneName];
      const mvp = mat4Mul(vp, m);
      const pos = g.positions;
      const nor = g.normals;
      const idx = g.indices;

      const tris = [];
      for (let i = 0; i < idx.length; i += 3) {
        const ia = idx[i]*3, ib = idx[i+1]*3, ic = idx[i+2]*3;
        const pts = [];
        let avgZ = 0;
        for (const j of [ia, ib, ic]) {
          const x = pos[j], y = pos[j+1], z = pos[j+2];
          const cx = mvp[0]*x + mvp[4]*y + mvp[8]*z + mvp[12];
          const cy = mvp[1]*x + mvp[5]*y + mvp[9]*z + mvp[13];
          const cz = mvp[2]*x + mvp[6]*y + mvp[10]*z + mvp[14];
          const cw = mvp[3]*x + mvp[7]*y + mvp[11]*z + mvp[15] || 1;
          pts.push([(cx/cw * 0.5 + 0.5) * w, (-cy/cw * 0.5 + 0.5) * h]);
          avgZ += cz/cw;
        }
        const nx = m[0]*nor[ia] + m[4]*nor[ia+1] + m[8]*nor[ia+2];
        const ny = m[1]*nor[ia] + m[5]*nor[ia+1] + m[9]*nor[ia+2];
        const nz = m[2]*nor[ia] + m[6]*nor[ia+1] + m[10]*nor[ia+2];
        const lum = Math.max(0.12, (nx*0.5 + ny*0.6 + nz*0.65));
        tris.push({ pts, z: avgZ, lum });
      }
      tris.sort((a, b) => b.z - a.z);
      for (const t of tris) {
        ctx.beginPath();
        ctx.moveTo(t.pts[0][0], t.pts[0][1]);
        ctx.lineTo(t.pts[1][0], t.pts[1][1]);
        ctx.lineTo(t.pts[2][0], t.pts[2][1]);
        ctx.closePath();
        if (isWire) {
          ctx.strokeStyle = preset.canvasHex1;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        } else {
          const r = Math.min(255, Math.round(preset.keyColor[0] * 215 * t.lum));
          const gg = Math.min(255, Math.round(preset.keyColor[1] * 215 * t.lum));
          const bb = Math.min(255, Math.round(preset.keyColor[2] * 215 * t.lum));
          ctx.fillStyle = `rgb(${r},${gg},${bb})`;
          ctx.fill();
        }
      }
    }
  }

  /* ---------------------------------------------------------
     INITIALIZE 3D VIEWPORTS
  --------------------------------------------------------- */
  const viewports = [];

  const heroVP = new Viewport3D(document.getElementById('heroCanvas'), 'knot', {
    distance: 4.35,
    offsetX: 0.28,
    rotX: 0.34,
    rotY: 0.45,
    autoSpin: 0.42,
    interactive: true,
    dragTarget: document.getElementById('heroCanvasWrap')
  });
  viewports.push(heroVP);

  const engineBadge = document.getElementById('engineBadge');
  if (engineBadge) {
    engineBadge.textContent = heroVP.gl ? 'WebGL 3D Active' : '3D Canvas Engine Active';
  }

  const cardCanvases = document.querySelectorAll('.work-stage canvas');
  cardCanvases.forEach((cv) => {
    const vp = new Viewport3D(cv, cv.dataset.scene, {
      distance: 4.1,
      rotX: 0.42,
      rotY: 0.3,
      autoSpin: 0.65
    });
    viewports.push(vp);
  });

  const polyVP = new Viewport3D(document.getElementById('polyCanvas'), 'poly', {
    distance: 4.2,
    rotX: 0.35,
    rotY: 0.2,
    autoSpin: 0.55,
    interactive: true,
    dragTarget: document.getElementById('polyStage')
  });
  viewports.push(polyVP);

  const modalVP = new Viewport3D(document.getElementById('modalCanvas'), 'orbital', {
    distance: 3.9,
    rotX: 0.38,
    rotY: 0.5,
    autoSpin: 0.48,
    interactive: true,
    dragTarget: document.getElementById('modalStage')
  });
  modalVP.visible = false;
  viewports.push(modalVP);

  /* Pause offscreen card viewports */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const vp = viewports.find((v) => v.canvas === entry.target);
        if (vp && vp !== modalVP) vp.visible = entry.isIntersecting;
      });
    }, { threshold: 0.05 });
    viewports.forEach((vp) => {
      if (vp !== modalVP) io.observe(vp.canvas);
    });
  }

  /* ---------------------------------------------------------
     3D AUDIO-REACTIVE RING VISUALIZER (Voice Intro)
  --------------------------------------------------------- */
  const vizCanvas = document.getElementById('voiceVizCanvas');
  const vizCtx = vizCanvas.getContext('2d');
  let vizTime = 0;

  function resizeViz() {
    const r = vizCanvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    vizCanvas.width = Math.round(r.width * dpr);
    vizCanvas.height = Math.round(r.height * dpr);
  }
  resizeViz();

  function drawViz(dt) {
    vizTime += dt;
    const target = state.speaking ? (0.62 + 0.38 * Math.abs(Math.sin(vizTime * 9.5) * Math.cos(vizTime * 4.2))) : 0;
    state.speakPulse += (target - state.speakPulse) * Math.min(1, dt * 8);

    const w = vizCanvas.width, h = vizCanvas.height;
    if (!w || !h) return;
    vizCtx.clearRect(0, 0, w, h);

    const cx = w / 2, cy = h / 2;
    const minDim = Math.min(w, h);
    const baseR = minDim * 0.255;
    const preset = LIGHT_PRESETS[state.light];

    // Orbiting halo rings
    for (let ring = 0; ring < 3; ring++) {
      const r = baseR + (ring + 1) * minDim * 0.068 + state.speakPulse * (ring + 1) * minDim * 0.024;
      vizCtx.beginPath();
      vizCtx.ellipse(
        cx, cy, r, r * (0.58 + ring * 0.14),
        vizTime * (ring % 2 === 0 ? 0.55 : -0.45) + ring * 0.9,
        0, Math.PI * 2
      );
      vizCtx.strokeStyle = ring % 2 === 0 ? preset.canvasHex1 : preset.canvasHex2;
      vizCtx.globalAlpha = 0.22 + state.speakPulse * 0.45;
      vizCtx.lineWidth = Math.max(1.2, minDim * 0.005);
      vizCtx.stroke();
    }
    vizCtx.globalAlpha = 1;

    // Radial audio bars
    const bars = 44;
    for (let i = 0; i < bars; i++) {
      const ang = (i / bars) * Math.PI * 2 + vizTime * 0.25;
      const wave = Math.abs(Math.sin(vizTime * 6.5 + i * 0.55)) * 0.65 +
                   Math.abs(Math.cos(vizTime * 3.8 - i * 0.3)) * 0.35;
      const len = minDim * (0.022 + state.speakPulse * 0.115 * wave);
      const x1 = cx + Math.cos(ang) * (baseR + 6);
      const y1 = cy + Math.sin(ang) * (baseR + 6);
      const x2 = cx + Math.cos(ang) * (baseR + 6 + len);
      const y2 = cy + Math.sin(ang) * (baseR + 6 + len);
      vizCtx.beginPath();
      vizCtx.moveTo(x1, y1);
      vizCtx.lineTo(x2, y2);
      vizCtx.strokeStyle = i % 3 === 0 ? preset.canvasHex2 : preset.canvasHex1;
      vizCtx.globalAlpha = 0.36 + state.speakPulse * 0.58;
      vizCtx.lineWidth = Math.max(1.5, minDim * 0.008);
      vizCtx.lineCap = 'round';
      vizCtx.stroke();
    }
    vizCtx.globalAlpha = 1;
  }

  /* ---------------------------------------------------------
     MAIN ANIMATION LOOP
  --------------------------------------------------------- */
  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    for (const vp of viewports) {
      vp.render(dt, vp === heroVP);
    }
    drawViz(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.addEventListener('resize', () => {
    viewports.forEach((vp) => vp.resize());
    resizeViz();
  });

  /* ---------------------------------------------------------
     3D HOLOGRAPHIC PORTRAIT CARD TILT
  --------------------------------------------------------- */
  const holoCard = document.getElementById('holoCard');
  const holoSheen = document.getElementById('holoSheen');
  if (holoCard) {
    holoCard.addEventListener('pointermove', (e) => {
      const r = holoCard.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const rx = (0.5 - py) * 16;
      const ry = (px - 0.5) * 18;
      holoCard.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(1.02)`;
      holoSheen.style.setProperty('--sx', `${(px * 100).toFixed(1)}%`);
      holoSheen.style.setProperty('--sy', `${(py * 100).toFixed(1)}%`);
    });
    holoCard.addEventListener('pointerleave', () => {
      holoCard.style.transform = 'rotateX(0deg) rotateY(0deg) scale(1)';
    });
  }

  /* ---------------------------------------------------------
     UI CONTROLS: SCENE, MOTION, WIREFRAME, LIGHTING, FILTER
  --------------------------------------------------------- */
  document.querySelectorAll('.scene-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.scene-tab').forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      heroVP.setScene(btn.dataset.scene);
    });
  });

  const playToggleBtn = document.getElementById('playToggleBtn');
  playToggleBtn.addEventListener('click', () => {
    state.playing = !state.playing;
    playToggleBtn.textContent = state.playing ? 'Pause Motion' : 'Resume Motion';
    playToggleBtn.classList.toggle('active', state.playing);
  });

  const wireToggleBtn = document.getElementById('wireToggleBtn');
  wireToggleBtn.addEventListener('click', () => {
    state.wireframe = !state.wireframe;
    wireToggleBtn.textContent = `Wireframe: ${state.wireframe ? 'On' : 'Off'}`;
    wireToggleBtn.classList.toggle('active', state.wireframe);
  });

  const speedSlider = document.getElementById('speedSlider');
  const speedReadout = document.getElementById('speedReadout');
  speedSlider.addEventListener('input', () => {
    state.speed = parseFloat(speedSlider.value);
    speedReadout.textContent = `${state.speed.toFixed(1)}x`;
  });

  document.querySelectorAll('[data-light-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.lightBtn;
      state.light = mode;
      document.body.dataset.light = mode;
      document.querySelectorAll('[data-light-btn]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.filter;
      document.querySelectorAll('.filter-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.work-card').forEach((card) => {
        const match = f === 'all' || card.dataset.category === f;
        card.classList.toggle('hidden', !match);
      });
    });
  });

  /* ---------------------------------------------------------
     3D INSPECTOR MODAL
  --------------------------------------------------------- */
  const modal = document.getElementById('projectModal');
  const modalCloseBtn = document.getElementById('modalCloseBtn');
  const modalWireBtn = document.getElementById('modalWireBtn');
  const modalResetBtn = document.getElementById('modalResetBtn');

  function openProject(key) {
    const info = PROJECT_INFO[key];
    if (!info) return;
    document.getElementById('modalCat').textContent = info.cat;
    document.getElementById('modalTitle').textContent = info.title;
    document.getElementById('modalDesc').textContent = info.desc;
    document.getElementById('modalGeo').textContent = info.geo;
    document.getElementById('modalShade').textContent = info.shade;
    modalVP.setScene(key);
    modalVP.localWire = null;
    modalVP.resetAngle();
    modalWireBtn.textContent = `Wireframe: ${state.wireframe ? 'On' : 'Off'}`;
    modalWireBtn.classList.toggle('active', state.wireframe);
    modal.classList.add('open');
    modalVP.visible = true;
    setTimeout(() => modalVP.resize(), 10);
  }

  function closeProject() {
    modal.classList.remove('open');
    modalVP.visible = false;
  }

  document.querySelectorAll('.work-card').forEach((card) => {
    card.addEventListener('click', () => openProject(card.dataset.project));
  });
  modalCloseBtn.addEventListener('click', closeProject);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeProject();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('open')) closeProject();
  });
  modalWireBtn.addEventListener('click', () => {
    const cur = modalVP.localWire !== null ? modalVP.localWire : state.wireframe;
    modalVP.localWire = !cur;
    modalWireBtn.textContent = `Wireframe: ${modalVP.localWire ? 'On' : 'Off'}`;
    modalWireBtn.classList.toggle('active', modalVP.localWire);
  });
  modalResetBtn.addEventListener('click', () => modalVP.resetAngle());

  /* ---------------------------------------------------------
     VOICE INTRO (WEB SPEECH API + PULSE FALLBACK)
  --------------------------------------------------------- */
  const INTRO_TEXT =
    'Hi! I am Ayansh Kumar, a student of Class 5A at DAV Public School, Saharsa, Bihar. ' +
    'I love coding and creating 3D animated websites. ' +
    'If you need a website, please send me an email at ayanshkumar.1196@gmail.com.';

  const voiceStatus = document.getElementById('voiceStatus');
  let pulseTimer = null;

  function stopIntro() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    clearTimeout(pulseTimer);
    state.speaking = false;
    voiceStatus.textContent = 'Ready to speak';
  }

  function playIntro() {
    stopIntro();
    if ('speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(INTRO_TEXT);
      utter.lang = 'en-IN';
      utter.rate = 0.98;
      utter.pitch = 1.05;
      utter.onstart = () => {
        state.speaking = true;
        voiceStatus.textContent = 'Speaking intro...';
      };
      utter.onend = () => {
        state.speaking = false;
        voiceStatus.textContent = 'Intro finished';
      };
      utter.onerror = () => {
        state.speaking = false;
        voiceStatus.textContent = 'Voice unavailable in this browser';
      };
      state.speaking = true;
      voiceStatus.textContent = 'Speaking intro...';
      window.speechSynthesis.speak(utter);
    } else {
      state.speaking = true;
      voiceStatus.textContent = 'Animating visualizer (speech API unavailable)';
      pulseTimer = setTimeout(() => {
        state.speaking = false;
        voiceStatus.textContent = 'Preview finished';
      }, 4200);
    }
  }

  document.getElementById('playIntroBtn').addEventListener('click', playIntro);
  document.getElementById('heroVoiceBtn').addEventListener('click', () => {
    document.getElementById('avatar').scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(playIntro, 380);
  });
  document.getElementById('stopIntroBtn').addEventListener('click', stopIntro);

  /* ---------------------------------------------------------
     HEADER SCROLL, MOBILE MENU & SCROLL REVEAL
  --------------------------------------------------------- */
  const header = document.getElementById('siteHeader');
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    header.classList.toggle('scrolled', y > 24);
    state.scrollProgress = Math.min(1, y / Math.max(1, window.innerHeight));
  }, { passive: true });

  const mobileToggle = document.getElementById('mobileToggle');
  const mobileDrawer = document.getElementById('mobileDrawer');
  mobileToggle.addEventListener('click', () => {
    const open = mobileDrawer.classList.toggle('open');
    mobileToggle.setAttribute('aria-expanded', String(open));
  });
  mobileDrawer.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => {
      mobileDrawer.classList.remove('open');
      mobileToggle.setAttribute('aria-expanded', 'false');
    });
  });

  if ('IntersectionObserver' in window) {
    const revIO = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          revIO.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll('.reveal').forEach((el) => revIO.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('visible'));
  }

  /* ---------------------------------------------------------
     CONTACT COPY & MAILTO BUILDER
  --------------------------------------------------------- */
  const copyEmailBtn = document.getElementById('copyEmailBtn');
  copyEmailBtn.addEventListener('click', async () => {
    const email = 'ayanshkumar.1196@gmail.com';
    try {
      await navigator.clipboard.writeText(email);
      copyEmailBtn.textContent = 'Copied!';
    } catch (err) {
      copyEmailBtn.textContent = email;
    }
    setTimeout(() => { copyEmailBtn.textContent = 'Copy Email'; }, 2200);
  });

  const contactForm = document.getElementById('contactForm');
  const formFeedback = document.getElementById('formFeedback');
  contactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('senderName').value.trim();
    const email = document.getElementById('senderEmail').value.trim();
    const type = document.getElementById('projectType').value;
    const msg = document.getElementById('projectMsg').value.trim();
    const subject = encodeURIComponent(`Website Request (${type}) — from ${name}`);
    const body = encodeURIComponent(
      `Hi Ayansh,\n\nI'd like to talk about building a website.\n\n` +
      `Name: ${name}\nEmail: ${email}\nProject Type: ${type}\n\nMessage:\n${msg}\n`
    );
    window.location.href = `mailto:ayanshkumar.1196@gmail.com?subject=${subject}&body=${body}`;
    formFeedback.textContent = 'Opening your email app with a ready-to-send draft for ayanshkumar.1196@gmail.com!';
  });
})();
