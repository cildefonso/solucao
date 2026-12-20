# Normas e mapeamentos

Edições conferidas em fonte pública em dezembro de 2026: ASVS, Top 10, LLM, agentes, SP 800-63B, SLSA e Resolução ANPD 15/2024. As demais (API Security, SSDF, RFC 9700, CVSS) vieram do checklist de origem: confirme se há edição mais nova antes de citar. Vale o mesmo para todas em auditorias muito posteriores.

| Referência | Edição | Uso |
|---|---|---|
| OWASP ASVS | 5.0.0 | Catálogo detalhado; registre nível e ID no formato `v5.0.0-x.y.z` |
| OWASP Top 10 | 2025 | Códigos `A01` a `A10` da skill |
| OWASP API Security Top 10 | 2023 | Códigos `API1` a `API10` |
| OWASP Top 10 for LLM Applications | 2026 | Códigos `LLM01` a `LLM10` |
| OWASP Top 10 for Agentic Applications | 2026 | Códigos `ASI01` a `ASI10` |
| NIST SP 800-63B | Revisão 4 | Autenticação e senhas |
| NIST SP 800-218 (SSDF) | 1.1 | Processo de desenvolvimento |
| RFC 9700 | 2025 | Boas práticas de segurança em OAuth 2.0 |
| SLSA | 1.2 | Trilhas Build e Source |
| CVSS | 4.0 | Severidade técnica |
| LGPD e Resolução CD/ANPD 15/2024 | vigente | Dados pessoais e incidentes |

Top 10 e CWE classificam; não são critério de aceite. Uma lista Top 10 sem achados não prova segurança.

## OWASP Top 10: de 2021 para 2025

| 2025 | Nome | Origem em 2021 |
|---|---|---|
| A01 | Broken Access Control | A01, mais SSRF (A10) |
| A02 | Security Misconfiguration | A05 |
| A03 | Software Supply Chain Failures | amplia A06 |
| A04 | Cryptographic Failures | A02 |
| A05 | Injection | A03 |
| A06 | Insecure Design | A04 |
| A07 | Authentication Failures | A07 |
| A08 | Software or Data Integrity Failures | A08 |
| A09 | Security Logging and Alerting Failures | A09 |
| A10 | Mishandling of Exceptional Conditions | nova |

Se o cliente exigir 2021, converta no relatório e declare a edição. Nunca misture códigos sem o ano.

## LLM 2026 e agentes 2026

LLM01 Prompt Injection · LLM02 Sensitive Information Disclosure · LLM03 Excessive Agency · LLM04 Supply Chain · LLM05 Data and Model Poisoning · LLM06 Unbounded Consumption · LLM07 Misinformation · LLM08 Hidden Context Exposure · LLM09 Vector and Embedding Weaknesses · LLM10 Improper Output Handling

ASI01 Agent Goal Hijack · ASI02 Tool Misuse and Exploitation · ASI03 Identity and Privilege Abuse · ASI04 Agentic Supply Chain Vulnerabilities · ASI05 Unexpected Code Execution · ASI06 Memory & Context Poisoning · ASI07 Insecure Inter-Agent Communication · ASI08 Cascading Failures · ASI09 Human-Agent Trust Exploitation · ASI10 Rogue Agents

## Domínios da skill × capítulos do ASVS 5.0

| Domínio | ASVS |
|---|---|
| INJ, WEB | V1 Encoding and Sanitization, V2 Validation and Business Logic, V3 Web Frontend Security |
| API | V4 API and Web Service |
| ARQ | V5 File Handling |
| AUTN | V6 Authentication |
| SESS | V7 Session Management |
| AUTZ, OBJ | V8 Authorization |
| TOK | V9 Self-contained Tokens, V10 OAuth and OIDC |
| CRI | V11 Cryptography, V12 Secure Communication |
| CFG, SEG | V13 Configuration |
| LGPD | V14 Data Protection |
| NEG | V2 Validation and Business Logic |
| SUP | V15 Secure Coding and Architecture |
| LOG, EXC | V16 Security Logging and Error Handling |
| CICD, CONT, K8S, IAC, IA | fora do núcleo do ASVS; use SLSA, CIS Benchmarks e OWASP GenAI |

WebRTC (V17) não tem domínio próprio: se houver, acrescente requisitos do ASVS à matriz com o ID original.
