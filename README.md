# Teste de performance da API de e-commerce com k6

Testei a listagem de produtos, a busca e a consulta de pedidos da [API de e-commerce](https://github.com/tiagotaq/ecommerce_performance_lab_api). Usei os dois limites do trabalho para avaliar cada rota separadamente. A duração média deveria ficar em até **400 ms** e a taxa de erros da aplicação em até **1%**.

## Como foi o teste

Os dois cenários rodaram ao mesmo tempo por 50 segundos.

- **Navegação** — Até 8 usuários virtuais alternavam entre listar produtos e consultar pedidos, com meio segundo de pausa depois de cada consulta.
- **Pesquisa** — O k6 tentava iniciar 65 buscas por segundo, sorteando entre `Notebook` e `Smartphone`.

Na primeira rodada, com 12 buscas por segundo, as três médias ficaram abaixo de 63 ms e não houve erros. Conferi no código da API que a busca fica mais lenta quando o total de requisições no último segundo passa de 60. Por isso, aumentei a pesquisa para 65 buscas por segundo e mantive a navegação igual.

## Resultados da execução de 13/12/2026

| Endpoint | Requisições | Duração média | Erros HTTP 5xx | Limite ultrapassado |
| --- | ---: | ---: | ---: | --- |
| `GET /products` | 176 | **808,02 ms** | 0% | Duração |
| `GET /search/products` | 3.251 | **≈ 1.970 ms** | 0% | Duração |
| `GET /orders` | 176 | 55,69 ms | **37,50%** | Taxa de erros |

A listagem de produtos levou cerca do dobro dos 400 ms previstos. A busca levou quase cinco vezes esse tempo. Já a consulta de pedidos teve a menor duração média, mas **66 das 176 consultas** retornaram erro do servidor.

Para calcular a taxa de erros, contei apenas respostas HTTP 5xx. Um 401 por token inválido, por exemplo, falharia no `check` e geraria um aviso, mas ficaria fora da contagem de erros da aplicação. Nesta execução, todas as 66 falhas nos checks foram respostas 5xx de pedidos. A duração média inclui todas as respostas de cada rota.

Foram 3.605 requisições, incluindo o cadastro e o login, e nenhuma iteração descartada. O k6 concluiu a execução e sinalizou os três limites ultrapassados na tabela. Os valores podem variar porque a API simula falhas conforme a carga.

[Relatório da execução (dashboard.html)](dashboard.html) — Para visualizar pelo GitHub, baixe o arquivo e abra no navegador.

## Como executar

Com a API rodando em `http://localhost:3000`, rode o comando abaixo na raiz do projeto.

```
k6 run tests/test.js
```

Cada execução cria uma conta na base local. Todos os usuários virtuais da navegação consultam os pedidos dessa mesma conta. Como o teste não cria pedidos, uma lista vazia com status 200 é uma resposta válida.

## Onde apliquei os 13 conceitos

O arquivo principal é [tests/test.js](tests/test.js).

1. **Ramp-up e ramp-down** — Em `navegacao.stages`, a carga sobe de 0 a 8 usuários em 10 segundos, permanece em 8 por 30 segundos e volta a 0 nos últimos 10 segundos.
2. **Think time** — Em `navegar()`, usei `sleep(0.5)` depois de listar os produtos e depois de consultar os pedidos.
3. **Checks** — Em `setup()`, verifico se o cadastro retorna 201 e se o login retorna 200 com token. Se alguma dessas validações falhar, `fail()` interrompe a preparação. Em `validar()`, verifico se cada consulta retorna 200.
4. **Thresholds** — Em `options.thresholds`, defini `avg<=400` para a duração média em milissegundos e `rate<=0.01` para a taxa de erros de cada rota. Também exigi zero iterações descartadas com `dropped_iterations`.
5. **Dados dinâmicos** — Em `setup()`, combino `Date.now()` e um número aleatório no e-mail para evitar repetir o cadastro em outra execução.
6. **Reaproveitamento de dados** — Uso o e-mail e a senha do cadastro para fazer login. O `setup()` retorna `login.json('token')`. A função `navegar(token)` repassa o token para `listarPedidos()`, que o envia no cabeçalho `Authorization` com o prefixo `Bearer`.
7. **Variáveis de ambiente** — `__ENV.BASE_URL` em [auth.js](helpers/requests/auth.js) define o endereço da API. `__ENV.SENHA` em `setup()` permite trocar a senha da conta de teste. Ambas têm valores padrão para execução local.
8. **SharedArray e teste orientado a dados** — Carrego [massaDeDados.json](fixtures/massaDeDados.json) com `JSON.parse(open(...))` dentro de um `SharedArray`. Os usuários virtuais compartilham essa lista. A cada busca, `pesquisar()` sorteia um termo para o parâmetro `q`.
9. **Setup** — O k6 executa `setup()` uma vez antes dos dois cenários. Cadastro e login entram no resumo HTTP geral e ficam fora das métricas específicas das três consultas.
10. **Métricas customizadas** — Em `validar()`, registro `res.timings.duration` em uma `Trend` e o resultado da verificação de status 5xx em uma `Rate`. Cada rota tem seu próprio par de métricas. Para pedidos, por exemplo, são `duracao_pedidos` e `erros_pedidos`.
11. **Modelo fechado** — O executor `ramping-vus` controla quantos usuários executam `navegar()`. Cada usuário espera as respostas e faz as pausas antes de repetir o fluxo. Se a API demorar, o grupo faz menos consultas por segundo.
12. **Modelo aberto** — O executor `constant-arrival-rate` tenta iniciar 65 iterações de `pesquisar()` por segundo. Cada iteração faz uma busca. Com respostas próximas de 2 segundos, são cerca de 130 buscas simultâneas. Por isso, reservei 150 usuários para esse cenário, com limite de 180.
13. **Modularização** — Separei cadastro e login em [auth.js](helpers/requests/auth.js), as consultas em [loja.js](helpers/requests/loja.js) e a massa de dados em [fixtures](fixtures/). O arquivo principal controla a carga e as validações.
