// GitHub Pages cannot configure response headers. This worker only handles
// navigation to the editor itself. It never caches or proxies project files.
globalThis.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.mode !== 'navigate')
    return;
  const url = new URL(request.url);
  const scope = new URL(globalThis.registration.scope);
  if (url.origin !== scope.origin || (url.pathname !== scope.pathname && url.pathname !== `${scope.pathname}index.html`))
    return;

  event.respondWith(fetch(request).then((response) => {
    if (!response.ok || response.redirected)
      return response;
    const headers = new Headers(response.headers);
    headers.set('Cross-Origin-Opener-Policy', 'same-origin');
    headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
    return new Response(response.body, { headers, status: response.status, statusText: response.statusText });
  }));
});
