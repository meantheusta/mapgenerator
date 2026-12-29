export async function api(path, method = 'GET', data = {}) {
  const init =
    method === 'GET'
      ? {}
      : {
          method,
          headers: { 'Content-Type': 'application/json', 'X-Atlas': '1' },
          body: JSON.stringify(data),
        }
  let res
  try {
    res = await fetch('/api/' + path, init)
  } catch {
    throw Error('Сервер недоступен. Проверьте соединение.')
  }
  const out = await res.json().catch(() => ({ error: 'Проверьте подключение к серверу' }))
  if (!res.ok || out.error)
    throw Object.assign(Error(out.error || 'Ошибка запроса'), { status: res.status })
  return out
}
export const escapeHtml = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
