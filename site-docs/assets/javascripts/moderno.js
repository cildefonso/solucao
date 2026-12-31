(function () {
  "use strict";
  var calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // Quanto da página já foi lido.
  var topo = document.querySelector(".md-header"), barra = document.createElement("div"), pedido = 0;
  barra.className = "rv-lido"; topo.appendChild(barra);
  function medir() {
    pedido = 0;
    var alt = document.documentElement.scrollHeight - innerHeight;
    barra.style.transform = "scaleX(" + (alt > 0 ? Math.min(1, scrollY / alt) : 0) + ")";
  }
  function agendar() { if (!pedido) pedido = requestAnimationFrame(medir); }
  addEventListener("scroll", agendar, { passive: true }); addEventListener("resize", agendar); medir();

  // A luz do cartão segue o ponteiro.
  $(".grid.cards > ul > li").forEach(function (c) {
    c.addEventListener("pointermove", function (e) {
      var r = c.getBoundingClientRect();
      c.style.setProperty("--x", e.clientX - r.left + "px"); c.style.setProperty("--y", e.clientY - r.top + "px");
    });
  });

  // O tema novo se abre a partir do botão clicado.
  if (!calmo && document.startViewTransition) $("[data-md-component=palette] label").forEach(function (l) {
    l.addEventListener("click", function (e) {
      var alvo = document.getElementById(l.htmlFor); if (!alvo) return;
      e.preventDefault();
      var r = l.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      var raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      document.startViewTransition(function () { alvo.click(); }).ready.then(function () {
        document.documentElement.animate({ clipPath: ["circle(0 at " + x + "px " + y + "px)", "circle(" + raio + "px at " + x + "px " + y + "px)"] },
          { duration: 650, easing: "cubic-bezier(.3,.7,.2,1)", pseudoElement: "::view-transition-new(root)" });
      }).catch(function () {});
    });
  });

  // Blocos abaixo da dobra aparecem quando chegam à tela.
  if (!calmo && "IntersectionObserver" in window) {
    var alvos = $(".md-content__inner > *:not(.grid), .grid.cards > ul > li").filter(function (el) { return el.getBoundingClientRect().top > innerHeight; });
    var ob = new IntersectionObserver(function (v) {
      var i = 0;
      v.forEach(function (x) {
        if (!x.isIntersecting) return;
        var el = x.target; ob.unobserve(el);
        el.style.setProperty("--rv-atraso", Math.min(i++, 5) * 0.06 + "s");
        el.classList.add("rv-entra"); el.classList.remove("rv-espera");
        setTimeout(function () { el.classList.remove("rv-entra"); }, 1300);
      });
    }, { rootMargin: "100000px 0px -6% 0px" });
    // O tema só estiliza tabelas sem classe: quem anima é uma caixa em volta delas.
    alvos = alvos.map(function (el) {
      if (el.tagName !== "TABLE") return el;
      var cx = document.createElement("div"); el.replaceWith(cx); cx.appendChild(el); return cx;
    });
    alvos.forEach(function (el) { el.style.animation = "none"; el.classList.add("rv-espera"); ob.observe(el); });
    addEventListener("beforeprint", function () { $(".rv-espera").forEach(function (e) { e.classList.remove("rv-espera"); }); });
  }

  var RUIDO = "#$%&*+=/<>01{}[]~^";
  var sorte = function () { return RUIDO.charAt(Math.random() * RUIDO.length | 0); };

  // O título das páginas internas é decodificado.
  var h1 = document.querySelector("article h1");
  if (h1 && !calmo && h1.firstChild && h1.firstChild.nodeType === 3) {
    var no = h1.firstChild, texto = no.data, pronto = document.createTextNode(""), resto = document.createElement("span"), t0 = 0;
    var ate = 420 + Math.min(texto.length, 40) * 9;
    h1.style.minHeight = h1.offsetHeight + "px"; h1.setAttribute("aria-label", texto);
    resto.className = "rv-embaralha"; h1.replaceChild(pronto, no); h1.insertBefore(resto, pronto.nextSibling);
    var passo = function (t) {
      t0 = t0 || t; var n = Math.floor(texto.length * Math.min(1, (t - t0) / ate));
      pronto.data = texto.slice(0, n);
      resto.textContent = texto.slice(n, n + 7).replace(/\S/g, sorte);
      if (n < texto.length) return requestAnimationFrame(passo);
      h1.replaceChild(no, pronto); resto.remove(); h1.removeAttribute("aria-label"); h1.style.minHeight = "";
    };
    requestAnimationFrame(passo);
  }

  // Cena de abertura: trechos antigos soltos atravessam a leitura e viram uma árvore de especificação.
  var tela = document.querySelector(".rv-cena");
  if (!tela) return;
  var g = tela.getContext("2d"), L = 0, A = 0, cor = {}, roda = 0, ativo = true, CICLO = 13000;
  var DE = ["GOTO 2100", "MOVE WS-TOT TO WK-A", "On Error Resume Next", "SELECT * FROM TB_X1", "if(flg==3){/*??*/}", "PERFORM 0400-CALC", "$rs->MoveNext();", "x9 = x2 * 1.0765", "' NAO MEXER AQUI", "EXEC sp_fecha_mes"];
  var PARA = ["_solucao_sdd/", "├─ arquitetura.md", "├─ dominio.md", "├─ pedidos/", "│  ├─ requisitos.md", "│  ├─ design.md", "│  └─ tasks.md", "└─ fechamento/", "   ├─ requisitos.md", "   └─ design.md"];
  var fala = { en: ["' DO NOT TOUCH", "EXEC sp_month_end", "orders/", "closing/"], es: ["' NO TOCAR ESTO", "EXEC sp_cierre_mes", "pedidos/", "cierre/"] }[document.documentElement.lang];
  if (fala) { DE[8] = fala[0]; DE[9] = fala[1]; PARA[3] = "├─ " + fala[2]; PARA[7] = "└─ " + fala[3]; }
  var N = DE.length, base = DE.map(function (_, i) { var f = function (k) { var s = Math.sin((i + 1) * k) * 43758.5453; return s - Math.floor(s); }; return { y: f(12.9), r: (f(78.2) - 0.5) * 0.9, a: f(37.7) * 6.28 }; });
  function cores() { var c = getComputedStyle(document.body); cor = { a: c.getPropertyValue("--rv-ambar").trim(), b: c.getPropertyValue("--rv-agua").trim(), s: c.getPropertyValue("--rv-suave").trim() }; }
  function tamanho() { var d = Math.min(devicePixelRatio || 1, 2); L = tela.clientWidth; A = tela.clientHeight; tela.width = L * d; tela.height = A * d; g.setTransform(d, 0, 0, d, 0, 0); }
  var suave = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  function desenhar(t) {
    var fs = Math.max(11, Math.min(15, L / 34)), linha = A / (N + 1.5), meio = L * 0.46, fim = meio + L * 0.06;
    g.clearRect(0, 0, L, A);
    g.font = fs + 'px "JetBrains Mono","JetBrains Traços",monospace'; g.textBaseline = "middle";
    var pulso = 0;
    for (var i = 0; i < N; i++) {
      // Fases: solto, atravessa a leitura, fica no lugar, some.
      var p = ((t / CICLO + 0.86 - i * 0.1) % 1 + 1) % 1, b = base[i];
      var ida = suave((p - 0.2) / 0.14), vira = Math.max(0, Math.min(1, (p - 0.31) / 0.08)), some = suave((p - 0.96) / 0.04);
      var larg = g.measureText(DE[i]).width, solto = Math.max(0, meio - larg - 14);
      var x0 = solto * (0.12 + 0.6 * ((b.y * 7) % 1)) + Math.sin(t / 2300 + b.a) * 9;
      var y0 = A * (0.08 + 0.84 * ((i * 7 + 3) % N) / (N - 1)) + Math.cos(t / 1900 + b.a) * 8, y1 = linha * (i + 1.25);
      if (vira < 1) {
        g.save(); g.globalAlpha = Math.min(1, p / 0.08) * (1 - vira) * 0.95; g.fillStyle = cor.a;
        g.beginPath(); g.rect(0, 0, meio, A); g.clip();
        g.translate(x0 + (meio - larg * 0.3 - x0) * ida, y0 + (y1 - y0) * ida); g.rotate(b.r * (1 - ida));
        g.fillText(DE[i], 0, 0); g.restore();
      }
      if (vira > 0) {
        var s = PARA[i], n = Math.floor(s.length * vira), txt = s.slice(0, n);
        g.globalAlpha = 1 - some; g.fillStyle = cor.b; g.fillText(txt, fim, y1);
        if (vira < 1) { g.fillStyle = cor.a; var r = ""; for (var k = n; k < Math.min(s.length, n + 4); k++) r += calmo ? "" : sorte(); g.fillText(r, fim + g.measureText(txt).width, y1); pulso = Math.max(pulso, Math.sin(vira * Math.PI)); }
        g.globalAlpha = 1;
      }
    }
    var gr = g.createLinearGradient(0, 0, 0, A); gr.addColorStop(0, "transparent"); gr.addColorStop(0.5, cor.b); gr.addColorStop(1, "transparent");
    g.strokeStyle = gr; g.globalAlpha = 0.45 + 0.55 * pulso; g.lineWidth = 1 + pulso * 1.5; g.beginPath(); g.moveTo(meio, 0); g.lineTo(meio, A); g.stroke(); g.globalAlpha = 1;
  }
  var inicio = performance.now();
  function laco() { roda = 0; desenhar(performance.now() - inicio); if (ativo && !document.hidden && !calmo) roda = requestAnimationFrame(laco); }
  function acordar() { if (!roda) roda = requestAnimationFrame(laco); }
  cores(); tamanho(); acordar();
  if (document.fonts && document.fonts.load) document.fonts.load('14px "JetBrains Mono"').then(acordar);
  new ResizeObserver(function () { tamanho(); acordar(); }).observe(tela);
  new MutationObserver(function () { cores(); acordar(); }).observe(document.body, { attributes: true, attributeFilter: ["data-md-color-scheme"] });
  if ("IntersectionObserver" in window) new IntersectionObserver(function (v) { ativo = v[0].isIntersecting; if (ativo) acordar(); }).observe(tela);
  document.addEventListener("visibilitychange", acordar);
})();
