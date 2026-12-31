// Filtro do catálogo de agentes: ignora acentos e maiúsculas e aceita várias palavras.
(function () {
  "use strict";
  var caixa = document.querySelector(".rv-filtro"); if (!caixa) return;
  var campo = caixa.querySelector("input"), aviso = caixa.querySelector("[role=status]");
  var limpo = function (s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); };
  // Cada seção vai de um título até o próximo; h3 herda o texto do h2.
  var secoes = [], pai = null, atual = null;
  Array.prototype.forEach.call(caixa.parentElement.children, function (el) {
    if (el.tagName === "H2") { pai = atual = { nos: [el], linhas: [], filhos: [], nome: el.textContent }; secoes.push(atual); }
    else if (el.tagName === "H3" && pai) { atual = { nos: [el], linhas: [], filhos: [], nome: pai.nome + " " + el.textContent }; pai.filhos.push(atual); secoes.push(atual); }
    else if (atual) { atual.nos.push(el); }
  });
  secoes.forEach(function (s) {
    s.nos.forEach(function (n) {
      Array.prototype.forEach.call(n.querySelectorAll("tbody tr"), function (tr) { s.linhas.push({ tr: tr, texto: limpo(s.nome + " " + tr.textContent) }); });
    });
  });
  function filtrar() {
    var termos = limpo(campo.value).split(/\s+/).filter(Boolean), total = 0;
    secoes.forEach(function (s) {
      s.vistas = 0;
      s.linhas.forEach(function (l) {
        var ok = termos.every(function (t) { return l.texto.indexOf(t) > -1; });
        l.tr.hidden = !ok; if (ok) s.vistas++;
      });
      total += s.vistas;
    });
    secoes.forEach(function (s) {
      var some = !s.vistas && !s.filhos.some(function (f) { return f.vistas; });
      s.nos.forEach(function (n) { n.hidden = some; });
    });
    aviso.textContent = !termos.length ? "" : total ? total + " " + caixa.dataset.de + " " + caixa.dataset.total + " " + caixa.dataset.itens : caixa.dataset.nada;
  }
  campo.addEventListener("input", filtrar);
  if (campo.value) filtrar();
})();
