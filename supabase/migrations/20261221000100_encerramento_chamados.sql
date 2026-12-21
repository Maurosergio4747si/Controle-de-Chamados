-- Versão 0.05: registra a data de encerramento dos chamados no próprio banco.
begin;

-- Registros antigos encerrados continuam com data nula quando a data real é desconhecida.
alter table public.chamados
    add column if not exists encerrado_em timestamptz;

-- O trigger mantém a data de encerramento consistente em todas as operações.
create or replace function public.atualizar_data_encerramento()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if new.status not in ('finalizado', 'cancelado') then
        -- Ao abrir ou reabrir um chamado, remove qualquer data de encerramento.
        new.encerrado_em := null;
    elsif tg_op = 'INSERT' then
        -- Importações de chamados já encerrados têm data histórica desconhecida.
        new.encerrado_em := null;
    elsif old.status not in ('finalizado', 'cancelado') then
        -- A transição de ativo para encerrado utiliza o relógio do banco.
        new.encerrado_em := now();
    else
        -- Alterações dentro do grupo encerrado preservam a data original.
        new.encerrado_em := old.encerrado_em;
    end if;

    return new;
end;
$$;

-- Executa a função antes de gravar cada registro, inclusive em importações.
drop trigger if exists chamados_data_encerramento on public.chamados;
create trigger chamados_data_encerramento
    before insert or update on public.chamados
    for each row execute function public.atualizar_data_encerramento();

commit;
