-- Execute no Supabase: SQL Editor > New query > Run

create table if not exists public.agendamentos (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null check (char_length(nome) between 3 and 100),
  telefone      text not null check (telefone ~ '^[0-9]{10,11}$'),
  email         text,
  servico       text not null,
  data          date not null,
  hora          text not null,
  observacoes   text,
  status        text not null default 'agendado' check (status in ('agendado', 'cancelado')),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Impede dois agendamentos ativos no mesmo dia e horário
create unique index if not exists agendamentos_horario_unico
  on public.agendamentos (data, hora) where status = 'agendado';

create index if not exists agendamentos_telefone_idx
  on public.agendamentos (telefone);

-- Segurança: a tabela fica fechada para o navegador.
-- Só o backend PHP acessa, usando a chave secreta (service role).
alter table public.agendamentos enable row level security;
