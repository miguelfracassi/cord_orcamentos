-- Opcional: a API já cria estas tabelas sozinha na primeira chamada.
CREATE TABLE IF NOT EXISTS config (id int PRIMARY KEY, data jsonb NOT NULL DEFAULT '{}');
CREATE TABLE IF NOT EXISTS produtos (id serial PRIMARY KEY, data jsonb NOT NULL, criado_em timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS clientes (id serial PRIMARY KEY, data jsonb NOT NULL, criado_em timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS negociacoes (id serial PRIMARY KEY, data jsonb NOT NULL, criado_em timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS orcamentos (id serial PRIMARY KEY, data jsonb NOT NULL, criado_em timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS fila (id serial PRIMARY KEY, data jsonb NOT NULL, status text DEFAULT 'pendente', criado_em timestamptz DEFAULT now());
