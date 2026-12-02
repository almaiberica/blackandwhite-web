// Black and White · lo poco que necesita moverse en la web. Sin dependencias.
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------------------------------------------------------- cabecera y menú

  const cab = $('[data-cab]');
  const marcarCab = () => cab && cab.classList.toggle('cab--solida', scrollY > 24);
  marcarCab();
  addEventListener('scroll', marcarCab, { passive: true });

  const boton = $('[data-abrir-menu]');
  const menu = $('[data-menu]');
  function cerrarMenu(devolverFoco = true) {
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    boton.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-abierto');
    if (devolverFoco) boton.focus();
  }
  if (boton && menu) {
    boton.addEventListener('click', () => {
      if (!menu.hidden) return cerrarMenu();
      menu.hidden = false;
      boton.setAttribute('aria-expanded', 'true');
      document.body.classList.add('menu-abierto');
      const primero = $('a', menu);
      if (primero) primero.focus();
    });
    menu.addEventListener('click', (e) => {
      if (e.target.closest('a')) cerrarMenu(false);
    });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape') cerrarMenu();
    });
    matchMedia('(min-width: 960px)').addEventListener('change', (e) => e.matches && cerrarMenu(false));
  }

  // ---------------------------------------------------------------- horario: abierto ahora, hoy y cierres

  const DIAS = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  let horario = null;
  try {
    horario = JSON.parse($('#horario').textContent);
  } catch {
    horario = null;
  }
  const aMin = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };
  function ahoraMadrid() {
    const partes = Object.fromEntries(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Madrid',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        weekday: 'short',
        hourCycle: 'h23',
      })
        .formatToParts(new Date())
        .map((p) => [p.type, p.value]),
    );
    const dia = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[partes.weekday];
    return { fecha: `${partes.year}-${partes.month}-${partes.day}`, dia, min: Number(partes.hour) * 60 + Number(partes.minute) };
  }
  const sumarDias = (fecha, n) => {
    const d = new Date(fecha + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const fechaBonita = (fecha) =>
    new Date(fecha + 'T12:00:00Z').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const cerradoEl = (fecha) => (horario.cierres || []).find((c) => c.desde <= fecha && fecha <= c.hasta);

  if (horario) {
    const ahora = ahoraMadrid();
    const abre = aMin(horario.abre);
    const cierra = aMin(horario.cierra) || 24 * 60;
    const abiertoDia = (fecha, dia) => horario.dias.includes(dia) && !cerradoEl(fecha);

    // Siguiente apertura a partir de ahora (hasta dos semanas, por si hay vacaciones).
    let siguiente = null;
    for (let k = 0; k < 60; k++) {
      const fecha = sumarDias(ahora.fecha, k);
      const dia = ((ahora.dia - 1 + k) % 7) + 1;
      if (!abiertoDia(fecha, dia)) continue;
      if (k === 0 && ahora.min >= abre) continue;
      siguiente = { k, fecha, dia };
      break;
    }
    const abiertoAhora = abiertoDia(ahora.fecha, ahora.dia) && ahora.min >= abre && ahora.min < cierra;
    let texto;
    let estado = '';
    if (abiertoAhora) {
      texto = `Abierto ahora · cocina hasta las ${horario.cierra}`;
      estado = 'abierto';
    } else if (siguiente && siguiente.k === 0) {
      texto = `Hoy abrimos a las ${horario.abre}`;
      estado = 'pronto';
    } else if (siguiente) {
      const cuando =
        siguiente.k === 1 ? 'mañana' : siguiente.k < 7 ? `el ${DIAS[siguiente.dia]}` : `el ${DIAS[siguiente.dia]} ${fechaBonita(siguiente.fecha)}`;
      texto = `${cerradoEl(ahora.fecha) ? 'Hoy cerramos' : 'Ahora cerrado'} · abrimos ${cuando} a las ${horario.abre}`;
    }
    for (const el of $$('[data-estado]')) {
      if (texto) $('[data-estado-texto]', el).textContent = texto;
      if (estado) el.setAttribute(`data-${estado}`, '');
    }
    for (const li of $$(`.ticket__filas li[data-dia="${ahora.dia}"]`)) li.classList.add('hoy');

    // Aviso de cierre (vacaciones, festivos) si cae en las próximas tres semanas.
    const limite = sumarDias(ahora.fecha, 21);
    const cierre = (horario.cierres || []).find((c) => c.hasta >= ahora.fecha && c.desde <= limite);
    const aviso = $('[data-aviso-cierre]');
    if (cierre && aviso) {
      let t;
      if (cierre.desde <= ahora.fecha) t = `Estamos cerrados hasta el ${fechaBonita(cierre.hasta)} incluido. ¡Te esperamos a la vuelta!`;
      else if (cierre.desde === cierre.hasta) t = `Aviso: el ${DIAS[((ahora.dia - 1 + diasEntre(ahora.fecha, cierre.desde)) % 7) + 1]} ${fechaBonita(cierre.desde)} cerramos.`;
      else t = `Aviso: cerramos del ${fechaBonita(cierre.desde)} al ${fechaBonita(cierre.hasta)}, ambos incluidos.`;
      aviso.textContent = t;
      aviso.hidden = false;
    }
  }
  function diasEntre(a, b) {
    return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
  }

  // ---------------------------------------------------------------- aparición al bajar

  const aparecen = $$('.aparece');
  if ('IntersectionObserver' in window && !sinMovimiento) {
    const io = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (e.isIntersecting) {
            e.target.classList.add('visto');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );
    aparecen.forEach((el) => io.observe(el));
  } else {
    aparecen.forEach((el) => el.classList.add('visto'));
  }

  // ---------------------------------------------------------------- mapa (solo si se pide)

  for (const caja of $$('[data-mapa]')) {
    const b = $('[data-cargar-mapa]', caja);
    if (!b) continue;
    b.addEventListener('click', () => {
      const iframe = document.createElement('iframe');
      iframe.src = caja.dataset.src;
      iframe.title = 'Mapa con la ubicación de Black and White';
      iframe.loading = 'lazy';
      iframe.referrerPolicy = 'no-referrer';
      caja.prepend(iframe);
      caja.classList.add('mapa--cargado');
    });
  }

  // ---------------------------------------------------------------- carta: secciones, filtros y búsqueda

  const nav = $('[data-carta-nav]');
  if (nav) {
    const enlaces = $$('a', nav);
    const secciones = $$('[data-seccion]');
    const marcar = (id) => {
      for (const a of enlaces) {
        const activa = a.dataset.navSeccion === id;
        a.classList.toggle('activa', activa);
        if (activa) {
          a.setAttribute('aria-current', 'true');
          const izq = a.offsetLeft - nav.clientWidth / 2 + a.clientWidth / 2;
          nav.scrollTo({ left: izq, behavior: sinMovimiento ? 'auto' : 'smooth' });
        } else a.removeAttribute('aria-current');
      }
    };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entradas) => {
          const visibles = entradas.filter((e) => e.isIntersecting);
          if (visibles.length) marcar(visibles[0].target.id);
        },
        { rootMargin: '-35% 0px -60% 0px' },
      );
      secciones.forEach((s) => io.observe(s));
    }
    // Arriba del todo, la primera sección es la activa.
    const alPrincipio = () => {
      if (secciones[0] && scrollY < secciones[0].offsetTop - innerHeight * 0.4) marcar(secciones[0].id);
    };
    alPrincipio();
    addEventListener('scroll', alPrincipio, { passive: true });

    const normal = (s) =>
      s
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .trim();
    const platos = $$('.plato').map((el) => ({ el, texto: normal(el.dataset.busca || '') }));
    const bebidas = $$('#bebidas .lista-precios li').map((el) => ({ el, texto: normal(el.textContent) }));
    const entrada = $('[data-buscar]');
    const borrar = $('[data-borrar-busqueda]');
    const sinResultados = $('[data-sin-resultados]');
    const filtros = $$('[data-filtro]');
    let filtro = '';

    function aplicar() {
      const q = normal(entrada ? entrada.value : '');
      const palabras = q.split(/\s+/).filter(Boolean);
      const casa = (texto) => palabras.every((p) => texto.includes(p));
      let total = 0;
      for (const { el, texto } of platos) {
        const enBurgers = !!el.closest('#burgers');
        let ok = casa(texto);
        if (ok && enBurgers && filtro) ok = filtro === 'pica' ? el.hasAttribute('data-pica') : el.dataset.tipo === filtro;
        el.classList.toggle('oculto-filtro', !ok);
        if (ok) total++;
      }
      for (const { el, texto } of bebidas) {
        const ok = casa(texto);
        el.classList.toggle('oculto-filtro', !ok);
        if (ok && palabras.length) total++;
      }
      for (const g of $$('#bebidas .bebidas__grupo')) {
        g.classList.toggle('oculto-filtro', !$$('li:not(.oculto-filtro)', g).length);
      }
      for (const sec of secciones) {
        let visible;
        if (sec.id === 'bebidas') visible = !palabras.length || $$('li:not(.oculto-filtro)', sec).length > 0;
        else if (sec.hasAttribute('data-fija')) visible = !palabras.length;
        else visible = $$('.plato:not(.oculto-filtro)', sec).length > 0 || (sec.id === 'burgers' && !palabras.length);
        sec.classList.toggle('oculto-filtro', !visible);
        const vacio = $('[data-vacio]', sec);
        if (vacio) vacio.hidden = !(sec.id === 'burgers' && !$$('.plato:not(.oculto-filtro)', sec).length);
        const enlace = enlaces.find((a) => a.dataset.navSeccion === sec.id);
        if (enlace) enlace.classList.toggle('oculto-filtro', !visible);
      }
      if (borrar) borrar.hidden = !q;
      if (sinResultados) {
        if (palabras.length && total === 0) {
          sinResultados.innerHTML = '';
          sinResultados.append(`No hay nada en la carta con «${entrada.value.trim()}».`);
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = 'Ver toda la carta';
          b.addEventListener('click', limpiar);
          sinResultados.append(b);
          sinResultados.hidden = false;
        } else sinResultados.hidden = true;
      }
    }
    function limpiar() {
      if (entrada) entrada.value = '';
      aplicar();
      if (entrada) entrada.focus();
    }
    if (entrada) {
      entrada.addEventListener('input', aplicar);
      entrada.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') limpiar();
        if (e.key === 'Enter') {
          const primero = $('.plato:not(.oculto-filtro)');
          if (primero) primero.scrollIntoView({ behavior: sinMovimiento ? 'auto' : 'smooth', block: 'start' });
        }
      });
    }
    if (borrar) borrar.addEventListener('click', limpiar);
    for (const b of filtros) {
      b.addEventListener('click', () => {
        filtro = b.dataset.filtro;
        filtros.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        aplicar();
      });
    }

    // Al llegar desde la portada a un plato concreto, se resalta un momento.
    const resaltar = () => {
      const id = decodeURIComponent(location.hash.slice(1));
      const el = id && document.getElementById(id);
      if (el && el.classList.contains('plato')) {
        el.classList.remove('destacado');
        void el.offsetWidth;
        el.classList.add('destacado');
      }
    };
    resaltar();
    addEventListener('hashchange', resaltar);
  }
})();
