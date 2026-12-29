#!/usr/bin/env python3
"""Gera relatorio-auditoria-AAAAMMDDHHMMSS.pdf, issues-github.md, achados.sarif e SHA256SUMS.

  relatorio.py --saida PASTA [--sem-pdf]

O PDF exige reportlab (instale em venv). Roda validar.py antes e para se houver erros.
"""
import argparse
import datetime
import hashlib
import json
import subprocess
import sys
from collections import Counter
from pathlib import Path
from urllib.parse import quote
from xml.sax.saxutils import escape

from comum import catalogo, gravar, indicadores, ler_json, ler_matriz, sair

SEV = ["Crítica", "Alta", "Média", "Baixa"]
CORES = {"Crítica": "#8B1A1A", "Alta": "#D1495B", "Média": "#E0A030", "Baixa": "#4F8FBF"}
NIVEL = {"Crítica": "error", "Alta": "error", "Média": "warning", "Baixa": "note"}
NOMES = {"AUTZ": "Autorização e isolamento", "OBJ": "Acesso por objeto", "AUTN": "Autenticação", "TOK": "Tokens e OAuth",
         "SESS": "Sessões", "INJ": "Injeções", "WEB": "Navegador", "API": "APIs", "ARQ": "Arquivos, SSRF e XML",
         "SEG": "Segredos", "CRI": "Criptografia", "LGPD": "Dados pessoais", "SUP": "Dependências", "CICD": "CI/CD",
         "CONT": "Contêineres", "K8S": "Kubernetes", "IAC": "Nuvem e IaC", "CFG": "Configuração", "LOG": "Logs e alertas",
         "EXC": "Condições excepcionais", "NEG": "Lógica de negócio", "IA": "IA e agentes"}


def ordem(x):
    return (SEV.index(x["severidade"]), x["prioridade"], x["id"])


def md(s):
    """Texto de dados em Markdown: sem HTML ativo nem menção acidental."""
    return str(s).replace("<", "&lt;").replace("@", "@\u200b")


def issues(pasta, ctx, ach):
    s = ["# Rascunhos de issues", "",
         "> Uso restrito. Não publicar sem autorização. Em repositório público, use canal privado de segurança.", ""]
    for x in ach:
        if x["status"] in ("Corrigido", "Risco aceito"):
            continue
        s += [f"## [Segurança] {md(x['resumoPublico'])}", "",
              f"**Labels sugeridas:** `security`, `severidade:{x['severidade'].lower()}`, `{x['prioridade'].lower()}`  ",
              f"**Referência interna:** {x['id']} ({x['situacao']})  ",
              f"**Classificação:** {', '.join(x['cwe'])}; {', '.join(x.get('owasp') or ['sem código OWASP'])}", "",
              "**Impacto**", "", md(x["impacto"]), "", "**Correção recomendada**", "", md(x["correcao"]["definitiva"]), "",
              "**Critérios de aceite**", ""]
        s += [f"- [ ] {md(c)}" for c in x["criteriosAceite"]]
        s += [f"- [ ] Teste de regressão: {md(x['testeRegressao'])}", "", "Evidência no relatório restrito.", "", "---", ""]
    if len(s) == 4:
        s.append("Nenhum achado acionável.")
    gravar(pasta / "issues-github.md", "\n".join(s) + "\n")


