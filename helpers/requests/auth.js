import http from 'k6/http';

export const baseUrl = __ENV.BASE_URL || 'http://localhost:3000';
const params = { headers: { 'Content-Type': 'application/json' } };

export function cadastrarUsuario(nome, email, senha) {
  return http.post(baseUrl + '/auth/register',
    JSON.stringify({ name: nome, email, password: senha }), params);
}

export function realizarLogin(email, senha) {
  return http.post(baseUrl + '/auth/login',
    JSON.stringify({ email, password: senha }), params);
}
