/* Negocio Inteligente Puebla · animaciones de la página
   1) Símbolo de la marca en 3D (Three.js): tres cuartos de círculo cobalto y el cuadro amarillo
      que "sobresale". Las piezas llegan desde fuera, se ensamblan y siguen al cursor.
   2) Tarjetas de precios con inclinación 3D.
   3) Aparición suave de secciones al desplazarse.
   Todo se desactiva con "reducir movimiento" y la página funciona igual sin JavaScript. */
(function () {
  'use strict';
  var reducir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 3. Aparición al desplazarse ---------- */
  var aparecen = document.querySelectorAll('.aparece');
  if (reducir || !('IntersectionObserver' in window)) {
    aparecen.forEach(function (el) { el.classList.add('visible'); });
  } else {
    var obsAparece = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('visible'); obsAparece.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    aparecen.forEach(function (el) { obsAparece.observe(el); });
  }

  /* ---------- 2. Tarjetas con inclinación 3D ---------- */
  var finoPuntero = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!reducir && finoPuntero) {
    document.querySelectorAll('.tarjeta-3d, .inclina').forEach(function (el) {
      var max = el.classList.contains('inclina') ? 14 : 9;
      el.addEventListener('pointermove', function (ev) {
        var r = el.getBoundingClientRect();
        var x = (ev.clientX - r.left) / r.width - 0.5;
        var y = (ev.clientY - r.top) / r.height - 0.5;
        el.style.transform = 'rotateY(' + (x * max).toFixed(2) + 'deg) rotateX(' + (-y * max).toFixed(2) + 'deg) translateZ(0)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
  }

  /* ---------- 1. Símbolo en 3D ---------- */
  var cont = document.getElementById('escena');
  if (!cont || !window.THREE) return;
  var prueba = document.createElement('canvas');
  var gl = prueba.getContext('webgl') || prueba.getContext('experimental-webgl');
  if (!gl) return; /* sin WebGL se queda el símbolo plano en SVG */

  var T = window.THREE;
  var renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) { return; }
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  cont.appendChild(renderer.domElement);
  cont.classList.add('con-3d');

  var escena = new T.Scene();
  var camara = new T.PerspectiveCamera(35, 1, 0.1, 100);
  camara.position.set(0, 0, 9);

  escena.add(new T.AmbientLight(0xffffff, 0.55));
  var luz = new T.DirectionalLight(0xffffff, 0.95);
  luz.position.set(-4, 5, 7);
  escena.add(luz);
  var luzAzul = new T.PointLight(0x6f84ff, 0.8, 20);
  luzAzul.position.set(4, -3, 4);
  escena.add(luzAzul);

  /* Geometría: mismas proporciones que el símbolo del manual (rejilla de 64, radio 26, separación 4) */
  var U = 1 / 13;          /* 26 unidades = 2 en la escena */
  var R = 26 * U, G = 2 * U, PROF = 0.42;
  var biselado = { depth: PROF, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 48 };

  function cuartoDeCirculo(inicio) {
    var s = new T.Shape();
    s.moveTo(0, 0);
    s.absarc(0, 0, R, inicio, inicio + Math.PI / 2, false);
    s.lineTo(0, 0);
    var g = new T.ExtrudeGeometry(s, biselado);
    g.translate(0, 0, -PROF / 2);
    return g;
  }
  var matCobalto = new T.MeshStandardMaterial({ color: new T.Color(0x2b45ff).convertSRGBToLinear(), roughness: 0.34, metalness: 0.15 });
  var matTalavera = new T.MeshStandardMaterial({ color: new T.Color(0xffc21a).convertSRGBToLinear(), roughness: 0.3, metalness: 0.08 });

  var grupo = new T.Group();
  escena.add(grupo);

  /* Cada pieza: geometría, posición final (esquina en el centro, separadas por G) y punto de partida */
  var piezas = [
    { m: new T.Mesh(cuartoDeCirculo(Math.PI / 2), matCobalto), fin: [-G, G, 0], ini: [-5, 4, -3], giro: [1.2, -2, 0.6] },        /* arriba izquierda */
    { m: new T.Mesh(cuartoDeCirculo(0), matCobalto), fin: [G, G, 0], ini: [5, 4.5, -2], giro: [-1.4, 1.6, -0.4] },                /* arriba derecha */
    { m: new T.Mesh(cuartoDeCirculo(Math.PI), matCobalto), fin: [-G, -G, 0], ini: [-5, -4, -2], giro: [1.6, 1.2, 0.8] }          /* abajo izquierda */
  ];
  var cuadroGeo = new T.BoxGeometry(R, R, PROF + 0.1, 1, 1, 1);
  cuadroGeo.translate(R / 2, -R / 2, 0);
  var cuadro = { m: new T.Mesh(cuadroGeo, matTalavera), fin: [G, -G, 0], ini: [5, -4.5, 3], giro: [-2, -1.5, 1.2], esCuadro: true };
  piezas.push(cuadro);
  piezas.forEach(function (p) { grupo.add(p.m); });

  /* Partículas suaves de fondo (cuadritos como mosaico) */
  var particulas = new T.Group();
  var miniGeo = new T.PlaneGeometry(0.08, 0.08);
  var semilla = 7;
  function azar() { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; }
  for (var i = 0; i < 46; i++) {
    var amarilla = azar() < 0.18;
    var mini = new T.Mesh(miniGeo, new T.MeshBasicMaterial({ color: new T.Color(amarilla ? 0xffc21a : 0x2b45ff).convertSRGBToLinear(), transparent: true, opacity: amarilla ? 0.75 : 0.45 }));
    mini.position.set((azar() - 0.5) * 9, (azar() - 0.5) * 7, -2 - azar() * 3);
    mini.rotation.z = azar() * Math.PI;
    mini.userData.v = 0.15 + azar() * 0.35;
    particulas.add(mini);
  }
  escena.add(particulas);

  /* Tamaño */
  function ajustar() {
    var w = cont.clientWidth, h = cont.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    camara.position.z = w < 420 ? 12 : 11;
    camara.updateProjectionMatrix();
  }
  var obsTam = new ResizeObserver(ajustar);
  obsTam.observe(cont);
  ajustar();

  /* Interacción con el cursor o el dedo */
  var objetivo = { x: 0, y: 0 }, actual = { x: 0, y: 0 };
  function mover(ev) {
    var r = cont.getBoundingClientRect();
    objetivo.x = ((ev.clientX - r.left) / r.width - 0.5) * 2;
    objetivo.y = ((ev.clientY - r.top) / r.height - 0.5) * 2;
  }
  cont.addEventListener('pointermove', mover);
  cont.addEventListener('pointerleave', function () { objetivo.x = 0; objetivo.y = 0; });

  /* Animación */
  function suave(t) { return 1 - Math.pow(1 - t, 3); }
  var inicio = performance.now();
  var DUR = reducir ? 0 : 1600;
  var visible = true;
  var obsVis = new IntersectionObserver(function (e) { visible = e[0].isIntersecting; });
  obsVis.observe(cont);

  function cuadroDeAnimacion(ahora) {
    requestAnimationFrame(cuadroDeAnimacion);
    if (!visible) return;
    var t = (ahora - inicio) / 1000;
    var k = DUR ? Math.min(1, (ahora - inicio) / DUR) : 1;
    var e = suave(k);

    piezas.forEach(function (p, idx) {
      var retraso = idx * 0.08;
      var kk = DUR ? suave(Math.max(0, Math.min(1, (k - retraso) / (1 - retraso)))) : 1;
      p.m.position.set(
        p.ini[0] + (p.fin[0] - p.ini[0]) * kk,
        p.ini[1] + (p.fin[1] - p.ini[1]) * kk,
        p.ini[2] + (p.fin[2] - p.ini[2]) * kk
      );
      p.m.rotation.set(p.giro[0] * (1 - kk), p.giro[1] * (1 - kk), p.giro[2] * (1 - kk));
    });

    /* El cuadro amarillo "sobresale": avanza y late suavemente una vez ensamblado */
    if (!reducir && e >= 1) {
      var latido = (Math.sin(t * 2.2) + 1) / 2;
      cuadro.m.position.z = 0.25 + latido * 0.35;
      cuadro.m.position.x = G + latido * 0.06;
      cuadro.m.position.y = -G - latido * 0.06;
    }

    actual.x += (objetivo.x - actual.x) * 0.06;
    actual.y += (objetivo.y - actual.y) * 0.06;
    var flota = reducir ? 0 : Math.sin(t * 0.9) * 0.08;
    grupo.rotation.y = -0.35 + actual.x * 0.55 + (reducir ? 0 : Math.sin(t * 0.45) * 0.12);
    grupo.rotation.x = 0.18 + actual.y * 0.4;
    grupo.position.y = flota;

    if (!reducir) {
      particulas.children.forEach(function (m) {
        m.position.y += m.userData.v * 0.004;
        m.rotation.z += 0.004;
        if (m.position.y > 3.6) m.position.y = -3.6;
      });
    }
    renderer.render(escena, camara);
  }
  requestAnimationFrame(cuadroDeAnimacion);
})();