def sarif(pasta, ctx, ach, cat):
    regras = sorted({r for x in ach for r in x["requisitos"]})
    res = []
    for x in ach:
        if x["situacao"] == "Potencial" or x["status"] == "Corrigido":
            continue
        chave = hashlib.sha256((x["requisitos"][0] + x["evidencias"][0]["arquivo"] + x["evidencias"][0]["trecho"]).encode()).hexdigest()
        res.append({"ruleId": x["requisitos"][0], "level": NIVEL[x["severidade"]],
                    "message": {"text": f"{x['id']}: {x['resumoPublico']}"},
                    "locations": [{"physicalLocation": {"artifactLocation": {"uri": quote(e["arquivo"])},
                                                        "region": {"startLine": e["linha"]}}} for e in x["evidencias"]],
                    "partialFingerprints": {"causaRaiz/v1": chave},
                    "properties": {"situacao": x["situacao"], "confianca": x["confianca"], "cwe": x["cwe"]}})
    doc = {"$schema": "https://json.schemastore.org/sarif-2.1.0.json", "version": "2.1.0", "runs": [{
        "tool": {"driver": {"name": "auditoria-seguranca-software", "version": "1.0.0", "rules": [
            {"id": r, "shortDescription": {"text": cat[r]["texto"] if r in cat else r}} for r in regras]}},
        "versionControlProvenance": ([{"repositoryUri": "urn:auditoria:" + quote(ctx["projeto"]), "revisionId": ctx["commit"]}]
                                     if ctx.get("commit") else []),
        "results": res}]}
    gravar(pasta / "achados.sarif", json.dumps(doc, ensure_ascii=False, indent=2) + "\n")


