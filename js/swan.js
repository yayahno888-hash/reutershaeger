/* Reutershäger Tagespflege – 3D-Schwan auf dem Teich (three.js r160, ohne Build).
   Der Schwan ist komplett im Code modelliert (keine Modelldatei).
   Wasser: eigene Spiegelung (zweite Kamera unter der Wasserlinie) + Wellen-Shader.
   API:  window.SwanScene.init(canvas) -> Promise<{ setProgress(p), setPointer(x,y), destroy() } | null>
*/
(function () {
  'use strict';

  function loadThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'js/vendor/three.min.js';
      s.onload = function () { resolve(window.THREE); };
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function webglOK() {
    try {
      var c = document.createElement('canvas');
      var gl = window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'));
      if (!gl) return false;
      // Ohne Grafikkarte (Software-Rendering, z. B. alte PCs ohne Treiber, virtuelle Maschinen)
      // würde der Prozessor jedes Bild selbst zeichnen -> lieber gleich den Logo-Schwan zeigen
      var info = gl.getExtension('WEBGL_debug_renderer_info');
      var name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      if (/swiftshader|llvmpipe|softpipe|software|microsoft basic render/i.test(name) && !/[?&]gfx=/.test(location.search)) return false;
      return true;
    } catch (e) { return false; }
  }

  var smooth = function (a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  /* Feine Federstruktur als Bump-Map: Reihen kleiner Schuppenbögen */
  function makeFeatherTexture(THREE) {
    var c = document.createElement('canvas'); c.width = c.height = 512;
    var x = c.getContext('2d');
    x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 512);
    var sx = 32, sy = 22;
    for (var row = -1; row < 512 / sy + 1; row++) {
      for (var col = -1; col < 512 / sx + 1; col++) {
        var cx = col * sx + (row % 2 ? sx / 2 : 0), cy = row * sy;
        var g = x.createRadialGradient(cx, cy, 2, cx, cy, sx * 0.62);
        g.addColorStop(0, 'rgba(150,150,150,1)');
        g.addColorStop(0.8, 'rgba(128,128,128,1)');
        g.addColorStop(1, 'rgba(96,96,96,1)');
        x.fillStyle = g;
        x.beginPath(); x.arc(cx, cy, sx * 0.62, 0, Math.PI); x.fill();
      }
    }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(7, 4);
    return t;
  }

  /* ---------------- Schwan modellieren ---------------- */
  function buildSwan(THREE) {
    var swan = new THREE.Group();

    var featherTex = makeFeatherTexture(THREE);
    var feather = new THREE.MeshPhysicalMaterial({
      color: 0xf6f2ea, roughness: 0.72, metalness: 0,
      sheen: 0.8, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xfff1da),
      bumpMap: featherTex, bumpScale: 1.2
    });
    var plume = feather.clone();
    plume.bumpMap = null;
    plume.color = new THREE.Color(0xf9f6f0);
    var orange = new THREE.MeshStandardMaterial({ color: 0xe0692e, roughness: 0.45 });
    var black = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.35 });

    // Körper: verformte Kugel (vorn = +x)
    var body = new THREE.SphereGeometry(1, 80, 56);
    var p = body.attributes.position, v = new THREE.Vector3();
    for (var i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      var x = v.x, y = v.y, z = v.z;
      var tail = Math.max(0, -x - 0.3) / 0.7;              // 0 … 1 zum Schwanz hin
      var X = x * 1.3;
      var Y = y > 0 ? y * 0.5 * (1 + 0.12 * x) : y * 0.34;
      var Z = z * 0.64 * (1 - 0.2 * Math.max(0, -x));
      Y += tail * tail * 0.62;                              // Schwanz hebt sich
      Z *= 1 - 0.6 * tail * tail;
      X -= tail * tail * 0.08;
      if (x > 0.45 && y > -0.2) Y += (x - 0.45) * 0.22;     // Brust
      p.setXYZ(i, X, Y, Z);
    }
    body.computeVertexNormals();
    // Farbverlauf: zur Wasserlinie hin leicht grünlich-dunkler (Licht vom Wasser, Kontaktschatten)
    var cols = new Float32Array(p.count * 3);
    for (var ci = 0; ci < p.count; ci++) {
      var wy = p.getY(ci) + 0.14;
      var k = smooth(-0.02, 0.42, wy);
      cols[ci * 3] = lerp(0.70, 1, k);
      cols[ci * 3 + 1] = lerp(0.78, 1, k);
      cols[ci * 3 + 2] = lerp(0.74, 1, k);
    }
    body.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    var bodyMat = feather.clone();
    bodyMat.vertexColors = true;
    var bodyMesh = new THREE.Mesh(body, bodyMat);
    bodyMesh.position.y = 0.14;
    swan.add(bodyMesh);

    // Flügel: zwei gewölbte Schalen, hinten leicht angehoben
    function wing(side) {
      var g = new THREE.SphereGeometry(1, 56, 32);
      var a = g.attributes.position;
      for (var j = 0; j < a.count; j++) {
        v.fromBufferAttribute(a, j);
        var t = Math.max(0, -v.x);
        var lift = t * t * 0.55;
        var wx = v.x * 0.98 - t * t * 0.12;
        var wy = v.y * 0.3 + lift;
        var wz = v.z * 0.17 * (1 - 0.45 * t);
        // Federkante unten leicht gewellt
        if (v.y < 0) wy += Math.sin(v.x * 18) * 0.012 * (1 - t);
        a.setXYZ(j, wx, wy, wz);
      }
      g.computeVertexNormals();
      var grp = new THREE.Group();
      var m = new THREE.Mesh(g, feather);
      m.position.set(-0.18, 0.42, side * 0.43);
      m.rotation.set(side * -0.32, 0, -0.16);
      grp.add(m);
      // einzelne Schwungfedern: hinten höher, fächern nach oben auf
      var N = 8;
      for (var q = 0; q < N; q++) {
        var tq = q / (N - 1);
        var fg = new THREE.SphereGeometry(1, 28, 10);
        var fa = fg.attributes.position;
        for (var u = 0; u < fa.count; u++) {
          v.fromBufferAttribute(fa, u);
          var tip = Math.max(0, -v.x);                 // spitz zulaufendes Ende nach hinten
          fa.setXYZ(u, v.x, v.y * (1 - 0.5 * tip), v.z * (1 - 0.75 * tip * tip));
        }
        fg.computeVertexNormals();
        fg.scale(0.42 + 0.42 * tq, 0.045, 0.15 + 0.03 * tq);
        var f = new THREE.Mesh(fg, plume);
        f.position.set(0.18 - tq * 1.05, 0.52 + tq * tq * 0.5, side * (0.47 - tq * 0.16));
        f.rotation.set(side * -(0.42 + tq * 0.25), side * 0.06, -(0.12 + tq * 0.55));
        grp.add(f);
      }
      return grp;
    }
    swan.add(wing(1), wing(-1));

    // Hals: Röhre entlang einer S-Kurve, Radius verjüngt sich
    var curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.98, 0.16, 0),
      new THREE.Vector3(1.2, 0.6, 0),
      new THREE.Vector3(1.1, 1.02, 0),
      new THREE.Vector3(0.9, 1.38, 0),
      new THREE.Vector3(0.86, 1.68, 0),
      new THREE.Vector3(0.98, 1.88, 0)
    ], false, 'centripetal');
    var seg = 90, rad = 20;
    var neck = new THREE.TubeGeometry(curve, seg, 1, rad, false);
    var np = neck.attributes.position, c = new THREE.Vector3();
    for (var s = 0; s <= seg; s++) {
      var t = s / seg;
      curve.getPointAt(t, c);
      var r = lerp(0.24, 0.094, smooth(0, 0.58, t)) + 0.03 * smooth(0.86, 1, t);
      for (var k = 0; k <= rad; k++) {
        var idx = s * (rad + 1) + k;
        v.fromBufferAttribute(np, idx).sub(c).multiplyScalar(r);
        v.z *= 0.92;
        np.setXYZ(idx, c.x + v.x, c.y + v.y, c.z + v.z);
      }
    }
    neck.computeVertexNormals();
    swan.add(new THREE.Mesh(neck, feather));

    // Kopf
    var headGroup = new THREE.Group();
    var end = curve.getPointAt(1);
    headGroup.position.copy(end);
    headGroup.rotation.z = -0.32;                     // Schnabel leicht nach unten
    var head = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), feather);
    head.scale.set(0.2, 0.135, 0.118);
    head.position.set(0.06, 0, 0);
    headGroup.add(head);

    var beakGeo = new THREE.ConeGeometry(0.068, 0.3, 28, 1);
    beakGeo.rotateZ(-Math.PI / 2);
    beakGeo.scale(1, 0.82, 0.78);
    var beak = new THREE.Mesh(beakGeo, orange);
    beak.position.set(0.36, -0.025, 0);
    headGroup.add(beak);

    // Höcker flach auf der Schnabelwurzel, sonst wirkt er von vorn wie ein Auge
    var knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), black);
    knob.scale.set(1.15, 0.6, 0.62);
    knob.position.set(0.222, 0.012, 0);
    headGroup.add(knob);

    // Augen sitzen auf der Kopfoberfläche (Ellipsoid wie oben)
    var surfZ = function (x, y) {
      var t = 1 - Math.pow((x - 0.06) / 0.2, 2) - Math.pow(y / 0.135, 2);
      return 0.118 * Math.sqrt(Math.max(0, t));
    };
    var white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [1, -1].forEach(function (side) {
      // Auge: runde dunkle Perle, die etwas aus dem Kopf herausragt (aus jedem Winkel ein Kreis)
      var ex = 0.15, ey = 0.022, er = 0.02;
      var eye = new THREE.Mesh(new THREE.SphereGeometry(er, 20, 14), black);
      eye.position.set(ex, ey, side * (surfZ(ex, ey) - er * 0.3));
      headGroup.add(eye);
      // Lichtpunkt direkt auf der Augenoberfläche, nach vorn-oben-außen
      var n = new THREE.Vector3(0.35, 0.45, side * 0.82).normalize();
      var glint = new THREE.Mesh(new THREE.SphereGeometry(er * 0.3, 10, 8), white);
      glint.position.copy(eye.position).addScaledVector(n, er * 0.88);
      headGroup.add(glint);
    });
    swan.add(headGroup);

    swan.traverse(function (o) { if (o.isMesh) o.castShadow = false; });
    return { group: swan, head: headGroup };
  }

  /* ---------------- Seerosen, Schilf, Lichtpunkte ---------------- */
  function buildPond(THREE) {
    var pond = new THREE.Group();
    var padMats = [0x6e9a72, 0x82a97c, 0x5f8c69].map(function (c) {
      return new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, side: THREE.DoubleSide });
    });
    var petalMat = new THREE.MeshStandardMaterial({ color: 0xf7e3e6, roughness: 0.5 });
    var coreMat = new THREE.MeshStandardMaterial({ color: 0xf0c04e, roughness: 0.5 });

    var pads = [
      [-3.4, 1.6, 0.55, 1], [-2.5, 2.7, 0.4, 0], [-4.6, -0.6, 0.6, 0], [3.7, 1.3, 0.5, 1],
      [4.9, 2.6, 0.42, 0], [2.7, 3.3, 0.33, 0], [-5.8, 2.2, 0.5, 0], [5.6, -0.8, 0.55, 1], [-1.6, 4.2, 0.3, 0]
    ];
    pads.forEach(function (d, n) {
      var g = new THREE.CircleGeometry(d[2], 36, 0.25, Math.PI * 2 - 0.5);
      g.rotateX(-Math.PI / 2);
      var m = new THREE.Mesh(g, padMats[n % 3]);
      m.position.set(d[0], 0.012, d[1]);
      m.rotation.y = n * 1.7;
      m.userData.phase = n;
      pond.add(m);
      if (d[3]) {
        var flower = new THREE.Group();
        for (var i = 0; i < 9; i++) {
          var pg = new THREE.SphereGeometry(0.11, 12, 8);
          pg.scale(1, 0.45, 0.42);
          var petal = new THREE.Mesh(pg, petalMat);
          var a = i / 9 * Math.PI * 2;
          petal.position.set(Math.cos(a) * 0.09, 0.05, Math.sin(a) * 0.09);
          petal.rotation.set(0, -a, 0.55);
          flower.add(petal);
        }
        var core = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), coreMat);
        core.position.y = 0.07;
        flower.add(core);
        flower.position.set(d[0] + 0.1, 0.02, d[1] - 0.05);
        pond.add(flower);
      }
    });

    // Schilf links und rechts im Hintergrund
    var reedMat = new THREE.MeshStandardMaterial({ color: 0x8fa98b, roughness: 0.8 });
    var reedDark = new THREE.MeshStandardMaterial({ color: 0x6f8f72, roughness: 0.8 });
    var cattail = new THREE.MeshStandardMaterial({ color: 0x7a5434, roughness: 0.7 });
    var reeds = [];
    function cluster(cx, cz, count, seed) {
      for (var i = 0; i < count; i++) {
        var r1 = Math.sin(seed + i * 12.9898) * 43758.5453; r1 -= Math.floor(r1);
        var r2 = Math.sin(seed + i * 78.233) * 12345.678; r2 -= Math.floor(r2);
        var h = 1.6 + r1 * 1.9;
        var geo = new THREE.ConeGeometry(0.028 + r2 * 0.02, h, 5, 1);
        geo.translate(0, h / 2, 0);
        var m = new THREE.Mesh(geo, i % 3 ? reedMat : reedDark);
        m.position.set(cx + (r1 - 0.5) * 1.8, 0, cz + (r2 - 0.5) * 1.4);
        m.rotation.z = (r2 - 0.5) * 0.25;
        m.userData = { base: m.rotation.z, phase: r1 * 6.28, speed: 0.6 + r2 * 0.5 };
        if (i % 4 === 0) {
          var top = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.34, 10), cattail);
          top.position.y = h * 0.82;
          m.add(top);
        }
        pond.add(m);
        reeds.push(m);
      }
    }
    cluster(-6.6, -2.6, 26, 1.3);
    cluster(-8.6, -0.6, 16, 4.7);
    cluster(6.9, -3.2, 24, 9.1);
    cluster(8.8, -1.2, 14, 2.2);

    return { group: pond, reeds: reeds };
  }

  function buildMotes(THREE) {
    var n = 110, pos = new Float32Array(n * 3), seeds = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 16;
      pos[i * 3 + 1] = 0.3 + Math.random() * 3.6;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 9 - 1;
      seeds[i] = Math.random() * 100;
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var cv = document.createElement('canvas'); cv.width = cv.height = 64;
    var cx = cv.getContext('2d');
    var grd = cx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,244,214,1)'); grd.addColorStop(0.35, 'rgba(255,230,170,.55)'); grd.addColorStop(1, 'rgba(255,230,170,0)');
    cx.fillStyle = grd; cx.fillRect(0, 0, 64, 64);
    var tex = new THREE.CanvasTexture(cv);
    var m = new THREE.PointsMaterial({ size: 0.09, map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 });
    var pts = new THREE.Points(g, m);
    pts.userData.seeds = seeds;
    pts.userData.base = pos.slice();
    return pts;
  }

  /* ---------------- Wasser ---------------- */
  var waterVS = [
    'varying vec3 vWorld;',
    'void main(){',
    '  vec4 w = modelMatrix * vec4(position,1.0);',
    '  vWorld = w.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * w;',
    '}'
  ].join('\n');

  var waterFS = [
    'uniform float uTime;',
    'uniform sampler2D uRefl;',
    'uniform mat4 uReflMat;',
    'uniform vec2 uSwan;',
    'uniform vec2 uSwanDir;',
    'uniform vec3 uCam;',
    'uniform vec3 uDeep;',
    'uniform vec3 uShallow;',
    'uniform vec3 uHorizon;',
    'uniform vec3 uSun;',
    'uniform vec4 uDrops[4];',
    'varying vec3 vWorld;',
    'vec2 waveGrad(vec2 p, float t){',
    '  vec2 g = vec2(0.0);',
    '  vec2 d1 = normalize(vec2(1.0,0.35)); float a1 = dot(d1,p)*1.6 + t*0.9;  g += d1*cos(a1)*0.10;',
    '  vec2 d2 = normalize(vec2(-0.6,1.0)); float a2 = dot(d2,p)*2.7 + t*1.3;  g += d2*cos(a2)*0.07;',
    '  vec2 d3 = normalize(vec2(0.2,-1.0)); float a3 = dot(d3,p)*5.3 + t*1.9;  g += d3*cos(a3)*0.035;',
    '  vec2 d4 = normalize(vec2(-1.0,-0.3)); float a4 = dot(d4,p)*9.1 + t*2.6; g += d4*cos(a4)*0.018;',
    '  return g;',
    '}',
    'void main(){',
    '  vec2 p = vWorld.xz;',
    '  float dist = length(p - uCam.xz);',
    '  float calm = 1.0 - smoothstep(6.0, 40.0, dist);',
    '  vec2 g = waveGrad(p, uTime) * calm;',
    '  // Kreiswellen um den Schwan',
    '  vec2 dv = p - uSwan; float d = length(dv) + 1e-4;',
    '  float ring = cos(d*7.5 - uTime*2.1) * exp(-d*0.75) * smoothstep(0.9, 1.6, d);',
    '  g += (dv/d) * ring * 0.42;',
    '  // Tropfen-Kreise (Klick/Tipp aufs Wasser, ab und zu ein Fisch)',
    '  float dropGlow = 0.0;',
    '  for (int i = 0; i < 4; i++) {',
    '    vec4 dr = uDrops[i];',
    '    float age = uTime - dr.z;',
    '    if (age > 0.0 && age < 6.0) {',
    '      vec2 q = p - dr.xy; float dq = length(q) + 1e-4;',
    '      float x = dq - age * 1.35;',
    '      float w = sin(x * 9.0) * exp(-x * x * 2.2) * exp(-age * 0.7) * dr.w;',
    '      g += (q / dq) * w * 1.7;',
    '      dropGlow += w;',
    '    }',
    '  }',
    '  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));',
    '  vec3 v = normalize(uCam - vWorld);',
    '  float fres = 0.04 + 0.96*pow(1.0 - max(dot(n, v), 0.0), 4.0);',
    '  vec4 c = uReflMat * vec4(vWorld, 1.0);',
    '  vec2 uv = c.xy / c.w * 0.5 + 0.5;',
    '  uv += n.xz * 0.028;',
    '  vec3 water = mix(uDeep, uShallow, smoothstep(2.0, 18.0, dist));',
    '  vec3 refl = pow(texture2D(uRefl, clamp(uv, 0.002, 0.998)).rgb, vec3(1.0/2.2));',
    '  // am Rand der Spiegel-Textur weich ins Wasser übergehen (sonst gestreckte Streifen beim Kameraschwenk)',
    '  float edge = smoothstep(0.0, 0.06, uv.x) * smoothstep(1.0, 0.94, uv.x) * smoothstep(0.0, 0.06, uv.y) * smoothstep(1.0, 0.94, uv.y);',
    '  refl = mix(water, refl, edge);',
    '  vec3 col = mix(water, refl, 0.5 + 0.4*fres);',
    '  // Lichtglitzern: breiter und weicher, damit es beim Scrollen nicht flimmert',
    '  vec3 h = normalize(uSun + v);',
    '  float spec = pow(max(dot(n, h), 0.0), 90.0);',
    '  col += vec3(1.0, 0.92, 0.75) * spec * 0.55 * calm * (1.0 - smoothstep(8.0, 26.0, dist));',
    '  col += vec3(0.06) * smoothstep(0.25, 0.9, ring) * calm;',
    '  col += vec3(0.11) * clamp(dropGlow, -0.6, 1.0) * calm;',
    '  // Kontakt am Schwan: weicher Schatten + feine helle Kante (elliptisch, dreht mit)',
    '  vec2 sd = vec2(dot(dv, uSwanDir), dot(dv, vec2(-uSwanDir.y, uSwanDir.x)));',
    '  float e = length(vec2(sd.x / 1.45, sd.y / 0.74));',
    '  col *= 1.0 - 0.16 * exp(-pow(max(e - 1.0, 0.0) * 3.0, 2.0)) * step(0.85, e);',
    '  col += vec3(0.07) * exp(-pow((e - 1.04) * 14.0, 2.0));',
    '  // zum Horizont weich ausblenden',
    '  col = mix(col, uHorizon, smoothstep(14.0, 55.0, dist));',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  /* ---------------- Szene ---------------- */
  function create(THREE, canvas) {
    var cl = document.documentElement.classList;
    var reduced = cl.contains('motion-off') ||
      (!cl.contains('motion-on') && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    // Qualitätsstufen: 0 = voll, 1 = sparsam (DPR 1, kleine Spiegelung, 30 fps), 2 = Standbild (nur beim Scrollen neu)
    // Schwache Geräte starten gleich sparsam; ruckelt es trotzdem, wird automatisch heruntergeschaltet.
    var nav = navigator, mobile = window.matchMedia('(pointer: coarse)').matches;
    var weak = (nav.deviceMemory && nav.deviceMemory <= 3) ||
      (nav.hardwareConcurrency && nav.hardwareConcurrency <= 4) ||
      (nav.connection && nav.connection.saveData);
    var quality = weak ? 1 : 0;
    var forced = /[?&]gfx=(\d)/.exec(location.search);
    if (forced) quality = Math.min(2, +forced[1]);

    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: quality === 0 && !mobile, alpha: true, powerPreference: 'default' });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(32, 1, 0.1, 300);
    var reflCam = new THREE.PerspectiveCamera(32, 1, 0.1, 300);

    scene.add(new THREE.HemisphereLight(0xfff4e2, 0x9fbfb0, 1.55));
    var sun = new THREE.DirectionalLight(0xffe0b5, 2.3);
    sun.position.set(4, 6, 4);
    scene.add(sun);
    var rim = new THREE.DirectionalLight(0xd6e6ff, 1.1);
    rim.position.set(-4, 3, -6);
    scene.add(rim);

    var swanParts = buildSwan(THREE);
    var swan = swanParts.group;
    swan.scale.setScalar(1.05);
    scene.add(swan);

    var pond = buildPond(THREE);
    scene.add(pond.group);
    var motes = buildMotes(THREE);
    scene.add(motes);

    // Spiegelung in halber Auflösung
    var rt = new THREE.WebGLRenderTarget(512, 512, { samples: quality === 0 ? 2 : 0 });
    var reflClear = new THREE.Color(0xf1e9d8).convertSRGBToLinear();
    var clipAbove = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.0);

    var waterMat = new THREE.ShaderMaterial({
      vertexShader: waterVS,
      fragmentShader: waterFS,
      uniforms: {
        uTime: { value: 0 },
        uRefl: { value: rt.texture },
        uReflMat: { value: new THREE.Matrix4() },
        uSwan: { value: new THREE.Vector2() },
        uSwanDir: { value: new THREE.Vector2(1, 0) },
        uCam: { value: new THREE.Vector3() },
        uDeep: { value: new THREE.Color(0x9dbdb3) },
        uShallow: { value: new THREE.Color(0xcfdcd1) },
        uHorizon: { value: new THREE.Color(0xe4e6d8) },
        uSun: { value: new THREE.Vector3(0.35, 0.55, -0.75).normalize() },
        uDrops: { value: [0, 1, 2, 3].map(function () { return new THREE.Vector4(0, 0, -100, 0); }) }
      }
    });
    var dropIdx = 0, nextFish = 6;
    function addDrop(x, z, strength) {
      waterMat.uniforms.uDrops.value[dropIdx].set(x, z, state.time, strength);
      dropIdx = (dropIdx + 1) % 4;
      if (!state.running) render(0);
    }
    var raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
    var waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    var water = new THREE.Mesh(new THREE.PlaneGeometry(240, 240, 1, 1), waterMat);
    water.rotation.x = -Math.PI / 2;
    scene.add(water);

    var state = { progress: 0, px: 0, py: 0, sx: 0, sy: 0, w: 1, h: 1, running: false, visible: true, time: 0 };
    var target = new THREE.Vector3();
    var clock = new THREE.Clock();
    // Horizontlinie in Bildschirm-Pixeln melden (Startansicht, ohne Scroll und Maus),
    // damit main.js die Riesenschrift darüber setzen kann
    var lastHz = -1;
    function reportHorizon() {
      var L = layout();
      var pitch = Math.atan2(L.height - L.look, L.dist) - Math.atan2(L.height, 110);
      var y = Math.round((1 - Math.tan(pitch) / Math.tan(camera.fov * Math.PI / 360)) / 2 * state.h);
      if (Math.abs(y - lastHz) < 2) return;
      lastHz = y;
      window.swanHorizon = y;
      window.dispatchEvent(new CustomEvent('swan:horizon', { detail: y }));
    }

    function resize() {
      var w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
      state.w = w; state.h = h;
      var dpr = Math.min(window.devicePixelRatio || 1, quality > 0 ? 1 : (w < 800 ? 1.5 : 1.75));
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = reflCam.aspect = w / h;
      camera.updateProjectionMatrix();
      reflCam.updateProjectionMatrix();
      var rs = quality > 0 ? 0.33 : 0.5;
      rt.setSize(Math.round(w * dpr * rs), Math.round(h * dpr * rs));
      reportHorizon();
      render(0);
    }

    function layout() {
      // Kamera abhängig vom Seitenverhältnis: Hochformat weiter weg, Schwan mittig
      var a = state.w / state.h;
      var portrait = a < 0.9;
      return {
        dist: portrait ? lerp(14.5, 11, smooth(0.45, 0.9, a)) : 9.6,
        swanX: portrait ? -0.15 : 1.15,
        height: portrait ? 1.6 : 1.35,
        look: portrait ? lerp(0.05, 0.5, smooth(0.45, 0.9, a)) : 0.5
      };
    }

    function render(dt) {
      var t = state.time;
      var L = layout();
      var pr = smooth(0, 1, state.progress);

      // Schwan gleitet langsam, schaukelt sanft
      var sx = L.swanX + Math.sin(t * 0.11) * 0.55;
      var sz = Math.cos(t * 0.08) * 0.45;
      swan.position.set(sx, Math.sin(t * 1.05) * 0.018, sz);
      swan.rotation.y = Math.PI + 0.55 + Math.sin(t * 0.11 + 1.2) * 0.12 - pr * 0.35;
      swan.rotation.z = Math.sin(t * 0.9) * 0.012;
      swanParts.head.rotation.y = Math.sin(t * 0.37) * 0.12;
      waterMat.uniforms.uSwan.value.set(sx, sz);
      waterMat.uniforms.uSwanDir.value.set(Math.cos(swan.rotation.y), -Math.sin(swan.rotation.y));

      // Maus-Parallaxe (weich nachgezogen)
      state.sx += (state.px - state.sx) * Math.min(1, dt * 3 || 1);
      state.sy += (state.py - state.sy) * Math.min(1, dt * 3 || 1);

      // Scroll: Kamera schwenkt um den Schwan und kommt näher
      var orbit = -pr * 0.85 + state.sx * 0.06;
      var dist = lerp(L.dist, L.dist * 0.64, pr);
      var camH = lerp(L.height, 1.1, pr) + state.sy * 0.12;
      camera.position.set(sx + Math.sin(orbit) * dist, camH, sz + Math.cos(orbit) * dist);
      target.set(lerp(0, sx, pr * 0.9), lerp(L.look, 1.0, pr), lerp(0, sz, pr));
      camera.lookAt(target);

      // Schilf wiegt sich
      for (var i = 0; i < pond.reeds.length; i++) {
        var r = pond.reeds[i];
        r.rotation.z = r.userData.base + Math.sin(t * r.userData.speed + r.userData.phase) * 0.035;
      }
      // Seerosen heben und senken sich minimal
      pond.group.children.forEach(function (m) {
        if (m.userData.phase !== undefined && m.geometry && m.geometry.type === 'CircleGeometry') {
          m.position.y = 0.012 + Math.sin(t * 0.8 + m.userData.phase) * 0.006;
        }
      });
      // Lichtpunkte schweben
      var pos = motes.geometry.attributes.position, base = motes.userData.base, seeds = motes.userData.seeds;
      for (var j = 0; j < seeds.length; j++) {
        var s = seeds[j];
        pos.array[j * 3] = base[j * 3] + Math.sin(t * 0.21 + s) * 0.35;
        pos.array[j * 3 + 1] = base[j * 3 + 1] + Math.sin(t * 0.33 + s * 1.7) * 0.25;
        pos.array[j * 3 + 2] = base[j * 3 + 2] + Math.cos(t * 0.17 + s) * 0.3;
      }
      pos.needsUpdate = true;

      // 1) Spiegelbild rendern: Kamera an der Wasserfläche gespiegelt
      reflCam.position.set(camera.position.x, -camera.position.y, camera.position.z);
      reflCam.up.set(0, 1, 0);
      reflCam.lookAt(target.x, -target.y, target.z);
      reflCam.updateMatrixWorld();
      waterMat.uniforms.uReflMat.value.multiplyMatrices(reflCam.projectionMatrix, reflCam.matrixWorldInverse);
      water.visible = false;
      motes.visible = false;
      renderer.clippingPlanes = [clipAbove];
      renderer.setRenderTarget(rt);
      renderer.setClearColor(reflClear, 1);
      renderer.clear();
      renderer.render(scene, reflCam);
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 0);
      renderer.clippingPlanes = [];
      water.visible = true;
      motes.visible = true;

      // 2) eigentliche Szene
      waterMat.uniforms.uTime.value = t;
      waterMat.uniforms.uCam.value.copy(camera.position);
      renderer.render(scene, camera);
    }

    // Bildraten-Wächter: misst echte Frame-Zeiten und schaltet bei Ruckeln eine Stufe herunter
    var perf = { frames: 0, slow: 0, awful: 0, bad: 0, warm: 0, acc: 0, wn: 0, wHeavy: 0, wAwful: 0 };
    function setQuality(q) {
      quality = q; perf.wn = perf.wHeavy = perf.wAwful = 0;
      document.documentElement.dataset.gfx = q;
      if (q >= 2) { stop(); reduced = true; }
      resize();
    }
    function watch(raw) {
      if (quality >= 2 || forced) return;
      // > 0,4 s: Fenster im Hintergrund / gedrosselt – sagt nichts über das Gerät
      if (raw > 0.4) return;
      perf.warm += raw;
      if (perf.warm < 1.5) return;            // Ladephase ignorieren
      perf.frames++;
      if (raw > (quality === 0 ? 0.025 : 0.05)) perf.slow++;
      if (raw > 0.1) perf.awful++;
      if (perf.frames < 45) return;
      var slowShare = perf.slow / perf.frames, awfulShare = perf.awful / perf.frames;
      perf.frames = perf.slow = perf.awful = 0;
      // zweimal hintereinander überwiegend langsame Bilder -> eine Stufe runter
      perf.bad = slowShare > 0.5 ? perf.bad + 1 : 0;
      if (awfulShare > 0.5) { setQuality(2); return; }   // meist unter 10 fps: gleich Standbild
      if (perf.bad >= 2) { perf.bad = 0; perf.warm = 0; setQuality(quality + 1); }
    }

    // Reine Rechenzeit pro Bild (ohne Wartezeit zwischen Bildern): unterscheidet ein
    // wirklich langsames Gerät von einem gedrosselten Hintergrundfenster.
    function watchWork(w) {
      if (quality >= 2 || forced) return;
      perf.wn++;
      if (perf.wn <= 3) return;                 // erste Bilder: Shader werden kompiliert
      if (w > (quality === 0 ? 0.03 : 0.04)) perf.wHeavy++;
      if (w > 0.09) perf.wAwful++;
      if (perf.wn < 13) return;
      var heavy = perf.wHeavy, awful = perf.wAwful;
      perf.wn = 3; perf.wHeavy = perf.wAwful = 0;
      if (awful > 5) setQuality(2);
      else if (heavy > 5) setQuality(quality + 1);
    }

    function loop() {
      if (!state.running) return;
      var raw = clock.getDelta();
      if (quality === 1 || mobile) {
        // auf 30 fps begrenzen: halbe Arbeit für die Grafikeinheit
        perf.acc += raw;
        if (perf.acc < 1 / 31) { requestAnimationFrame(loop); return; }
        raw = perf.acc; perf.acc = 0;
      }
      watch(raw);
      if (!state.running) return;
      var dt = Math.min(raw, 0.05);
      state.time += dt;
      // ab und zu springt ein Fisch: kleiner Kreis irgendwo im Blickfeld
      if (state.time > nextFish) {
        nextFish = state.time + 5 + Math.random() * 6;
        addDrop(swan.position.x + (Math.random() * 2 - 1) * 4, swan.position.z + 1 + Math.random() * 3, 0.45);
      }
      var t0 = performance.now();
      render(dt);
      watchWork((performance.now() - t0) / 1000);
      if (!state.running) return;
      requestAnimationFrame(loop);
    }
    function start() { if (state.running || reduced) return; state.running = true; clock.getDelta(); requestAnimationFrame(loop); }
    function stop() { state.running = false; }

    var io = new IntersectionObserver(function (entries) {
      state.visible = entries[0].isIntersecting;
      if (state.visible && !document.hidden) start(); else stop();
    });
    io.observe(canvas);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else if (state.visible) start();
    });
    window.addEventListener('resize', resize);
    // Grafikkontext verloren (z. B. App-Wechsel auf dem Handy): statt leerer Fläche den Logo-Schwan zeigen
    canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      stop(); reduced = true;
      canvas.style.visibility = 'hidden';
      document.documentElement.classList.add('no-webgl');
    });

    state.time = 4; // nicht bei t=0 starten, damit die Wellen schon laufen
    document.documentElement.dataset.gfx = quality;
    if (quality >= 2) reduced = true;

    var api = {
      setProgress: function (p) { state.progress = p; if (!state.running) render(0); },
      setPointer: function (x, y) { state.px = x; state.py = y; },
      // Klick/Tipp: Bildschirmpunkt -> Wasserfläche -> Kreiswelle
      ripple: function (clientX, clientY) {
        var r = canvas.getBoundingClientRect();
        ndc.set((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
        raycaster.setFromCamera(ndc, camera);
        if (!raycaster.ray.intersectPlane(waterPlane, hit)) return false;
        if (hit.distanceTo(camera.position) > 40) return false;
        addDrop(hit.x, hit.z, 1.0);
        return true;
      },
      setReduced: function (r) { reduced = r; if (r) stop(); else if (state.visible) start(); },
      renderer: renderer
    };
    function go() { resize(); start(); return api; }
    // Shader im Hintergrund kompilieren (Chrome: paralleles Kompilieren), statt die Seite zu blockieren
    if (renderer.compileAsync) return renderer.compileAsync(scene, camera).then(go, go);
    return go();
  }

  window.SwanScene = {
    init: function (canvas) {
      if (!webglOK()) return Promise.resolve(null);
      // Datensparmodus oder sehr langsames Netz: 3D gar nicht laden, das Logo-Schwan-Bild reicht
      var c = navigator.connection;
      if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) return Promise.resolve(null);
      return loadThree().then(function (THREE) {
        try { return create(THREE, canvas); } catch (e) { console.error(e); return null; }
      }).catch(function () { return null; });
    }
  };
})();
