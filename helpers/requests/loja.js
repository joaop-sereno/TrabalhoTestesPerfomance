import http from 'k6/http';
import { baseUrl } from './auth.js';

export function listarProdutos() {
  return http.get(baseUrl + '/products');
}

export function buscarProdutos(termo) {
  return http.get(baseUrl + '/search/products?q=' + encodeURIComponent(termo));
}

export function listarPedidos(token) {
  return http.get(baseUrl + '/orders', {
    headers: { Authorization: 'Bearer ' + token },
  });
}