def pdf(pasta, ctx, dados, linhas, inv, cat, ind):
    try:
        from reportlab.graphics.charts.piecharts import Pie
        from reportlab.graphics.shapes import Circle, Drawing, Rect, String
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import ParagraphStyle
        from reportlab.lib.units import cm
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        from reportlab.platypus import (BaseDocTemplate, Frame, KeepTogether, LongTable, PageBreak, PageTemplate, Paragraph,
                                        Spacer, Table, TableStyle)
        from reportlab.platypus.tableofcontents import TableOfContents
    except ImportError:
        sair("reportlab não instalado. Crie um venv e rode: pip install reportlab cvss. Ou use --sem-pdf")

    opcoes = [("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
              ("/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf"),
              ("C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/arialbd.ttf"), ("Vera.ttf", "VeraBd.ttf")]
    for n, b in opcoes:
        if n == "Vera.ttf" or (Path(n).exists() and Path(b).exists()):
            pdfmetrics.registerFont(TTFont("T", n))
            pdfmetrics.registerFont(TTFont("TB", b))
            break
    pdfmetrics.registerFontFamily("T", normal="T", bold="TB", italic="T", boldItalic="TB")
    azul, cinza, claro = colors.HexColor("#17324D"), colors.HexColor("#5B6770"), colors.HexColor("#F1F4F7")
    P = lambda nome, **k: ParagraphStyle(nome, **{"fontName": "T", "fontSize": 9.5, "leading": 13.5, **k})
    e = {"p": P("p", spaceAfter=6), "h1": P("h1", fontName="TB", fontSize=16, leading=20, textColor=azul, spaceAfter=10, keepWithNext=1),
         "h2": P("h2", fontName="TB", fontSize=11.5, leading=15, textColor=azul, spaceBefore=10, spaceAfter=5, keepWithNext=1),
         "c": P("c", fontSize=8, leading=10.5), "ch": P("ch", fontName="TB", fontSize=8, leading=10.5, textColor=colors.white),
         "r": P("r", fontName="TB", fontSize=8.5, leading=12, textColor=cinza, spaceBefore=5, spaceAfter=1),
         "cod": P("cod", fontSize=7.8, leading=10.8, backColor=claro, borderPadding=5, spaceBefore=5, spaceAfter=9, leftIndent=5, rightIndent=5),
         "cap": P("cap", fontName="TB", fontSize=25, leading=31, textColor=azul, spaceAfter=8)}
    T = lambda v: escape("" if v is None else str(v)).replace("\n", "<br/>")
    par = lambda v, s="p": Paragraph(T(v) or "-", e[s])

    def quebravel(v):
        """Permite quebra em caminhos longos."""
        return Paragraph(T(v).replace("/", "/\u200b").replace("_", "_\u200b"), e["c"])

    def tabela(cab, corpo, larg):
        t = LongTable([[par(c, "ch") for c in cab]] + [[v if hasattr(v, "wrap") else par(v, "c") for v in l] for l in corpo],
                      colWidths=[x * cm for x in larg], repeatRows=1, splitInRow=1)
        t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), azul), ("VALIGN", (0, 0), (-1, -1), "TOP"),
                               ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, claro]),
                               ("LINEBELOW", (0, 1), (-1, -1), .3, colors.HexColor("#CBD3DA")),
                               ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4)]))
        return t

    ach = sorted(dados["achados"], key=ordem)
    sev = Counter(x["severidade"] for x in ach)
    # domínio: um achado conta uma vez, pelo primeiro requisito
    dom = Counter(x["requisitos"][0].rsplit("-", 1)[0] for x in ach)

    def rosca():
        d = Drawing(8.3 * cm, 5 * cm)
        d.add(String(0, 4.65 * cm, "Achados por severidade", fontName="TB", fontSize=9, fillColor=azul))
        presentes = [s for s in SEV if sev[s]]
        if presentes:
            g = Pie()
            g.x, g.y, g.width, g.height = .2 * cm, .3 * cm, 3.8 * cm, 3.8 * cm
            g.data, g.labels = [sev[s] for s in presentes], None
            g.startAngle, g.direction = 90, "clockwise"
            for i, s in enumerate(presentes):
                g.slices[i].fillColor, g.slices[i].strokeColor, g.slices[i].strokeWidth = colors.HexColor(CORES[s]), colors.white, 1.5
            d.add(g)
        d.add(Circle(2.1 * cm, 2.2 * cm, 1.1 * cm, fillColor=colors.white, strokeColor=None if presentes else cinza))
        d.add(String(2.1 * cm, 2.02 * cm, str(len(ach)), fontName="TB", fontSize=16, textAnchor="middle", fillColor=azul))
        for i, s in enumerate(SEV):
            y = (3.4 - i * .75) * cm
            d.add(Rect(4.7 * cm, y, 9, 9, fillColor=colors.HexColor(CORES[s]), strokeColor=None))
            d.add(String(5.2 * cm, y + 1, f"{s}: {sev[s]}", fontName="T", fontSize=9))
        return d

    def barras():
        itens = dom.most_common(7)
        d = Drawing(8.3 * cm, 5 * cm)
        titulo = "Achados por domínio" + (" (sete maiores)" if len(dom) > 7 else "")
        d.add(String(0, 4.65 * cm, titulo, fontName="TB", fontSize=9, fillColor=azul))
        mx = max([v for _, v in itens], default=1)
        for i, (k, v) in enumerate(itens):
            y = (3.95 - i * .6) * cm
            d.add(String(0, y + 2, NOMES.get(k, k), fontName="T", fontSize=8))
            d.add(Rect(4.1 * cm, y, 3.5 * cm * v / mx, 9, fillColor=azul, strokeColor=None))
            d.add(String(4.2 * cm + 3.5 * cm * v / mx, y + 1.5, str(v), fontName="TB", fontSize=8))
        return d

    hist = []
    S = hist.append
    S(Spacer(1, 4.5 * cm))
    S(par("Relatório de auditoria de segurança de software", "cap"))
    S(Paragraph(T(ctx["projeto"]), P("sub", fontSize=15, leading=20, textColor=cinza, spaceAfter=24)))
    S(tabela(["Campo", "Valor"], [
        ["Alvo analisado", quebravel(ctx["identificador"])], ["Modo", {"padrao": "Padrão", "rapido": "Rápido", "completo": "Completo", "diff": "Diferença entre versões"}[ctx["modo"]]],
        ["Estado", {"EM_ABERTO": "Em aberto (parcial)", "CONCLUIDA": "Concluída", "ENCERRADA_COM_LIMITACOES": "Encerrada com limitações"}[ctx["estado"]]],
        ["Início", ctx["dataInicio"][:10]], ["Emissão", ctx.get("dataConclusao") or datetime.date.today().isoformat()],
        ["Solicitante", ctx["autorizacao"]["solicitante"]], ["Classificação", ctx["classificacao"]],
        ["Método", "Análise estática. Nenhum teste contra sistema em execução."]], [4, 13]))
    if ctx["estado"] == "EM_ABERTO":
        S(Spacer(1, 12))
        S(Paragraph("<b>Relatório parcial.</b> A auditoria não foi encerrada; veja cobertura e limitações.", e["p"]))
    S(PageBreak())

    toc = TableOfContents(levelStyles=[P("toc", fontSize=10, leading=17)])
    S(Paragraph("Sumário", e["h1"]))
    S(toc)
    S(PageBreak())

    def h1(t):
        S(Paragraph(t, e["h1"]))

    h1("1. Resumo executivo")
    for bloco in ctx["resumoExecutivo"].split("\n\n"):
        S(par(bloco))
    S(Spacer(1, 6))
    S(Table([[rosca(), barras()]], colWidths=[8.5 * cm, 8.5 * cm]))
    S(tabela(["Cobertura", "Conformidade dos verificados", "Não verificados", "Endpoints completos"],
             [[ind["cobertura"], ind["conformidade"], ind["nao_verificados"], ind["endpoints_abs"]]], [4.25] * 4))
    S(Spacer(1, 6))
    S(par("Leia conformidade sempre junto da cobertura. Ausência de achado em um requisito não verificado não significa segurança."))
    if ach:
        S(Paragraph("Achados por ordem de correção", e["h2"]))
        S(tabela(["ID", "Achado", "Severidade", "Situação", "Prioridade", "Status"],
                 [[x["id"], x["titulo"], x["severidade"], x["situacao"], x["prioridade"], x["status"]] for x in ach],
                 [1.7, 6.1, 2.3, 2.4, 2.3, 2.2]))
    S(PageBreak())

    h1("2. Escopo, stack e limitações")
    au = ctx["autorizacao"]
    S(tabela(["Campo", "Valor"], [["Autorização", au["registro"]], ["Incluído", "; ".join(au["escopoIncluido"]) or "Repositório completo no alvo indicado"],
                                  ["Excluído", "; ".join(au["escopoExcluido"]) or "Nada declarado"]], [4, 13]))
    for tit, itens in (("Stack", ctx["stack"]), ("Ferramentas", ctx["ferramentas"])):
        S(Paragraph(tit, e["h2"]))
        if not itens:
            S(par("Nada registrado."))
        for x in itens:
            S(par("• " + (x if isinstance(x, str) else " · ".join(str(v) for v in x.values() if v not in (None, "")))))
    S(Paragraph("Limitações", e["h2"]))
    for x in ctx["limitacoes"] or ["Nenhuma registrada."]:
        S(par("• " + x))
    if ctx.get("aceiteLimitacoes"):
        S(par("Aceite das limitações: " + "; ".join(f"{k}: {v}" for k, v in ctx["aceiteLimitacoes"].items())))
    S(PageBreak())

    h1("3. Achados")
    if not ach:
        S(par("Nenhuma violação foi registrada nos requisitos verificados."))
    for x in ach:
        cv = x.get("cvss")
        cab = Table([[Paragraph(f"<b>{T(x['id'])}</b> &nbsp; {T(x['titulo'])}", P("t", fontSize=10.5, leading=14, textColor=colors.white))]],
                    colWidths=[17 * cm])
        cab.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(CORES[x["severidade"]] if x["severidade"] != "Média" else "#9A6700")),
                                 ("LEFTPADDING", (0, 0), (-1, -1), 8), ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 7)]))
        ficha = tabela(["Severidade", "Situação e confiança", "Classificação", "Prioridade"],
                       [[x["severidade"], f"{x['situacao']} / {x['confianca']}", ", ".join(x["cwe"] + (x.get("owasp") or []) + x["requisitos"]), x["prioridade"]]],
                       [2.6, 4, 8, 2.4])
        S(KeepTogether([cab, ficha, par("Descrição", "r"), par(x["descricao"])]))
        S(par("CVSS: " + (f"{cv['pontuacao']} ({cv['vetor']})" if cv else "não pontuado. " + x["justificativaSemCVSS"])))
        S(par("Componentes: " + ", ".join(x["componentes"])))
        for ev in x["evidencias"]:
            S(KeepTogether([Paragraph(f"Evidência {T(ev['id'])}: {T(ev['arquivo'])}:{ev['linha']}", e["r"]),
                            Paragraph(T(ev["trecho"].strip("\n")).replace("  ", "&nbsp;&nbsp;"), e["cod"]), par(ev.get("descricao", ""))]))
        for rot, v in (("Controle esperado", x["controleEsperado"]), ("Pré-condições", x["preCondicoes"]),
                       ("Controles compensatórios avaliados", x["controlesCompensatorios"]), ("Impacto", x["impacto"]),
                       ("Por que esta confiança", x["justificativaConfianca"]), ("Justificativa da severidade", x.get("justificativaSeveridade")),
                       ("Justificativa da prioridade", x.get("justificativaPrioridade")), ("Correção imediata", x["correcao"]["imediata"]),
                       ("Correção definitiva", x["correcao"]["definitiva"]), ("Teste de regressão", x["testeRegressao"]),
                       ("Critérios de aceite", "\n".join("• " + c for c in x["criteriosAceite"])), ("Relacionados", ", ".join(x.get("relacionados") or [])),
                       ("Revisão independente", x.get("revisor") or ("Pendente" if x["severidade"] in SEV[:2] else ""))):
            if v:
                S(KeepTogether([par(rot, "r"), par(v)]))
        S(Spacer(1, 14))
    S(PageBreak())

    h1("4. Pontos fortes, reforços e descartes")
    S(Paragraph("Controles comprovados", e["h2"]))
    pf = [x for x in dados["pontosFortes"] if x.get("descricao")]
    S(tabela(["Requisito", "Controle", "Local", "Limitação"], [[x.get("requisito"), x["descricao"], quebravel(f"{x['arquivo']}:{x['linha']}"), x.get("limitacao") or "-"] for x in pf],
             [2, 7, 4.5, 3.5]) if pf else par("Nenhum registrado."))
    S(Paragraph("Recomendações de reforço, sem violação comprovada", e["h2"]))
    hd = [x for x in dados["hardening"] if x.get("titulo")]
    S(tabela(["Tema", "Recomendação", "Requisito"], [[x["titulo"], x["recomendacao"], x.get("requisito")] for x in hd], [4.5, 10, 2.5]) if hd else par("Nenhuma registrada."))
    S(Paragraph("Candidatos descartados", e["h2"]))
    ds = [x for x in dados["descartados"] if x.get("candidato")]
    S(tabela(["Candidato", "Motivo", "Controle que neutraliza"], [[x["candidato"], x["motivo"], x["controle"]] for x in ds], [5, 6, 6]) if ds else par("Nenhum registrado."))
    S(PageBreak())

    h1("5. Cobertura")
    corpo = []
    for d in NOMES:
        q = [x for x in linhas if x["requisito"].rsplit("-", 1)[0] == d]
        if q:
            c = Counter(x["situacao"] for x in q)
            corpo.append([NOMES[d], len(q), c["VERIFICADO"], sum(x["resultado"] == "NAO_ATENDE" for x in q), c["NAO_VERIFICADO"],
                          c["NAO_APLICAVEL"], c["PENDENTE"] + c["EM_ANDAMENTO"]])
    extra = [x for x in linhas if x["requisito"].rsplit("-", 1)[0] not in NOMES]
    if extra:
        c = Counter(x["situacao"] for x in extra)
        corpo.append(["Outros (ASVS)", len(extra), c["VERIFICADO"], sum(x["resultado"] == "NAO_ATENDE" for x in extra), c["NAO_VERIFICADO"], c["NAO_APLICAVEL"], c["PENDENTE"] + c["EM_ANDAMENTO"]])
    corpo.append(["Total"] + [sum(l[i] for l in corpo) for i in range(1, 7)])
    S(tabela(["Domínio", "Total", "Verificado", "Não atende", "Não verificado", "Não aplicável", "Em aberto"], corpo, [5, 1.6, 2.1, 2, 2.3, 2.1, 1.9]))
    nv = {}
    for x in linhas:
        if x["situacao"] == "NAO_VERIFICADO":
            nv.setdefault((x["justificativa"], x["proximo_passo"], x["requisito"].rsplit("-", 1)[0]), []).append(x["verificacao"].replace("SISTEMA:", ""))
    if nv:
        S(Paragraph("O que não foi verificado e por quê", e["h2"]))
        S(tabela(["Verificações", "Motivo", "Próximo passo"], [[", ".join(v[i:i + 30]), k[0], k[1]] for k, v in nv.items() for i in range(0, len(v), 30)], [5, 6.5, 5.5]))
    comps = [c for c in inv if c["id"] != "SISTEMA"]
    if comps:
        S(Paragraph("Inventário", e["h2"]))
        S(tabela(["ID", "Tipo", "Componente", "Local"], [[c["id"], c.get("tipo"), c.get("nome"), quebravel(f"{c.get('arquivo', '-')}:{c.get('linha', '')}")] for c in comps], [2, 2.5, 6.5, 6]))

    class Doc(BaseDocTemplate):
        def afterFlowable(self, f):
            if isinstance(f, Paragraph) and f.style.name == "h1" and f.getPlainText() != "Sumário":
                chave = f"s{self.seq.nextf('s')}"
                self.canv.bookmarkPage(chave)
                self.canv.addOutlineEntry(f.getPlainText(), chave, 0)
                self.notify("TOCEntry", (0, f.getPlainText(), self.page, chave))

    def moldura(c, d):
        c.saveState()
        c.setFont("T", 7.5)
        c.setFillColor(cinza)
        if d.page > 1:
            c.drawString(2 * cm, A4[1] - 1.25 * cm, ctx["projeto"][:60])
            c.drawRightString(A4[0] - 2 * cm, A4[1] - 1.25 * cm, "Auditoria de segurança")
        c.drawString(2 * cm, 1.15 * cm, ctx["classificacao"])
        c.drawRightString(A4[0] - 2 * cm, 1.15 * cm, f"Página {d.page}")
        c.restoreState()

    # hora local da geração: gerar de novo não sobrescreve o PDF anterior
    destino = pasta / f"relatorio-auditoria-{datetime.datetime.now():%Y%m%d%H%M%S}.pdf"
    doc = Doc(str(destino), pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm, topMargin=2 * cm, bottomMargin=2 * cm,
              title="Relatório de auditoria de segurança", author="", creator="", subject=ctx["classificacao"])
    doc.addPageTemplates(PageTemplate(id="p", frames=[Frame(2 * cm, 2 * cm, A4[0] - 4 * cm, A4[1] - 4 * cm, 0, 0, 0, 0)], onPage=moldura))
    doc.multiBuild(hist)
    try:
        destino.chmod(0o600)
    except OSError:
        pass
    return destino, doc.page


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--saida", required=True)
    p.add_argument("--sem-pdf", action="store_true")
    a = p.parse_args()
    pasta = Path(a.saida)
    validar = [sys.executable, str(Path(__file__).with_name("validar.py")), "--saida", str(pasta)]
    r = subprocess.run(validar, capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        print(r.stdout + r.stderr)
        sair("corrija os erros de validação antes de gerar o relatório", 1)
    ctx, dados = ler_json(pasta / "contexto.json"), ler_json(pasta / "achados.json")
    for k in ("achados", "hardening", "descartados", "pontosFortes"):
        dados.setdefault(k, [])
    linhas, inv, cat = ler_matriz(pasta), ler_json(pasta / "inventario-componentes.json"), catalogo()
    ach = sorted(dados["achados"], key=ordem)
    issues(pasta, ctx, ach)
    sarif(pasta, ctx, ach, cat)
    if not a.sem_pdf:
        destino, n = pdf(pasta, ctx, dados, linhas, inv, cat, indicadores(linhas, dados))
        print(f"{destino.name}: {n} páginas. Converta em imagem e inspecione antes de entregar.")
    r = subprocess.run(validar, capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        print(r.stdout)
        sair("os artefatos gerados não passaram na validação", 1)
    arqs = sorted(x for x in pasta.iterdir() if x.is_file() and x.name != "SHA256SUMS" and x.suffix != ".tmp")
    gravar(pasta / "SHA256SUMS", "".join(f"{hashlib.sha256(x.read_bytes()).hexdigest()}  {x.name}\n" for x in arqs))
    print("Gerados: issues-github.md, achados.sarif, SHA256SUMS (integridade, não autenticidade).")


if __name__ == "__main__":
    main()
