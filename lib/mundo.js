/* Negocio Inteligente Puebla · mundo 3D (Three.js r128)
   Una sola cámara recorre cinco escenarios según el scroll:
     inicio     campo de azulejos cobalto con el símbolo de la marca al centro
     problema   el campo crece y se vuelve ciudad de noche; el cuadro amarillo sobresale
     servicios  un teléfono que gira y cambia de pantalla con cada servicio
     clientes   las páginas reales de los clientes en un carrusel
     proceso    las cuatro piezas del símbolo se arman, una por paso
     final      el símbolo completo sigue al cursor
   Sin JavaScript o sin WebGL la página conserva todo su contenido. */
(function () {
  'use strict';
  var $ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var cuerpo = document.body, cont = document.getElementById('lienzo');
  var reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var quieto = reducir;

  function lim(x, a, b) { return x < a ? a : x > b ? b : x; }
  function mez(a, b, t) { return a + (b - a) * t; }
  function suave(x, a, b) { x = lim((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }

  /* ---------- Menú ---------- */
  var bMenu = document.querySelector('.abre-menu');
  function menu(abre) {
    cuerpo.classList.toggle('menu-abierto', abre);
    bMenu.setAttribute('aria-expanded', abre);
    bMenu.textContent = abre ? 'Cerrar' : 'Menú';
  }
  bMenu.addEventListener('click', function () { menu(!cuerpo.classList.contains('menu-abierto')); });
  $('#menu a').forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });
  addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && cuerpo.classList.contains('menu-abierto')) { menu(false); bMenu.focus(); }
  });

  /* ---------- Scroll: progreso de cada escena, textos y tema ---------- */
  var secciones = $('main > section').map(function (el) {
    return { el: el, id: el.dataset.escena, tema: el.dataset.tema, pasos: $('#' + el.id + ' [data-paso]'), p: 0, e: 0, arriba: 0, alto: 0, fijo: el.querySelector('.fijo') };
  });
  var escenas = secciones.filter(function (s) { return s.id; });
  var halo = document.querySelector('.halo'), VH = innerHeight, haloAntes = -1;

  function medir() {
    VH = document.querySelector('.fijo').offsetHeight || innerHeight;
    secciones.forEach(function (s) {
      s.arriba = s.el.getBoundingClientRect().top + scrollY;
      s.alto = s.el.offsetHeight;
    });
    leer();
  }
  function leer() {
    var y = scrollY, tema = 'noche', plana = false;
    secciones.forEach(function (s, i) {
      s.p = lim((y - s.arriba) / Math.max(1, s.alto - VH), 0, 1);  /* avance con el texto fijo */
      s.e = lim((y - s.arriba + VH) / VH, 0, 1);                   /* entrada desde abajo */
      if (y + 40 >= s.arriba - (s.id && i && secciones[i - 1].id ? VH * 0.5 : 0)) { tema = s.tema; plana = !s.id; }
      /* El texto se desvanece al entrar y salir: nunca cruza el menú ni el cambio de fondo */
      var op = !s.fijo ? 1 : (s.id === 'inicio' ? 1 : suave(s.e, 0.5, 0.85)) * (1 - suave((y - s.arriba - s.alto + VH) / VH, 0.04, 0.34));
      if (s.fijo && op !== s.op) { s.op = op; s.fijo.style.opacity = op; }
      var n = s.pasos.length;
      if (n) {
        var act = Math.min(n - 1, Math.floor(s.p * n));
        if (act !== s.act) s.pasos.forEach(function (el, i) {
          el.classList.toggle('activo', i === act);
          el.classList.toggle('pasado', i < act);
        });
        s.act = act;
      }
    });
    if (cuerpo.dataset.tema !== tema) cuerpo.dataset.tema = tema;
    cuerpo.toggleAttribute('data-plana', plana);
    var hl = suave(escenas[escenas.length - 1].p, 0.25, 0.8); if (hl !== haloAntes) { haloAntes = hl; halo.style.opacity = hl; halo.style.visibility = hl ? 'visible' : 'hidden'; }
  }
  addEventListener('scroll', leer, { passive: true });
  addEventListener('resize', medir);
  addEventListener('load', medir);
  if (window.ResizeObserver) new ResizeObserver(medir).observe(document.querySelector('main'));
  medir();

  /* Con teclado: al enfocar un enlace de un paso oculto, la página avanza hasta ese paso */
  secciones.forEach(function (s) {
    s.pasos.forEach(function (el, i) {
      el.addEventListener('focusin', function () {
        if (el.classList.contains('activo')) return;
        scrollTo({ top: s.arriba + (s.alto - VH) * (i + 0.5) / s.pasos.length, behavior: 'auto' });
      });
    });
  });

  /* ---------- Render ---------- */
  var T = window.THREE, renderer;
  if (!T) return;
  try { renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { return; }
  var movil = Math.min(innerWidth, innerHeight) < 700;
  var pr = Math.min(devicePixelRatio || 1, movil ? 1.25 : 1.5);
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.shadowMap.enabled = !movil;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.setPixelRatio(pr);
  cont.appendChild(renderer.domElement);

  function color(h) { return new T.Color(h).convertSRGBToLinear(); }
  var NOCHE = color(0x0b0d17), COBALTO = color(0x2b45ff), ORO = color(0xffc21a), CREMA = color(0xf6f3ec), BLANCO = color(0xffffff);

  var mundo = new T.Scene();
  mundo.background = NOCHE.clone();
  mundo.fog = new T.Fog(NOCHE.clone(), 10, 40);
  var camara = new T.PerspectiveCamera(35, 1, 0.1, 120);

  /* Estudio con paneles de luz: da los reflejos del esmaltado */
  (function () {
    var est = new T.Scene();
    est.add(new T.Mesh(new T.BoxGeometry(30, 30, 30), new T.MeshBasicMaterial({ color: 0x1a1d2e, side: T.BackSide })));
    [[0, 14, 0, 12, 0.2, 5, 7], [-14, 5, 2, 0.2, 9, 5, 4], [14, 3, -5, 0.2, 7, 3, 5], [2, 6, 14, 9, 2, 0.2, 3]].forEach(function (l) {
      var m = new T.Mesh(new T.BoxGeometry(l[3], l[4], l[5]), new T.MeshBasicMaterial({ color: new T.Color(l[6], l[6], l[6]) }));
      m.position.set(l[0], l[1], l[2]);
      est.add(m);
    });
    var gen = new T.PMREMGenerator(renderer);
    mundo.environment = gen.fromScene(est, 0.03).texture;
    gen.dispose();
  })();

  var ambiente = new T.HemisphereLight(0xdfe4ff, 0x20243c, 0.5);
  var sol = new T.DirectionalLight(0xffffff, 1.5);
  sol.castShadow = !movil;
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.bias = -0.0006;
  sol.shadow.normalBias = 0.03;
  mundo.add(ambiente, sol, sol.target);
  var faro = new T.PointLight(ORO, 0, 14, 2);
  mundo.add(faro);

  /* Un material por color, compartido: brillo esmaltado con el menor costo posible */
  var hechos = {};
  function esmalte(c, extra) {
    if (extra) { var o = { color: c, roughness: 0.24, metalness: 0 }; for (var k in extra) o[k] = extra[k]; return new T.MeshStandardMaterial(o); }
    var id = c.getHex(); return hechos[id] || (hechos[id] = new T.MeshStandardMaterial({ color: c, roughness: 0.24, metalness: 0 }));
  }
  /* El campo llena la pantalla: usa un sombreado más simple, sin reflejos del estudio ni sombras */
  function loza(c, extra) {
    var o = { color: c, specular: 0x10131f, shininess: 40 }; for (var k in extra) o[k] = extra[k];
    if (movil) { delete o.specular; delete o.shininess; return new T.MeshLambertMaterial(o); }
    return new T.MeshPhongMaterial(o);
  }

  /* ---------- Geometrías ---------- */
  function rect(w, h, r) {
    var s = new T.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
    s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    return s;
  }
  function cuarto(r) {
    var s = new T.Shape(); s.moveTo(0, 0); s.lineTo(r, 0); s.absarc(0, 0, r, 0, Math.PI / 2, false); s.lineTo(0, 0); return s;
  }
  function placa(forma, prof, b, seg, curvas) {
    var g = new T.ExtrudeGeometry(forma, { depth: prof, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: seg || 3, curveSegments: curvas || (seg ? 5 * seg : 40) });
    g.translate(0, 0, b); return g;
  }
  /* Cara frontal con textura completa */
  function cara(w, h, r) {
    var g = new T.ShapeGeometry(rect(w, h, r), 10), p = g.attributes.position, u = g.attributes.uv;
    for (var i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
    return g;
  }
  function malla(g, m, sombra) { var o = new T.Mesh(g, m); o.castShadow = sombra !== false; o.receiveShadow = true; return o; }

  var ALT = 14;  /* altura del escenario donde se presentan teléfono, clientes y símbolo, sobre la ciudad */

  /* ---------- 1. Campo de azulejos / ciudad ---------- */
  var campo = new T.Group(); mundo.add(campo);
  var N = movil ? 22 : 32, total = N * N, celdas = [];
  var gBase, gCuarto;
  if (movil) {  /* mismas piezas sin biseles: una quinta parte de los triángulos */
    gBase = new T.BoxGeometry(0.95, 6.07, 0.95); gBase.translate(0, -3.035, 0);
    gCuarto = new T.ExtrudeGeometry(cuarto(0.84), { depth: 0.094, bevelEnabled: false, curveSegments: 8 });
  } else {
    gBase = placa(rect(0.95, 0.95, 0.07), 6, 0.035, 1, 1); gBase.rotateX(-Math.PI / 2); gBase.translate(0, -6.07, 0);
    gCuarto = placa(cuarto(0.84), 0.05, 0.022, 1, 9);
  }
  gCuarto.rotateX(-Math.PI / 2);
  var mBase = loza(color(0x141a3a)), mCuarto = loza(BLANCO);
  var iBase = new T.InstancedMesh(gBase, mBase, total), iCuarto = new T.InstancedMesh(gCuarto, mCuarto, total);
  [iBase, iCuarto].forEach(function (m) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage); campo.add(m);
  });
  (function () {
    var s = 11, azar = function () { s = s * 16807 % 2147483647; return s / 2147483647; };
    var o = new T.Object3D(), c = new T.Color(), giros = {};
    for (var k = 0; k < total; k++) {
      var i = k % N - N / 2, j = Math.floor(k / N) - N / 2;
      var x = i + 0.5, z = j + 0.5, gx = Math.floor((i + 1) / 2), gz = Math.floor((j + 1) / 2);
      var sx = i + 1 - gx * 2 ? 1 : -1, sz = j + 1 - gz * 2 ? 1 : -1, id = gx + ',' + gz;
      if (!(id in giros)) giros[id] = azar() < 0.3 ? 2 : 0;
      var centro = gx === 0 && gz === 0, q = sx > 0 ? (sz < 0 ? 0 : 3) : (sz < 0 ? 1 : 2);
      if (!centro) q = (q + giros[id]) % 4;
      var ang = q * Math.PI / 2, ex = q === 0 || q === 3 ? -1 : 1, ez = q === 0 || q === 1 ? 1 : -1;
      o.position.set(x, 0, z); o.rotation.y = 0; o.updateMatrix(); iBase.setMatrixAt(k, o.matrix);
      o.position.set(x + ex * 0.42, 0, z + ez * 0.42); o.rotation.y = ang; o.updateMatrix(); iCuarto.setMatrixAt(k, o.matrix);
      var oro = centro && sx > 0 && sz > 0, d = Math.sqrt(x * x + z * z);
      var avenida = gx % 4 === 2 || gz % 4 === 2 || gx % 4 === -2 || gz % 4 === -2;
      var alto = avenida ? 0 : 0.35 + Math.pow(azar(), 2.2) * 2.6;
      if (d < 7) alto *= 0.35;
      if (d < 3) alto = 0.05;  /* la plaza */
      var tono = 0.8 + azar() * 0.35;
      celdas.push({ x: x, z: z, d: d, alto: alto, oro: oro, centro: centro, tono: tono, h: 0 });
      if (oro) { o.scale.setScalar(0); o.updateMatrix(); iCuarto.setMatrixAt(k, o.matrix); iBase.setMatrixAt(k, o.matrix); o.scale.setScalar(1); }
      iCuarto.setColorAt(k, c.copy(COBALTO).multiplyScalar(tono));
    }
  })();
  var gOro = placa(rect(0.86, 0.86, 0.045), 6, 0.035, 4); gOro.rotateX(-Math.PI / 2); gOro.translate(0.5, -6.07, 0.5);
  var mOro = loza(ORO, { emissive: ORO, emissiveIntensity: 0 });
  var torre = new T.Mesh(gOro, mOro); campo.add(torre);
  /* Haz de luz sobre el negocio */
  var haz = new T.Mesh(new T.CylinderGeometry(0.62, 0.5, 9, 4, 1, true).rotateY(Math.PI / 4).translate(0.5, 4.5, 0.5),
    new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { f: { value: 0 } },
      vertexShader: 'varying float v;void main(){v=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float f;varying float v;void main(){gl_FragColor=vec4(1.,.76,.1,pow(1.-v,2.2)*.2*f);}'
    }));
  campo.add(haz);

  var rayo = new T.Raycaster(), piso = new T.Plane(new T.Vector3(0, 1, 0), 0), toque = new T.Vector3(99, 0, 99), toqueS = new T.Vector3(99, 0, 99);
  var cTmp = new T.Color();
  function moverCampo(t, ciudad, sube, dt) {
    var mb = iBase.instanceMatrix.array, mc = iCuarto.instanceMatrix.array, col = iCuarto.instanceColor.array;
    toqueS.lerp(toque, 1 - Math.exp(-dt * 6));
    /* Onda de búsqueda que recorre la ciudad apagada */
    var onda = (t * 0.28 % 1) * 24;
    for (var k = 0; k < total; k++) {
      var c = celdas[k];
      var ola = Math.sin(c.x * 0.55 + t * 0.9) * Math.cos(c.z * 0.45 - t * 0.7) * 0.2;
      var dx = c.x - toqueS.x, dz = c.z - toqueS.z;
      var h = (c.centro ? 0.42 : ola + 0.5 * Math.exp(-(dx * dx + dz * dz) * 0.5)) * (1 - ciudad) + c.alto * ciudad;
      if (c.oro) h = mez(0.62, 0.05, ciudad);
      mb[k * 16 + 13] = h; mc[k * 16 + 13] = h;
      var luz = c.tono * mez(1, 0.3, ciudad) * (c.centro ? mez(1.25, 1, ciudad) : 1);
      if (ciudad > 0) { var q = c.d - onda; luz += ciudad * 2.6 * Math.exp(-q * q * 0.9) * (1 - onda / 26); }
      col[k * 3] = COBALTO.r * luz; col[k * 3 + 1] = COBALTO.g * luz; col[k * 3 + 2] = COBALTO.b * luz;
    }
    iBase.instanceMatrix.needsUpdate = iCuarto.instanceMatrix.needsUpdate = iCuarto.instanceColor.needsUpdate = true;
    torre.position.y = mez(0.62, 0.1, ciudad) + sube * 3.5;
    mOro.emissiveIntensity = sube * 0.55;
    haz.position.y = torre.position.y; haz.material.uniforms.f.value = sube; haz.visible = sube > 0.01;
    faro.position.set(0.5, torre.position.y + 0.9, 0.5); faro.intensity = sube * 6;
  }

  /* ---------- 2. Teléfono ---------- */
  var tel = new T.Group(); tel.position.set(0, ALT, 0); mundo.add(tel);
  var cuerpoTel = new T.Group(); tel.add(cuerpoTel);
  var A = 1.72, H = 3.62;
  var gTel = placa(rect(A, H, 0.27), 0.12, 0.05, 6); gTel.translate(0, 0, -0.11);
  cuerpoTel.add(malla(gTel, esmalte(NOCHE, { roughness: 0.25 })));
  /* Símbolo en la parte trasera: se ve al girar */
  (function () {
    var g = new T.Group(), q = new T.ShapeGeometry(cuarto(0.36), 20), a = new T.MeshStandardMaterial({ color: COBALTO, roughness: 0.3 }), m;
    for (var i = 0; i < 3; i++) { m = new T.Mesh(q, a); m.rotation.z = i * Math.PI / 2; m.position.set(i === 0 ? 0.03 : -0.03, i === 2 ? -0.03 : 0.03, 0); g.add(m); }
    m = new T.Mesh(new T.PlaneGeometry(0.36, 0.36), new T.MeshStandardMaterial({ color: ORO, roughness: 0.3 })); m.position.set(0.21, -0.21, 0); g.add(m);
    g.rotation.y = Math.PI; g.position.z = -0.125; cuerpoTel.add(g);
  })();
  var mPant = new T.MeshBasicMaterial({ color: 0xffffff });
  var pant = new T.Mesh(cara(A - 0.14, H - 0.14, 0.2), mPant); pant.position.z = 0.114; cuerpoTel.add(pant);

  var cargador = new T.TextureLoader(), anis = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  function pule(t) { t.encoding = T.sRGBEncoding; t.anisotropy = anis; return t; }
  function foto(ruta, alCargar) { return pule(cargador.load(ruta, alCargar)); }
  function dibujo(w, h, f) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var t = pule(new T.CanvasTexture(c)), x = c.getContext('2d'), e = w / 780; x.scale(e, e);
    t.redibuja = function () { x.clearRect(0, 0, 780, 1720); f(x, 780, 1720); t.needsUpdate = true; };
    t.redibuja(); dibujos.push(t); return t;
  }
  var dibujos = [];
  function caja(x, a, b, w, h, r, c) { x.fillStyle = c; x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.fill(); }
  function texto(x, s, a, b, tam, c, peso, fam) { x.font = (peso || 500) + ' ' + tam + 'px ' + (fam || 'Inter') + ', sans-serif'; x.fillStyle = c; x.fillText(s, a, b); }

  var fotosPost = ['01', '02', '05', '06'].map(function (n) { return foto('img/3d/post-' + n + '.jpg', function () { if (pantallas) pantallas[2].redibuja(); }); });
  var pantallas = null;
  pantallas = [
    foto('img/caso-bajo-el-arbol.jpg'),
    dibujo(585, 1290, function (x, w, h) {
      x.fillStyle = '#e4e8fb'; x.fillRect(0, 0, w, h);
      x.save(); x.translate(w / 2, 640); x.rotate(-0.22);
      for (var i = -7; i < 7; i++) for (var j = -7; j < 7; j++) caja(x, i * 150 + 9, j * 150 + 9, 132, 132, 10, (i * 3 + j * 5) % 7 === 0 ? '#c9d0f7' : '#ffffff');
      x.strokeStyle = '#2b45ff'; x.lineWidth = 16; x.lineCap = x.lineJoin = 'round';
      x.beginPath(); x.moveTo(-300, 450); x.lineTo(-300, 150); x.lineTo(0, 150); x.lineTo(0, 0); x.stroke(); x.restore();
      caja(x, 40, 120, w - 80, 104, 52, '#ffffff'); texto(x, 'negocio cerca de mí', 92, 185, 36, '#4c5166');
      caja(x, 0, 1130, w, 620, 48, '#ffffff');
      texto(x, 'Su Negocio', 56, 1240, 64, '#0b0d17', 700, 'Sora');
      texto(x, 'Puebla, Puebla', 56, 1304, 36, '#4c5166');
      [['Llamar', '#2b45ff', '#fff'], ['Cómo llegar', '#e4e8fb', '#1f34d6']].forEach(function (b, i) {
        caja(x, 56 + i * 344, 1370, 324, 104, 16, b[1]); x.textAlign = 'center'; texto(x, b[0], 218 + i * 344, 1434, 36, b[2], 600); x.textAlign = 'left';
      });
      caja(x, 56, 1494, 668, 104, 16, '#e4e8fb'); x.textAlign = 'center'; texto(x, 'Ver sitio web', 390, 1558, 36, '#1f34d6', 600); x.textAlign = 'left';
    }),
    dibujo(585, 1290, function (x, w, h) {
      x.fillStyle = '#f6f3ec'; x.fillRect(0, 0, w, h);
      texto(x, 'Bajo el Árbol', 48, 178, 52, '#0b0d17', 700, 'Sora');
      var im = fotosPost.map(function (t) { return t.image; });
      [[3, 24, 230, 732, 915], [0, 24, 1169, 354, 442], [2, 402, 1169, 354, 442]].forEach(function (r) {
        if (im[r[0]] && im[r[0]].width) x.drawImage(im[r[0]], r[1], r[2], r[3], r[4]); else caja(x, r[1], r[2], r[3], r[4], 8, '#e3ddd0');
      });
    }),
    dibujo(585, 1290, function (x, w, h) {
      x.fillStyle = '#efeadf'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, 230);
      caja(x, 48, 112, 84, 84, 42, '#2b45ff');
      texto(x, 'Su Negocio', 160, 150, 40, '#0b0d17', 700); texto(x, 'Respuesta automática', 160, 194, 30, '#4c5166');
      function globo(lineas, y, mia) {
        var an = 0; x.font = '500 37px Inter, sans-serif'; lineas.forEach(function (l) { an = Math.max(an, x.measureText(l).width); });
        var a = mia ? w - an - 112 : 40; caja(x, a, y, an + 72, lineas.length * 52 + 52, 30, mia ? '#2b45ff' : '#ffffff');
        lineas.forEach(function (l, i) { texto(x, l, a + 36, y + 66 + i * 52, 37, mia ? '#ffffff' : '#0b0d17'); });
      }
      globo(['Hola, vi su página.', '¿Hasta qué hora abren?'], 330, true);
      globo(['¡Hola! Gracias por escribirnos.', 'Hoy cerramos a las 9 de la noche.', '¿Le comparto el catálogo?'], 530, false);
      globo(['Sí, por favor'], 786, true);
      globo(['Con gusto. Aquí lo tiene:'], 934, false);
      [0, 1].forEach(function (i) { caja(x, 40 + i * 270, 1070, 250, 300, 24, i ? '#ffc21a' : '#c9d0f7'); });
    })
  ];
  function redibujar() { dibujos.forEach(function (d) { d.redibuja(); }); }
  if (document.fonts && document.fonts.load) Promise.all(['700 40px Sora', '500 40px Inter', '600 40px Inter', '700 40px Inter'].map(function (f) { return document.fonts.load(f); })).then(redibujar, function () {});

  /* Piezas que acompañan a cada pantalla */
  function lamina(w, h, tex, r) {
    var g = new T.Group(), c = placa(rect(w, h, r || 0.08), 0.05, 0.015, 4);
    g.add(malla(c, new T.MeshStandardMaterial({ color: CREMA, roughness: 0.5 })));
    var f = new T.Mesh(cara(w - 0.03, h - 0.03, r || 0.08), new T.MeshBasicMaterial({ map: tex })); f.position.z = 0.083; g.add(f);
    return g;
  }
  function solido(forma, c, prof) { return malla(placa(forma, prof || 0.16, 0.04), esmalte(c)); }
  function conj(lista) {
    var g = new T.Group(); tel.add(g);
    g.userData = lista.map(function (l, i) { g.add(l[0]); return { o: l[0], p: new T.Vector3(l[1], l[2], l[3]), r: [l[4] || 0, l[5] || 0, l[6] || 0], f: i * 1.7 }; });
    return g;
  }
  var pin = new T.Group();
  (function () {
    var pts = []; for (var i = 0; i <= 28; i++) { var a = i / 28; var y = a * 1.5, r = a < 0.62 ? 0.5 * Math.sin(Math.pow(a / 0.62, 0.8) * Math.PI / 2) : 0.5 * Math.cos((a - 0.62) / 0.38 * Math.PI / 2); pts.push(new T.Vector2(Math.max(0.001, r), y)); }
    pin.add(malla(new T.LatheGeometry(pts, 48), esmalte(ORO)));
    var b = malla(new T.SphereGeometry(0.21, 24, 16), esmalte(NOCHE)); b.position.set(0, 0.95, 0.38); pin.add(b);
  })();
  function globo3d(w, c) {
    var g = new T.Group(); g.add(solido(rect(w, 0.62, 0.25), c, 0.14));
    for (var i = 0; i < 3; i++) { var b = malla(new T.SphereGeometry(0.075, 20, 14), esmalte(c === ORO ? NOCHE : COBALTO)); b.position.set((i - 1) * 0.27, 0, 0.23); g.add(b); }
    return g;
  }
  function simboloMini(e) {
    var g = new T.Group();
    for (var i = 0; i < 3; i++) { var m = solido(cuarto(0.5), i === 1 ? BLANCO : CREMA, 0.12); m.rotation.z = i * Math.PI / 2; m.position.set(i === 0 ? 0.04 : -0.04, i === 2 ? -0.04 : 0.04, 0); g.add(m); }
    var o = solido(rect(0.5, 0.5, 0.02), ORO, 0.2); o.position.set(0.29, -0.29, 0); g.add(o); g.scale.setScalar(e); return g;
  }
  var otrosWeb = [foto('img/caso-boutique.jpg'), foto('img/caso-comida-nocturna.jpg')];
  var cortejos = [
    conj([[lamina(1.16, 2.5, otrosWeb[0], 0.14), -1.75, 0.15, -0.9, 0, 0.42, 0.03], [lamina(1.16, 2.5, otrosWeb[1], 0.14), 1.75, -0.15, -0.9, 0, -0.42, -0.03]]),
    conj([[pin, 1.05, 0.1, 0.55, 0.1, 0, -0.12], [solido(rect(0.8, 0.8, 0.06), CREMA), -1.5, 0.9, -0.5, 0.3, 0.5, 0.2], [solido(cuarto(0.8), BLANCO), -1.75, -1.2, 0.1, -0.2, 0.5, 0.3], [solido(cuarto(0.6), CREMA), 1.6, -1.35, -0.5, 0.2, -0.6, 1.3]]),
    conj([[lamina(1.04, 1.3, fotosPost[0]), -1.6, 0.95, -0.25, 0, 0.35, 0.1], [lamina(1.04, 1.3, fotosPost[1]), 1.62, 0.75, 0.15, 0, -0.35, -0.08], [lamina(1.04, 1.3, fotosPost[2]), -1.55, -0.85, 0.3, 0, 0.35, -0.07], [lamina(1.04, 1.3, fotosPost[3]), 1.6, -0.95, -0.3, 0, -0.35, 0.09]]),
    conj([[globo3d(1.5, ORO), 1.45, 0.85, 0.5, 0, -0.3, 0.06], [globo3d(1.3, CREMA), -1.5, 0.05, 0.5, 0, 0.3, -0.06], [simboloMini(0.85), 1.6, -1.05, 0.1, 0.1, -0.4, 0.1]])
  ];
  function moverTelefono(p, t, raton) {
    var v = lim(p * 4, 0, 3.999), k = Math.floor(v), giro = 0, act = 0;
    /* Un giro completo alrededor de cada cambio; la pantalla cambia cuando está de espaldas */
    for (var i = 1; i < 4; i++) { var s = suave(v, i - 0.24, i + 0.24); giro += s; if (s >= 0.5) act = i; }
    if (mPant.map !== pantallas[act]) { if (!mPant.map) mPant.needsUpdate = true; mPant.map = pantallas[act]; }
    cuerpoTel.rotation.set(0.04 + raton.y * 0.12, -0.22 + giro * Math.PI * 2 + raton.x * 0.25 + Math.sin(t * 0.6) * 0.05, 0.03);
    cuerpoTel.position.y = Math.sin(t * 0.9) * 0.05;
    cortejos.forEach(function (g, i) {
      var e = (i ? suave(v, i - 0.05, i + 0.3) : 1) * (i < 3 ? 1 - suave(v, i + 0.7, i + 0.95) : 1);
      g.visible = e > 0.01;
      if (!g.visible) return;
      g.userData.forEach(function (u) {
        u.o.position.set(u.p.x * mez(0.1, 1, e), u.p.y * mez(0.3, 1, e) + Math.sin(t * 0.8 + u.f) * 0.06, mez(-0.5, u.p.z, e));
        u.o.rotation.set(u.r[0] + raton.y * 0.1, u.r[1] + (1 - e) * 2 + raton.x * 0.18, u.r[2]);
        var b = u.b || (u.b = u.o.scale.x); u.o.scale.setScalar(b * Math.max(0.001, e));
      });
    });
  }

  /* ---------- 3. Clientes ---------- */
  var gal = new T.Group(); gal.position.set(0, ALT, 0); mundo.add(gal);
  var fotosCli = [];
  var marcos = ['bajo-el-arbol', 'tlecuilli', 'denci'].map(function (n) {
    var t = foto('img/cliente-' + n + '.jpg'), g = lamina(4.8, 3, t, 0.1); fotosCli.push(t); gal.add(g); return g;
  });
  function moverClientes(p, t, raton) {
    var u = lim(p * 3, 0, 3), v = suave(u, 0.78, 1.22) + suave(u, 1.78, 2.22);
    marcos.forEach(function (g, i) {
      var d = i - v, a = Math.abs(d);
      g.position.set(d * (d < 0 ? 0.6 : 3.1), -d * (d < 0 ? 7.5 : 1.5) + Math.sin(t * 0.7 + i) * 0.04, -Math.min(a, 1.5) * 3);
      g.rotation.set(raton.y * 0.1 + d * 0.12, -0.3 * (1 - Math.min(1, a)) - d * 0.75 + raton.x * 0.2, d * -0.05);
    });
  }

  /* ---------- 4. Símbolo que se arma ---------- */
  var sim = new T.Group(); sim.position.set(0, ALT, 0); mundo.add(sim);
  var simG = new T.Group(); sim.add(simG);
  var piezas = [[1, [-9, 6, 2], [1.4, -2.4, 0.8]], [0, [9, 8, 1], [-1.6, 2.2, -0.6]], [2, [-9, -7, 3], [1.8, 1.6, 1]], [3, [8, -7, 4], [-1.6, -2.4, 1.4]]].map(function (d, i) {
    var q = d[0], oro = i === 3, m = solido(oro ? rect(1.56, 1.56, 0.03) : cuarto(1.6), oro ? ORO : COBALTO, 0.5);
    m.geometry.translate(0, 0, -0.29);
    if (!oro) m.rotation.z = q * Math.PI / 2;
    simG.add(m);
    return { m: m, z: m.rotation.z, fin: oro ? [0.9, -0.9, 0] : [q === 0 ? 0.12 : -0.12, q === 2 ? -0.12 : 0.12, 0], ini: d[1], g: d[2] };
  });
  var muro = new T.Mesh(new T.PlaneGeometry(40, 30), new T.ShadowMaterial({ opacity: 0.16 })); muro.position.z = -1.5; muro.receiveShadow = true; sim.add(muro);
  function moverSimbolo(p, fin, t, raton) {
    piezas.forEach(function (d, i) {
      var k = fin >= 0 || i === 0 ? 1 : suave(p * 4, i - 0.35, i + 0.55), s = 1 - k, sale = i === 3 && fin >= 0 ? 0.25 + suave(fin, 0.1, 0.8) * 0.55 : 0;
      d.m.position.set(mez(d.ini[0], d.fin[0], k) + sale * 0.2, mez(d.ini[1], d.fin[1], k) - sale * 0.2, mez(d.ini[2], d.fin[2], k) + sale);
      d.m.rotation.set(d.g[0] * s, d.g[1] * s, d.z + d.g[2] * s);
    });
    simG.rotation.set(0.12 + raton.y * 0.3, -0.42 + raton.x * 0.5 + Math.sin(t * 0.5) * 0.08 + (fin >= 0 ? fin * 0.75 : p * 0.3), 0);
    simG.position.y = Math.sin(t * 0.8) * 0.05;
    muro.visible = fin < 0;
  }

  /* ---------- Cámara: posición, objetivo, desplazamiento en pantalla, luces y fondo ---------- */
  /* dx, dy: fracción de pantalla que se corre el objeto. En vertical el objeto sube y se aleja. */
  function toma(pos, obj, dx, dy, lejos, o) { return { pos: pos, obj: obj, dx: dx, dy: dy, lejos: lejos, o: o }; }
  var MIRA = {
    inicio: function (p) { return toma([mez(2.4, 4.4, p), mez(6.6, 2.5, p), mez(6.6, 4.6, p)], [0, mez(0, 0.35, p), 0], mez(0.21, 0.13, p), [mez(0.02, 0.05, p), mez(0.02, 0.1, p)], 1.3, { fondo: NOCHE, amb: 0.42, sol: 0.72, env: 0.42, n: [8, 27], luz: [7, 8, -5], area: 15 }); },
    problema: function (p) { var a = mez(0.75, -0.5, p), r = mez(17, 13, p); return toma([Math.sin(a) * r, mez(11, 6.5, p), Math.cos(a) * r], [0.5, mez(0.2, 2.1, suave(p, 0.5, 0.9)), 0.5], 0, [0.12, 0.13], 1.25, { fondo: NOCHE, amb: 0.26, sol: 0.42, env: 0.24, n: [12, 36], luz: [8, 7, -7], area: 17 }); },
    servicios: function () { return toma([0, ALT, 9], [0, ALT, 0], 0.21, [0, 0.17], 1.6, { fondo: COBALTO, amb: 0.45, sol: 0.85, env: 0.55, n: [16, 34], luz: [-4, 6, 7], area: 6 }); },
    clientes: function () { return toma([0, ALT, 9.6], [0, ALT, 0], 0.2, [0, 0.17], 1.72, { fondo: NOCHE, amb: 0.3, sol: 0.75, env: 0.5, n: [9, 21], luz: [-4, 6, 7], area: 8 }); },
    proceso: function () { return toma([0, ALT, 10], [0, ALT, 0], 0.22, [0, 0.17], 1.4, { fondo: CREMA, amb: 0.35, sol: 0.95, env: 0.45, n: [30, 60], luz: [-4, 6, 8], area: 8 }); },
    final: function (p) { var z = mez(13, 11, p); return toma([0, ALT, z], [0, ALT, 0], 0.25, [0.03, 0.03], 1.55, { fondo: NOCHE, amb: 0.3, sol: 0.95, env: 0.5, n: [20, 40], luz: [-4, 6, 8], area: 8 }); }
  };
  var mats = []; mundo.traverse(function (o) { if (o.material && o.material.envMapIntensity !== undefined && mats.indexOf(o.material) < 0) mats.push(o.material); });

  var W = 1, HH = 1, vertical = false;
  function tam(forzar) {
    /* En el teléfono la barra del navegador dispara "resize" al deslizar: si el lienzo mide lo mismo, no se rehace */
    if (!forzar && W === cont.clientWidth && HH === cont.clientHeight) return;
    W = cont.clientWidth; HH = cont.clientHeight; if (!W || !HH) return;
    renderer.setSize(W, HH, false); camara.aspect = W / HH; vertical = W / HH < 1; sucio = true;
  }
  addEventListener('resize', function () { tam(); });

  var ratonO = { x: 0, y: 0 }, raton = { x: 0, y: 0 }, punta = new T.Vector2(), hayPunta = false;
  addEventListener('pointermove', function (e) {
    if (quieto || movil) return;
    punta.set(e.clientX / W * 2 - 1, 1 - e.clientY / HH * 2); hayPunta = e.pointerType === 'mouse';
    ratonO.x = punta.x; ratonO.y = -punta.y; if (!hayPunta) { ratonO.x *= 0.5; ratonO.y *= 0.5; }
  }, { passive: true });

  /* Estado suavizado: u = índice de escena + avance; tr = transición con la siguiente */
  var s = escenas.map(function () { return { p: 0, e: 0 }; }), sucio = true, primera = true, reloj = 0, antes = 0, nitidez = [], nivel = 0, turno = false, saltado = 0, omite = 8;
  var vPos = new T.Vector3(), vObj = new T.Vector3(), vA = new T.Vector3();
  function estado(dt) {
    var k = primera || quieto ? 1 : 1 - Math.exp(-dt * (movil ? 26 : 12)), mov = 0;
    escenas.forEach(function (x, i) {
      var p = x.p, n = x.pasos.length;
      if (quieto) p = n ? (Math.min(n - 1, Math.floor(p * n)) + 0.6) / n : (x.id === 'final' ? 0.6 : 0);  /* sin viaje: una toma por paso */
      var e = quieto ? Math.round(x.e) : x.e, a = s[i];
      mov += Math.abs(p - a.p) + Math.abs(e - a.e);
      if (x.id === 'final' && x.e > 0) { a.e = e = 1; }  /* llega tapado por las secciones planas */
      a.p += (p - a.p) * k; a.e += (e - a.e) * k;
    });
    return mov > 0.0004;
  }
  function pinta(dt) {
    var i = 0; for (var j = 1; j < s.length; j++) if (s[j].e > 0.002) i = j;
    var id = escenas[i].id, b = MIRA[id](s[i].p), q = 1, a = b;
    if (i > 0 && s[i].e < 0.998 && id !== 'final') { a = MIRA[escenas[i - 1].id](s[i - 1].p); q = suave(s[i].e, 0.05, 0.95); }
    var qc = suave(q, 0.38, 0.62), vis = function (n) { return id === n || (a !== b && escenas[i - 1].id === n); };
    function m(f) { return mez(f(a), f(b), q); }

    vPos.fromArray(a.pos).lerp(vA.fromArray(b.pos), q); vObj.fromArray(a.obj).lerp(vA.fromArray(b.obj), q);
    if (vertical) vPos.sub(vObj).multiplyScalar(m(function (x) { return x.lejos; }) * Math.max(1, 0.5 / camara.aspect)).add(vObj);
    else vPos.sub(vObj).multiplyScalar(Math.max(1, 1.62 / camara.aspect)).add(vObj);
    camara.position.copy(vPos); camara.lookAt(vObj);
    var dx = vertical ? 0 : m(function (x) { return x.dx; }), dy = m(function (x) { return x.dy[vertical ? 1 : 0]; });
    camara.setViewOffset(W, HH, -dx * W, dy * HH, W, HH);

    mundo.fog.color.copy(a.o.fondo).lerp(b.o.fondo, qc); mundo.background.copy(mundo.fog.color).convertLinearToSRGB(); /* r128 no convierte el color de fondo */
    var ex = vertical ? 1.45 : 1.1;
    mundo.fog.near = m(function (x) { return x.o.n[0]; }) * ex; mundo.fog.far = m(function (x) { return x.o.n[1]; }) * ex;
    ambiente.intensity = m(function (x) { return x.o.amb; }); sol.intensity = m(function (x) { return x.o.sol; });
    var env = m(function (x) { return x.o.env; }); mats.forEach(function (x) { x.envMapIntensity = env; });
    var ref = q < 0.5 ? a : b;
    sol.target.position.copy(vA.fromArray(ref.obj)); sol.position.copy(vA).add(new T.Vector3().fromArray(ref.o.luz).multiplyScalar(1.6));
    var sc = sol.shadow.camera, ar = ref.o.area; if (sc.right !== ar) { sc.left = sc.bottom = -ar; sc.right = sc.top = ar; sc.near = 0.5; sc.far = 45; sc.updateProjectionMatrix(); }

    campo.visible = vis('inicio') || vis('problema');
    tel.visible = vis('servicios'); gal.visible = vis('clientes'); sim.visible = vis('proceso') || id === 'final';
    /* Entre escenarios, el que sale sube y el que entra llega desde abajo, al ritmo del scroll */
    var viaje = a !== b && i > 2 ? vPos.distanceTo(vObj) * 0.63 * 1.05 : 0;
    [tel, gal, sim].forEach(function (g, n) { g.position.y = ALT + (n + 2 === i ? -(1 - q) * viaje : n + 3 === i ? q * viaje : 0); });
    faro.intensity = 0;
    renderer.shadowMap.autoUpdate = sim.visible;  /* solo el símbolo proyecta sombra que se aprecie */
    if (campo.visible) {
      if (hayPunta && id === 'inicio') { camara.updateMatrixWorld(); rayo.setFromCamera(punta, camara); rayo.ray.intersectPlane(piso, toque); }
      moverCampo(reloj, suave(s[1].e, 0.15, 1), suave(s[1].p, 0.6, 0.86), dt);
    }
    if (tel.visible) moverTelefono(s[2].p, reloj, raton);
    if (gal.visible) moverClientes(s[3].p, reloj, raton);
    if (sim.visible) moverSimbolo(s[4].p, id === 'final' ? s[5].p : -1, reloj, raton);
    renderer.render(mundo, camara);
  }
  function tapado() {
    /* Las secciones planas cubren el lienzo: no se dibuja */
    var y = scrollY, a = secciones[5], b = secciones[6];
    return y > a.arriba + 4 && y + innerHeight < b.arriba + b.alto - 4;
  }
  function bucle(ahora) {
    requestAnimationFrame(bucle);
    var dt = Math.min(0.1, (ahora - antes) / 1000 || 0.016), real = ahora - antes; antes = ahora;
    if (document.hidden || tapado()) return;
    var mueve = estado(dt);
    /* En el teléfono solo se dibuja al deslizar: en reposo no gasta nada */
    if ((quieto || movil) && !mueve && !sucio) return;
    /* Sin scroll, el movimiento de ambiente va a la mitad de cuadros: descansa el equipo y la batería */
    if (!mueve && !sucio && !quieto && (turno = !turno)) { saltado = real; return; }
    real += saltado; dt = Math.min(0.1, dt + saltado / 1000);
    if (!quieto) reloj += dt;
    raton.x += (ratonO.x - raton.x) * (1 - Math.exp(-dt * 5)); raton.y += (ratonO.y - raton.y) * (1 - Math.exp(-dt * 5));
    pinta(dt); sucio = false;
    if (primera) { primera = false; document.documentElement.classList.add('con-3d'); cont.classList.add('listo'); return; }
    /* Si el equipo va lento, aligera enseguida: cuanto más lento, más escalones de una vez */
    if (saltado) real /= 2;  /* cuadro de reposo: se dibuja uno de cada dos */
    saltado = 0;
    if (omite) omite--; else nitidez.push(Math.min(real, 1000));
    if (nitidez.length >= (real > 200 ? 3 : nivel ? 20 : 12)) {
      var prom = nitidez.reduce(function (x, y) { return x + y; }) / nitidez.length; nitidez = [];
      if (prom > 24 && nivel < 4) aligera(prom > 60 ? 3 : nivel + 1);
      else if (prom > (movil ? 45 : 90) && nivel === 4) quieto = sucio = true;  /* sin aceleración gráfica: una toma fija por paso */
      else if (prom > 45 && nivel === 4) { pr = Math.max(0.5, pr * 0.8); renderer.setPixelRatio(pr); tam(true); }
    }
  }
  function aligera(n) {
    nivel = Math.max(n, nivel + 1);
    pr = Math.min(pr, [2, 1.25, 1, 0.8, 0.6][nivel]); renderer.setPixelRatio(pr);
    if (nivel >= 2) sol.castShadow = false;
    tam(true);
  }
  document.addEventListener('visibilitychange', function () { omite = 5; nitidez = []; });

  /* Prepara escenas y fotos en ratos libres para que el scroll no se trabe al llegar a ellas */
  var espera = window.requestIdleCallback ? function (f) { requestIdleCallback(f, { timeout: 600 }); } : function (f) { setTimeout(f, 60); };
  var cola = [];
  function siguiente() { var t = cola.shift(); if (!t) return; if (t.image && (t.image.complete !== false)) renderer.initTexture(t); omite = Math.max(omite, 2); espera(siguiente); }
  T.DefaultLoadingManager.onLoad = function () {
    sucio = true;
    espera(function () {
      [campo, tel, gal, sim].concat(cortejos).forEach(function (g) { g.visible = true; });
      renderer.compile(mundo, camara); sucio = true;
      cola = pantallas.concat(otrosWeb, fotosPost, fotosCli); espera(siguiente);
    });
  };
  T.DefaultLoadingManager.onProgress = function () { sucio = true; };

  var bPausa = document.getElementById('pausa');
  if (!reducir) {
    bPausa.hidden = false;
    bPausa.addEventListener('click', function () {
      quieto = !quieto; sucio = true; bPausa.setAttribute('aria-pressed', quieto);
    });
  }
  renderer.domElement.addEventListener('webglcontextlost', function (e) { e.preventDefault(); document.documentElement.classList.remove('con-3d'); cont.classList.remove('listo'); });
  renderer.domElement.addEventListener('webglcontextrestored', function () { document.documentElement.classList.add('con-3d'); cont.classList.add('listo'); sucio = true; });

  tam();
  requestAnimationFrame(bucle);
})();
