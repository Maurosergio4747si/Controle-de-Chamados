-- Versão 0.08: edição de cliente, problema e descrição dos chamados ativos.
begin;

-- O banco valida a edição, inclusive quando a função é chamada diretamente pela API.
create or replace function public.editar_detalhes_chamado(
    p_chamado_id text,
    p_cliente text,
    p_problema text,
    p_descricao text,
    p_cliente_anterior text,
    p_problema_anterior text,
    p_descricao_anterior text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    usuario uuid := auth.uid();
    cliente_limpo text := regexp_replace(p_cliente, '^[[:space:]]+|[[:space:]]+$', '', 'g');
    problema_limpo text := regexp_replace(p_problema, '^[[:space:]]+|[[:space:]]+$', '', 'g');
    descricao_limpa text := regexp_replace(p_descricao, '^[[:space:]]+|[[:space:]]+$', '', 'g');
begin
    if usuario is null then
        raise exception 'Entre na sua conta para editar um chamado.' using errcode = '42501';
    end if;

    -- Mantém os limites e os campos obrigatórios definidos na tabela de chamados.
    if coalesce(char_length(cliente_limpo), 0) not between 1 and 120 then
        raise exception 'Informe um cliente válido, com até 120 caracteres.' using errcode = '22023';
    end if;
    if coalesce(char_length(problema_limpo), 0) not between 1 and 150 then
        raise exception 'Informe um problema válido, com até 150 caracteres.' using errcode = '22023';
    end if;
    if coalesce(char_length(descricao_limpa), 0) not between 1 and 3000 then
        raise exception 'Informe uma descrição válida, com até 3000 caracteres.' using errcode = '22023';
    end if;

    -- A atualização exige um chamado ativo e uma conta autorizada (criador ou atendente).
    -- Os valores anteriores evitam sobrescrever detalhes alterados após a abertura do formulário.
    update public.chamados
    set cliente = cliente_limpo,
        problema = problema_limpo,
        descricao = descricao_limpa
    where id = p_chamado_id
      and status in ('aberto', 'em-andamento', 'aguardando-cliente')
      and (
          usuario_id = usuario
          or exists (
              select 1 from auth.users u
              where u.id = usuario and u.raw_app_meta_data ->> 'perfil' = 'atendente'
          )
      )
      and cliente is not distinct from p_cliente_anterior
      and problema is not distinct from p_problema_anterior
      and descricao is not distinct from p_descricao_anterior;

    if not found then
        raise exception 'O chamado foi encerrado, alterado por outra pessoa ou não está disponível para edição.';
    end if;
end;
$$;

-- A função é a única nova via de edição dos detalhes; as permissões de status e prioridade permanecem.
revoke all on function public.editar_detalhes_chamado(text, text, text, text, text, text, text) from public, anon;
grant execute on function public.editar_detalhes_chamado(text, text, text, text, text, text, text) to authenticated;

commit;
