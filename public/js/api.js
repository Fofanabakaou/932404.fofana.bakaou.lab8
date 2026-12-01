// Работа с API: один fetch-обёртка для всех запросов.
// Если сервер вернул ошибку (400/404/409/500) — бросаем Error с понятным текстом.

async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });

  if (res.status === 204) return null; // успешно, без тела (DELETE)

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Ошибка сервера (${res.status})`);
  }
  return data;
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });

export const api = {
  // Оборудование
  getEquipment: (filters) => request('/api/equipment?' + new URLSearchParams(filters)),
  getTypes: () => request('/api/equipment/types'),
  getStats: () => request('/api/stats'),
  createEquipment: (data) => request('/api/equipment', json('POST', data)),
  updateEquipment: (id, data) => request(`/api/equipment/${id}`, json('PUT', data)),
  deleteEquipment: (id) => request(`/api/equipment/${id}`, { method: 'DELETE' }),

  // Выдачи
  getLoans: (active) => request('/api/loans' + (active ? '?active=true' : '')),
  issueLoan: (data) => request('/api/loans', json('POST', data)),
  returnLoan: (id) => request(`/api/loans/${id}/return`, { method: 'POST' })
};
