# Sistema de Cord Orçamentos (Vercel + Neon)

## Endereços (cada página tem o seu)
| Endereço | Página |
|---|---|
| `/orcamento` | Criar orçamento |
| `/reimpressao` | Reimpressão de orçamentos |
| `/configuracoes-impressao` | Configurações de impressão |
| `/editar-impressao` | Editar impressão |
| `/historico` | Histórico |
| `/cadastrar` | Visão geral dos cadastros |
| `/cadastrar/produtos` | Produtos |
| `/cadastrar/clientes` | Clientes |
| `/cadastrar/negociacoes` | Negociações |

`/` abre o orçamento e `/reeimpressao` redireciona para `/reimpressao`. O `vercel.json` já cuida disso (todo endereço abre o painel; `/api` e os arquivos como `logo.png` têm prioridade).

## Páginas
- **Geral**: Orçamento (cliente com/sem e-mail e telefone, itens, negociação, desconto) e Reimpressão de Orçamentos
- **Impressão**: Configurações (modo, comando, largura, cópias) e Editar Impressão (blocos, logo, dados da empresa, pré-visualização)
- **Histórico**: filtros, totais, detalhes, reimprimir, excluir, exportar CSV
- **Cadastrar Pré-Orçamentos**: Produtos, Clientes e Negociações

## Como publicar
1. **Neon**: crie um projeto e copie a *connection string*. As tabelas são criadas sozinhas no primeiro acesso (o `schema.sql` é opcional).
2. **Vercel**: suba esta pasta (Add New > Project) e crie as variáveis:
   - `DATABASE_URL` = connection string do Neon
   - `SENHA` = (opcional) senha para proteger o painel
3. Faça o deploy. Depois de criar/mudar variável, faça um novo deploy.

## Impressão
- **Navegador**: abre a janela de impressão (papel 58 mm).
- **Comando (mini impressora)**: a Vercel não enxerga sua impressora, então o painel manda o orçamento para uma fila e o `agente-impressao.js` roda no PC dela:
  ```
  set URL=https://seu-site.vercel.app      (Windows; no Mac/Linux use export)
  set SENHA=sua-senha                      (só se definiu SENHA)
  node agente-impressao.js
  ```
  O comando é definido em Impressão > Configurações. Use `{arquivo}` (PNG) ou `{pbm}` (PBM, usado pelo Cat-Printer). Ex.: `python C:\Cat-Printer\printer.py {pbm}`
- **Baixar imagem**: salva o PNG do orçamento.

## Logo
Favicon: `favicon.ico`, `favicon.png` e `apple-touch-icon.png` (quadrado lima com o "C").
O logo do menu é o arquivo `logo.png` (troque o arquivo para mudar). O logo do recibo é `logo-recibo.png` e pode ser trocado em Impressão > Editar Impressão.
