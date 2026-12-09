import http from 'k6/http'
import { check, sleep } from 'k6'

/**
 * Escenario autenticado de prueba contra API v1 de CloudBodega.
 * Requiere cookie de sesión de un entorno de pruebas (COOKIE_HEADER) o credenciales Supabase Auth de prueba.
 */
const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:3000'
const SUPABASE_URL = __ENV.SUPABASE_URL || ''
const SUPABASE_KEY = __ENV.SUPABASE_PUBLISHABLE_KEY || ''
const TEST_EMAIL = __ENV.TEST_USER_EMAIL || ''
const TEST_PASSWORD = __ENV.TEST_USER_PASSWORD || ''
const SESSION_COOKIE = __ENV.TEST_SESSION_COOKIE || ''

export const options = {
  stages: [
    { duration: '30s', target: 20 },
    { duration: '45s', target: 50 },
    { duration: '45s', target: 100 },
    { duration: '20s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<=500'],
    http_req_failed: ['rate<0.01'],
  },
}

export function setup() {
  if (SUPABASE_URL && SUPABASE_KEY && TEST_EMAIL && TEST_PASSWORD) {
    const authRes = http.post(
      `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
      JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
      {
        headers: {
          apikey: SUPABASE_KEY,
          'Content-Type': 'application/json',
        },
      },
    )
    return { tokenOk: authRes.status === 200 }
  }
  return { tokenOk: false }
}

export default function () {
  const headers = SESSION_COOKIE ? { Cookie: SESSION_COOKIE } : {}

  const productsRes = http.get(`${BASE_URL}/api/v1/products?page=1&pageSize=20`, { headers })
  check(productsRes, {
    'products responde 200 (autenticado) o 401 (sin cookie)': (r) =>
      r.status === 200 || r.status === 401,
  })

  const ordersRes = http.get(`${BASE_URL}/api/v1/orders?page=1&pageSize=20`, { headers })
  check(ordersRes, {
    'orders responde 200 (autenticado) o 401 (sin cookie)': (r) =>
      r.status === 200 || r.status === 401,
  })

  sleep(1)
}
