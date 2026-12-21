-- Versão 0.07: atribuição de chamados aos atendentes cadastrados.
begin;

-- Chamados existentes e novos começam sem responsável. O ID identifica a conta, mesmo com nomes iguais.
alter table public.chamados
    add column if not exists responsavel_id uuid references auth.users(id) on delete set null;

create index if not exists chamados_responsavel_id_idx on public.chamados (responsavel_id);

-- Mantém a política de abertura original e exige que todo chamado novo comece na fila livre.
drop policy if exists chamados_criar on public.chamados;
create policy chamados_criar on public.chamados
    for insert to authenticated
    with check (
        responsavel_id is null
        and usuario_id = (select auth.uid())
        and (
            (select auth.jwt() -> 'app_metadata' ->> 'perfil') = 'atendente'
            or (
                status = 'aberto'
                and prioridade is not null
                and prioridade = prioridade_cliente
            )
        )
    );

-- A função retorna apenas identificadores, nomes de exibição e a permissão de gestão da conta atual.
create or replace function public.listar_atendentes()
returns table (id uuid, nome text, pode_gerenciar boolean)
language sql
stable
security definer
set search_path = ''
as $$
    select u.id,
           coalesce(
               nullif(trim(u.raw_app_meta_data ->> 'nome_atendente'), ''),
               nullif(trim(u.raw_user_meta_data ->> 'nome'), ''),
               nullif(split_part(u.email, '@', 1), ''),
               'Atendente ' || left(u.id::text, 8)
           ) as nome,
           u.id = auth.uid() and coalesce(u.raw_app_meta_data ->> 'gerencia_chamados' = 'true', false)
    from auth.users u
    where auth.uid() is not null
      and u.raw_app_meta_data ->> 'perfil' = 'atendente'
    order by nome, u.id;
$$;

-- A atribuição é feita por funções protegidas, mantendo as permissões de edição de status e prioridade existentes.
create or replace function public.assumir_chamado(p_chamado_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    usuario uuid := auth.uid();
begin
    if not exists (
        select 1 from auth.users u
        where u.id = usuario and u.raw_app_meta_data ->> 'perfil' = 'atendente'
    ) then
        raise exception 'Somente atendentes podem assumir chamados.' using errcode = '42501';
    end if;

    -- A condição faz parte da atualização: duas pessoas não conseguem assumir a mesma fila livre.
    update public.chamados
    set responsavel_id = usuario
    where id = p_chamado_id
      and (responsavel_id is null or responsavel_id = usuario);

    if not found then
        raise exception 'O chamado já possui responsável ou não foi encontrado.';
    end if;
end;
$$;

-- Somente gerentes podem atribuir o chamado a outra conta ou devolvê-lo à fila livre.
create or replace function public.atribuir_responsavel(p_chamado_id text, p_responsavel_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if not exists (
        select 1 from auth.users u
        where u.id = auth.uid()
          and u.raw_app_meta_data ->> 'perfil' = 'atendente'
          and u.raw_app_meta_data ->> 'gerencia_chamados' = 'true'
    ) then
        raise exception 'Somente gerentes podem trocar o responsável.' using errcode = '42501';
    end if;

    -- O valor nulo libera o chamado; outro ID precisa pertencer a um atendente cadastrado.
    if p_responsavel_id is not null and not exists (
        select 1 from auth.users u
        where u.id = p_responsavel_id and u.raw_app_meta_data ->> 'perfil' = 'atendente'
    ) then
        raise exception 'O responsável deve ser um atendente cadastrado.' using errcode = '22023';
    end if;

    update public.chamados set responsavel_id = p_responsavel_id where id = p_chamado_id;
    if not found then
        raise exception 'Chamado não encontrado.';
    end if;
end;
$$;

-- As funções verificam a conta no banco e podem ser chamadas apenas por usuários autenticados.
revoke all on function public.listar_atendentes() from public, anon;
revoke all on function public.assumir_chamado(text) from public, anon;
revoke all on function public.atribuir_responsavel(text, uuid) from public, anon;
grant execute on function public.listar_atendentes() to authenticated;
grant execute on function public.assumir_chamado(text) to authenticated;
grant execute on function public.atribuir_responsavel(text, uuid) to authenticated;

commit;
