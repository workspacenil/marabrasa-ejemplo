(() => {
  "use strict";
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const q = new URLSearchParams(location.search), CAPTURA = q.has("captura");
  /* ?movimiento=si fuerza las animaciones aunque el sistema las tenga desactivadas; ?movimiento=no las quita */
  let quieto = q.get("movimiento") === "no" || (q.get("movimiento") !== "si" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const raiz = document.documentElement; raiz.classList.toggle("quieto", quieto); raiz.classList.toggle("captura", CAPTURA);

  const PLATOS = [
    { id: "lonja", mesa: "azul", nombre: "Lonja", que: "Langostinos, mejillones, almejas y calamar en caldo de pescado de roca.", precio: 19, tags: ["Seco", "Con marisco"], al: ["Crustáceos", "Moluscos", "Pescado"],
      ancho: [["limon", 141, 29, 20, 1.15], ["langostino", 203, 31, 150], ["mejillon", 118, 28, 30, 1.1], ["almeja", 131, 34, 70], ["mejillon", 320, 31, 200], ["limon", 38, 31, 0]],
      movil: [["limon", 128, 26, 20, 1.1], ["langostino", 222, 29, 150, .9], ["mejillon", 48, 27, 40], ["almeja", 318, 26, 70]] },
    { id: "lena", mesa: "barro", nombre: "Corral", que: "Pollo, judía verde plana, garrofó y romero. La de siempre, sobre leña.", precio: 17, tags: ["Seco", "Sin marisco"], al: ["Apio (en el caldo)"],
      ancho: [["romero", 145, 29, 50, 1.1], ["tomate", 206, 29, 20, 1.2], ["judia", 40, 31, 130], ["garrofon", 128, 27, 30, 1.2], ["garrofon", 123, 31, 80, 1.1], ["romero", 316, 30, 120]],
      movil: [["romero", 132, 27, 40, .95], ["tomate", 226, 27, 20, 1.1], ["judia", 48, 27, 130, .9], ["garrofon", 316, 26, 30, 1.1]] },
    { id: "negro", mesa: "hueso", nombre: "Tinta", claro: true, que: "Arroz negro con calamar, langostinos y alioli de la casa.", precio: 20, tags: ["Seco", "Con alioli"], al: ["Crustáceos", "Moluscos", "Pescado", "Huevo"],
      ancho: [["calamar", 142, 28, 20, 1.1], ["limon", 203, 29, 40, 1.15], ["calamar", 128, 32, 90, .9], ["langostino", 322, 33, 60, .95], ["calamar", 40, 31, 150]],
      movil: [["calamar", 130, 26, 20], ["limon", 226, 27, 40, 1.1], ["calamar", 46, 26, 90], ["langostino", 318, 29, 20, .9]] },
    { id: "huerta", mesa: "verde", nombre: "Huerta", que: "Espárragos, champiñón, tomate, guisantes y pimiento asado.", precio: 16, tags: ["Seco", "Todo vegetal"], al: ["Apio (en el caldo)"],
      ancho: [["tomate", 143, 28, 10, 1.25], ["esparrago", 203, 30, 115], ["tomate", 130, 31, 80, 1.1], ["esparrago", 318, 30, 40], ["judia", 42, 30, 140]],
      movil: [["tomate", 130, 26, 10, 1.15], ["esparrago", 224, 28, 130, .9], ["pimiento", 46, 27, 20, .9], ["tomate", 318, 25, 80]] }
  ];
  const ABRIR = [["Tomate rallado, aceite y pan", 5], ["Croquetas de puchero, 6 unidades", 9], ["Mejillones al vapor", 11], ["Ensalada de la huerta", 10]];
  const ACABAR = [["Naranja con canela", 5], ["Arroz con leche tostado", 6], ["Flan de calabaza", 6]];
  const euro = n => n + "\u00a0€";

  /* ---------- la mesa que gira */
  const escena = $("#escenario"), seccion = $("#inicio"), hueco = $("#hueco"), fija = $("#fija"), N = PLATOS.length;
  let mesa = null, actual = 0, girando = !quieto;
  try { mesa = new Mesa($("#lienzo"), hueco, PLATOS); } catch (e) { /* sin tarjeta gráfica: se queda la imagen fija */ }

  let cambio = 0;
  function textoDe(i) {
    const p = PLATOS[i], c = $("#corta"), turno = ++cambio;
    const pone = () => {
      if (turno !== cambio) return;
      $("#nombre").textContent = p.nombre; $("#que").textContent = p.que; $("#precio").textContent = euro(p.precio);
      $("#etiquetas").replaceChildren(...p.tags.map(t => Object.assign(document.createElement("li"), { textContent: t })));
      $("#tocar-nombre").textContent = p.nombre; c.classList.remove("sale"); c.classList.add("entra");
    };
    c.classList.remove("entra");
    if (quieto) return pone();
    c.classList.add("sale"); espera(pone, 170);
  }
  /* plan B sin tarjeta gráfica: foto fija y su azulejo */
  function sinMesa() { mesa = null; raiz.classList.remove("gl"); fija.src = `img/${PLATOS[actual].id}.webp`; escena.style.backgroundImage = `url(img/mesa-${PLATOS[actual].mesa}-p.webp)`; }
  function elegir(i, mover, deScroll) {
    i = Math.min(Math.max(i, 0), N - 1);
    if (mover && !quieto) { const y = scrollDe(i); if (Math.abs(scrollY - y) > 4) window.scrollTo({ top: y, behavior: "instant" }); }
    if (mesa && !deScroll) { mesa.meta = i; mesa.sigue = false; }
    if (i === actual) return;
    actual = i; document.body.dataset.tono = PLATOS[i].claro ? "hueso" : "noche";
    $$(".ruleta button").forEach((b, k) => b.setAttribute("aria-pressed", k === i));
    textoDe(i);
    if (!mesa) sinMesa();
  }
  const recorrido = () => seccion.offsetHeight - escena.offsetHeight;
  const scrollDe = i => seccion.offsetTop + recorrido() * i / (N - 1);
  /* el plato sigue al scroll de forma continua, con un pequeño reposo en cada arroz */
  const reposo = x => { const k = Math.floor(x), f = Math.min(Math.max((x - k - .12) / .76, 0), 1); return k + f * f * (3 - 2 * f); };
  let asienta = 0;
  function alDeslizar() {
    $("#cabecera").classList.toggle("pegada", scrollY > seccion.offsetHeight - 210);
    if (quieto || (mesa && mesa.arrastra)) return;
    const r = recorrido(); if (r <= 0 || scrollY > seccion.offsetHeight) return;
    const x = Math.min(Math.max(scrollY - seccion.offsetTop, 0) / r, 1) * (N - 1);
    if (mesa) { mesa.meta = reposo(x); mesa.sigue = true; }
    elegir(Math.round(x), false, true);
    clearTimeout(asienta);                    // al parar, se coloca en el arroz más cercano
    asienta = setTimeout(() => { if (mesa && mesa.sigue) { mesa.sigue = false; mesa.meta = Math.round(x); } }, 220);
  }
  addEventListener("scroll", alDeslizar, { passive: true });
  $$(".ruleta button").forEach(b => b.addEventListener("click", () => elegir(+b.dataset.ir, true)));

  /* arrastre: el plato sigue al dedo y al soltar se decide por posición y velocidad */
  const zona = $("#tocar"); let dedo = null, movido = false;
  zona.addEventListener("pointerdown", e => { if (e.button) return; dedo = { x: e.clientX, y: e.clientY, p0: mesa ? mesa.pos : actual, t: e.timeStamp, v: 0, u: 0 }; movido = false; });
  zona.addEventListener("pointermove", e => {
    if (!dedo) return;
    const dx = e.clientX - dedo.x, dy = mesa && !mesa.movil ? e.clientY - dedo.y : 0;
    if (!movido && Math.hypot(dx, dy) > 7) { movido = true; zona.setPointerCapture(e.pointerId); if (mesa && !quieto) mesa.arrastra = true; }
    if (!movido) return;
    let u = -(Math.abs(dx) > Math.abs(dy) ? dx : dy) / (mesa ? mesa.D : innerWidth);
    const dt = Math.max(e.timeStamp - dedo.t, 1); dedo.v = dedo.v * .6 + (u - dedo.u) / dt * 1000 * .4; dedo.t = e.timeStamp; dedo.u = u;
    if (mesa && mesa.arrastra) {
      let p = dedo.p0 + u; if (p < 0) p *= .35; if (p > N - 1) p = N - 1 + (p - N + 1) * .35;
      mesa.pos = p; mesa.vel = 0;
    }
  });
  const suelta = e => {
    if (!dedo) return; const d = dedo; dedo = null;
    if (!movido) return;
    if (mesa) { mesa.arrastra = false; mesa.vel = Math.max(Math.min(d.v, 5), -5); }
    if (e.type === "pointercancel") return elegir(actual, true);
    const destino = Math.round(d.p0 + d.u + d.v * .22), ini = Math.round(d.p0);
    elegir(Math.min(Math.max(destino, ini - 1), ini + 1), true);
  };
  zona.addEventListener("pointerup", suelta); zona.addEventListener("pointercancel", suelta);
  zona.addEventListener("click", e => { if (movido) { movido = false; return; } abrirFicha(actual, zona); });
  zona.addEventListener("keydown", e => {
    const s = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (s) { e.preventDefault(); elegir(actual + s, true); }
  });

  const boton = $("#mover");
  function pintaBoton() { boton.setAttribute("aria-pressed", girando); $("#mover-texto").textContent = girando ? "Parar giro" : "Activar giro"; }
  boton.addEventListener("click", () => {
    girando = !girando;
    if (girando && quieto) { quieto = false; raiz.classList.remove("quieto"); if (mesa) mesa.quieto = false; medir(); }
    if (mesa) mesa.pausa = !girando; pintaBoton();
  });
  pintaBoton();

  /* ---------- reloj único: así el movimiento se puede grabar fotograma a fotograma */
  let ultimo = 0, visible = true; const pendientes = []; let T = 0;
  function espera(f, ms) { if (CAPTURA) pendientes.push([T + ms, f]); else setTimeout(f, ms); }
  function paso(dt) { if (!mesa) return; const g = mesa.giro; mesa.paso(dt); if (mesa.pausa) mesa.giro = g; mesa.dibujar(); }
  function bucle(t) { const dt = (t - ultimo) / 1000; ultimo = t; if (visible) paso(dt); requestAnimationFrame(bucle); }
  function medir() {
    raiz.style.setProperty("--cab", $("#cabecera").offsetHeight + "px");
    if (mesa) { mesa.medir(); mesa.dibujar(); }
  }
  addEventListener("resize", medir);
  if (mesa) {
    mesa.quieto = quieto; medir();
    mesa.lista = mesa.cargar(() => { raiz.classList.add("gl"); if (quieto) mesa.dibujar(); }).catch(sinMesa);
    new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(escena);
    $("#lienzo").addEventListener("webglcontextlost", e => { e.preventDefault(); sinMesa(); });
    if (!CAPTURA) requestAnimationFrame(t => { ultimo = t; bucle(t); });
  }

  /* ---------- carta */
  $("#arroces").replaceChildren(...PLATOS.map((p, i) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "arroz";
    b.innerHTML = `<img src="img/${p.id}.webp" width="900" height="900" loading="lazy" alt=""><span class="t"><span>${p.nombre}</span><span>${euro(p.precio)}</span></span><span class="d">${p.que}</span>`;
    b.addEventListener("click", () => abrirFicha(i, b)); return b;
  }));
  const linea = ([n, e]) => {
    const li = document.createElement("li"); li.innerHTML = `<span>${n}</span><b>${euro(e)}</b><button class="mas" type="button" aria-label="Añadir ${n}">+</button>`;
    li.lastChild.addEventListener("click", () => anadir({ nombre: n, detalle: "", euros: e })); return li;
  };
  $("#abrir").replaceChildren(...ABRIR.map(linea)); $("#acabar").replaceChildren(...ACABAR.map(linea));

  /* ---------- ficha y pedido */
  const ficha = $("#ficha"), pedido = $("#pedido"); let enFicha = 0, gente = 2; const cesta = [];
  function abrirFicha(i) {
    const p = PLATOS[i]; enFicha = i; gente = 2;
    $("#f-foto").src = `img/${p.id}.webp`; $("#f-nombre").textContent = p.nombre; $("#f-que").textContent = p.que;
    $("#f-alergenos").replaceChildren(...p.al.map(t => Object.assign(document.createElement("li"), { textContent: t })));
    pintaTam(); abre(ficha); if (mesa) mesa.abierta = true;
  }
  $("#f-tamanos").replaceChildren(...[[2, 26], [3, 33], [4, 40]].map(([n, d]) => {
    const b = document.createElement("button"); b.type = "button"; b.dataset.n = n;
    b.innerHTML = `<i style="width:${d}px;height:${d}px"></i>${n} personas`; b.addEventListener("click", () => { gente = n; pintaTam(); }); return b;
  }));
  function pintaTam() { $$("#f-tamanos button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.n === gente)); $("#f-total").textContent = euro(PLATOS[enFicha].precio * gente); }
  $("#ver-ficha").addEventListener("click", () => abrirFicha(actual));
  $("#f-anadir").addEventListener("click", () => { const p = PLATOS[enFicha]; anadir({ id: p.id, nombre: p.nombre, detalle: `Para ${gente} personas`, euros: p.precio * gente }); ficha.close(); });

  let fuera = 0;
  function anadir(x) {
    cesta.push(x); pintaCesta(); const c = $("#abrir-pedido"); c.classList.remove("salta"); void c.offsetWidth; if (!quieto) c.classList.add("salta");
    const f = $("#flota"); f.textContent = `${x.nombre.split(",")[0]}: añadido al pedido`; f.classList.add("ve"); const n = ++fuera; espera(() => { if (n === fuera) f.classList.remove("ve"); }, 2200);
  }
  function pintaCesta() {
    const n = cesta.length, c = $("#cuenta"); c.textContent = n; c.hidden = !n; $("#abrir-pedido").setAttribute("aria-label", `Ver tu pedido, ${n} ${n === 1 ? "plato" : "platos"}`);
    $("#p-lineas").replaceChildren(...cesta.map((x, i) => {
      const li = document.createElement("li"); li.innerHTML = `${x.id ? `<img src="img/${x.id}-mini.webp" width="320" height="320" alt="">` : "<span></span>"}<span><b>${x.nombre}</b>${x.detalle ? x.detalle + " · " : ""}${euro(x.euros)}</span><button class="quita" type="button" aria-label="Quitar ${x.nombre}">Quitar</button>`;
      li.lastChild.addEventListener("click", () => { cesta.splice(i, 1); pintaCesta(); $("#p-titulo").focus(); }); return li;
    }));
    $("#p-total").innerHTML = n ? `<span>Total de ejemplo</span><span>${euro(cesta.reduce((s, x) => s + x.euros, 0))}</span>` : "<span>Aún no hay nada</span>";
    $("#p-enviar").hidden = !n; $("#p-nota").textContent = "Demostración: no se envía ni se cobra nada.";
  }
  $("#p-titulo").tabIndex = -1; pintaCesta();
  $("#abrir-pedido").addEventListener("click", () => abre(pedido));
  $("#p-enviar").addEventListener("click", () => { $("#p-nota").textContent = "Aquí el pedido llegaría al negocio. Es una demostración: no se ha enviado ni cobrado nada."; });

  function abre(d) { d.style.removeProperty("--baja"); if (CAPTURA) d.show(); else d.showModal(); }
  [ficha, pedido].forEach(d => {
    d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-cerrar]")) d.close(); });
    d.addEventListener("close", () => { if (mesa) mesa.abierta = false; });
    const asa = d.querySelector(".asa"); let y0 = null, y = 0, v = 0, t = 0;
    asa.addEventListener("pointerdown", e => { y0 = e.clientY; y = v = 0; t = e.timeStamp; asa.setPointerCapture(e.pointerId); d.classList.add("tira"); });
    asa.addEventListener("pointermove", e => { if (y0 === null) return; const n = Math.max(e.clientY - y0, 0); v = (n - y) / Math.max(e.timeStamp - t, 1); y = n; t = e.timeStamp; d.style.setProperty("--baja", y + "px"); });
    const fin = () => { if (y0 === null) return; y0 = null; d.classList.remove("tira"); if (y > 130 || v > .5) d.close(); else d.style.setProperty("--baja", "0px"); };
    asa.addEventListener("pointerup", fin); asa.addEventListener("pointercancel", fin);
  });

  /* ---------- fuego */
  const EXPLICA = ["El caldo hierve con fuerza y el grano se reparte. A partir de aquí ya no se remueve.", "Se baja la llama y el arroz bebe despacio. Es el momento de colocar el marisco o la verdura encima.", "Se sube otra vez, poco rato. El fondo se tuesta y suena distinto: eso es el socarrat.", "Fuera del fuego, tapado con un paño. El grano termina de asentarse antes de ir a la mesa."];
  const CORTES = [70, 30, 16, -1], llama = $("#llama");
  $$("#momentos button").forEach((b, i, L) => b.addEventListener("click", () => { L.forEach((o, k) => o.setAttribute("aria-pressed", k === i)); $("#explica").textContent = EXPLICA[i]; llama.style.clipPath = `inset(-9px ${CORTES[i]}% -9px 0)`; }));

  /* ---------- reserva de demostración */
  const opcion = (padre, textos, elegido, alCambiar) => { padre.replaceChildren(...textos.map((t, i) => { const b = document.createElement("button"); b.type = "button"; b.innerHTML = t; b.setAttribute("aria-pressed", i === elegido); b.addEventListener("click", () => { [...padre.children].forEach(o => o.setAttribute("aria-pressed", o === b)); alCambiar(i); }); return b; })); };
  const r = { dia: 0, hora: 1, arroz: 0 }, dias = [], hoy = new Date();
  for (let k = 1; dias.length < 5; k++) { const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + k); if (d.getDay() > 2 || d.getDay() === 0) dias.push(d); }
  const horas = ["13:30", "14:00", "14:30", "15:00"], corto = new Intl.DateTimeFormat("es", { weekday: "short" }), largo = new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long" });
  const limpia = () => { $("#resultado").textContent = ""; };
  opcion($("#dias"), dias.map(d => `${corto.format(d)}<b>${d.getDate()}</b>`), 0, i => { r.dia = i; limpia(); });
  opcion($("#horas"), horas, 1, i => { r.hora = i; limpia(); });
  const encargos = ["Lo decidimos allí", ...PLATOS.map(p => p.nombre)]; opcion($("#encargo"), encargos, 0, i => { r.arroz = i; limpia(); });
  let personas = 2; $$("[data-suma]").forEach(b => b.addEventListener("click", () => { personas = Math.min(Math.max(personas + +b.dataset.suma, 1), 12); $("#personas").textContent = personas; limpia(); }));
  $("#form-reserva").addEventListener("submit", e => {
    e.preventDefault();
    $("#resultado").textContent = `Quedaría así: ${largo.format(dias[r.dia])} a las ${horas[r.hora]}, ${personas} ${personas === 1 ? "persona" : "personas"}${r.arroz ? `, con el arroz ${encargos[r.arroz]} encargado` : ""}. Es una demostración: no se ha reservado nada.`;
  });

  alDeslizar();
  if (CAPTURA) window.__web = { avanza(dt) { T += dt * 1000; for (let i = 0; i < pendientes.length;) if (pendientes[i][0] <= T) pendientes.splice(i, 1)[0][1](); else i++; paso(dt); }, elegir, abrirFicha, mesa, medir };
})();
