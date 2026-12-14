import { check, sleep, fail } from 'k6';
import { SharedArray } from 'k6/data';
import { Rate, Trend } from 'k6/metrics';
import { cadastrarUsuario, realizarLogin } from '../helpers/requests/auth.js';
import { buscarProdutos, listarPedidos, listarProdutos } from '../helpers/requests/loja.js';

const buscas = new SharedArray('buscas', function () {
  return JSON.parse(open('../fixtures/massaDeDados.json'));
});

const duracaoProdutos = new Trend('duracao_produtos', true);
const duracaoPedidos = new Trend('duracao_pedidos', true);
const duracaoBusca = new Trend('duracao_busca', true);
const errosProdutos = new Rate('erros_produtos');
const errosPedidos = new Rate('erros_pedidos');
const errosBusca = new Rate('erros_busca');

export const options = {
  scenarios: {
    navegacao: {
      executor: 'ramping-vus',
      exec: 'navegar',
      startVUs: 0,
      stages: [
        { duration: '10s', target: 8 },
        { duration: '30s', target: 8 },
        { duration: '10s', target: 0 },
      ],
    },
    pesquisa: {
      executor: 'constant-arrival-rate',
      exec: 'pesquisar',
      rate: 65,
      timeUnit: '1s',
      duration: '50s',
      preAllocatedVUs: 150,
      maxVUs: 180,
    },
  },
  thresholds: {
    duracao_produtos: ['avg<=400'],
    duracao_pedidos: ['avg<=400'],
    duracao_busca: ['avg<=400'],
    erros_produtos: ['rate<=0.01'],
    erros_pedidos: ['rate<=0.01'],
    erros_busca: ['rate<=0.01'],
    dropped_iterations: ['count==0'],
  },
};

export function setup() {
  // Um cadastro por execução, compartilhado nas consultas de pedidos.
  const email = 'aluno.' + Date.now() + '.' + Math.floor(Math.random() * 1000000) + '@example.com';
  const senha = __ENV.SENHA || 'teste123456';
  const cadastro = cadastrarUsuario('Aluno K6', email, senha);
  if (!check(cadastro, { 'cadastro retornou 201': r => r.status === 201 })) {
    fail('Falha no cadastro: ' + cadastro.status);
  }

  const login = realizarLogin(email, senha);
  if (!check(login, { 'login retornou 200 e token': r => r.status === 200 && !!r.json('token') })) {
    fail('Falha no login: ' + login.status);
  }
  return login.json('token');
}

function validar(res, rota, duracao, erros) {
  check(res, { [rota + ' retornou 200']: r => r.status === 200 });
  duracao.add(res.timings.duration);
  // O SLO de erros considera apenas respostas do servidor com status 5xx.
  erros.add(res.status >= 500 && res.status < 600);
  if (res.status !== 200 && res.status < 500) {
    console.warn(rota + ' retornou ' + res.status);
  }
}

export function navegar(token) {
  validar(listarProdutos(), 'GET /products', duracaoProdutos, errosProdutos);
  sleep(0.5);
  validar(listarPedidos(token), 'GET /orders', duracaoPedidos, errosPedidos);
  sleep(0.5);
}

export function pesquisar() {
  const item = buscas[Math.floor(Math.random() * buscas.length)];
  validar(buscarProdutos(item.termo), 'GET /search/products', duracaoBusca, errosBusca);
}

