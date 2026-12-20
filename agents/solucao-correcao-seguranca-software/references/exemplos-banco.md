# Exemplos: PostgreSQL, Supabase e concorrência

## Isolamento por tenant (AUTZ-05, CFG-05)

```sql
CREATE ROLE app_dona NOLOGIN;
CREATE ROLE app_uso LOGIN NOSUPERUSER NOBYPASSRLS;
ALTER TABLE pedidos OWNER TO app_dona;
REVOKE ALL ON pedidos FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON pedidos TO app_uso;

ALTER TABLE pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedidos FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON pedidos TO app_uso
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::bigint)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::bigint);
CREATE INDEX IF NOT EXISTS pedidos_tenant_idx ON pedidos (tenant_id);
```

Na aplicação, em **toda** transação: `SELECT set_config('app.tenant_id', $1, true)`. O `true` limita à transação, o que é essencial com pool. Sem contexto, a comparação é nula e nada aparece. Em tabela grande, crie o índice com `CONCURRENTLY`, fora de transação.

Políticas permissivas se somam com `OR`: uma antiga `USING (true)` anula a nova. Remova-a.

## Supabase (AUTZ-05, OBJ-01)

```sql
ALTER TABLE public.reservas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.reservas FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.reservas TO authenticated;

CREATE POLICY reservas_ler ON public.reservas FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = cliente_id);
CREATE POLICY reservas_criar ON public.reservas FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = cliente_id);
CREATE POLICY reservas_alterar ON public.reservas FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = cliente_id) WITH CHECK ((SELECT auth.uid()) = cliente_id);
```

- RLS filtra linhas, não colunas. Para impedir troca de `status` ou `valor`, conceda `UPDATE (observacao)` por coluna ou use função.
- View: `WITH (security_invoker = true)`; sem isso ela roda como o dono e ignora a RLS.
- Papel vem de tabela própria ou de `app_metadata`. `user_metadata` é editável pelo usuário.
- **Chaves:** `anon` e `service_role` estão sendo substituídas por publicável (`sb_publishable_`) e secreta (`sb_secret_`), com descontinuação anunciada para o início de 2027. Ao corrigir chave exposta, migre já para o modelo novo e desative a antiga. A secreta também ignora RLS: só no servidor.
- Storage: políticas em `storage.objects` por bucket e dono. Edge Function: verifique o JWT e crie o cliente com o token do usuário, não com a chave secreta.
- Teste com dois usuários reais e sem login, pela API, não pelo editor SQL, que tem privilégio.

## Função com privilégio do dono

```sql
CREATE OR REPLACE FUNCTION public.aprovar_reserva(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.atendentes a WHERE a.usuario_id = (SELECT auth.uid())) THEN
    RAISE EXCEPTION 'não autorizado' USING ERRCODE = '42501';
  END IF;
  UPDATE public.reservas SET status = 'aprovada' WHERE id = p_id AND status = 'pendente';
  IF NOT FOUND THEN RAISE EXCEPTION 'transição inválida'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.aprovar_reserva(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.aprovar_reserva(uuid) TO authenticated;
```

Prefira `SECURITY INVOKER`. Função em esquema exposto pela API é um endpoint: por isso a autorização está dentro dela. Se usar `DEFINER`, fixe `search_path`, qualifique nomes e autorize dentro.

## Concorrência (NEG-02, NEG-03)

```sql
-- saldo ou estoque: condição e efeito no mesmo comando; zero linhas significa recusado
UPDATE contas SET saldo = saldo - $2 WHERE id = $1 AND $2 > 0 AND saldo >= $2 RETURNING saldo;

-- mesmo veículo não pode ter reservas sobrepostas
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE reservas ADD CONSTRAINT sem_sobreposicao
  EXCLUDE USING gist (veiculo_id WITH =, periodo WITH &&) WHERE (status <> 'cancelada');

-- idempotência
CREATE UNIQUE INDEX requisicao_unica ON requisicoes (usuario_id, chave);
```

Antes da restrição, localize conflitos existentes e decida o destino deles com o negócio. A exclusão vale inclusive entre transações simultâneas, o que uma consulta prévia não garante.

## Busca vetorial com permissão (IA-06)

Guarde `tenant_id` em cada trecho, aplique a mesma RLS e consulte com a conta do usuário. Índice aproximado filtra depois de buscar: com filtro seletivo pode faltar resultado, mas não pode sobrar resultado alheio. Ajuste com varredura iterativa ou partição por tenant, nunca retirando o filtro.
