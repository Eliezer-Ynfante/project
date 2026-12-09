import http from 'k6/http'
import { check, sleep } from 'k6'

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:3000'
const CATALOG_SLUG = __ENV.CATALOG_SLUG || 'bodega-don-pepe-demo'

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

export default function () {
  const healthRes = http.get(`${BASE_URL}/api/health`)
  check(healthRes, {
    'health status 200 o 503 controlado': (r) => r.status === 200 || r.status === 503,
  })

  const catalogRes = http.get(`${BASE_URL}/catalog/${CATALOG_SLUG}`)
  check(catalogRes, {
    'catálogo responde 200 o 404': (r) => r.status === 200 || r.status === 404,
  })

  sleep(1)
}
