// Service Worker to proxy Azure Blob Storage videos with modern headers and explicit Content-Range
// This enables instant timeline seeking and scrubbing in all browsers without server-side CORS changes.

const totalSizeMap = new Map();

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  
  if (url.pathname.startsWith('/azure-video/')) {
    event.respondWith(handleAzureVideo(event.request, url));
  }
});

async function getTotalSize(targetUrl) {
  if (totalSizeMap.has(targetUrl)) {
    return totalSizeMap.get(targetUrl);
  }
  try {
    const headRes = await fetch(targetUrl, {
      method: 'HEAD',
      headers: { 'x-ms-version': '2020-10-02' },
      mode: 'cors'
    });
    const len = headRes.headers.get('content-length');
    if (len) {
      const size = parseInt(len, 10);
      totalSizeMap.set(targetUrl, size);
      return size;
    }
  } catch (e) {
    // ignore
  }
  return null;
}

async function handleAzureVideo(request, url) {
  try {
    const rawTarget = url.pathname.replace('/azure-video/', '');
    const targetUrl = decodeURIComponent(rawTarget);

    const reqHeaders = new Headers();
    const rangeHeader = request.headers.get('range');
    if (rangeHeader) {
      reqHeaders.set('range', rangeHeader);
    }
    // Modern Azure Storage API version that emits Accept-Ranges: bytes
    reqHeaders.set('x-ms-version', '2020-10-02');

    const res = await fetch(targetUrl, {
      method: 'GET',
      headers: reqHeaders,
      mode: 'cors'
    });

    const newHeaders = new Headers();
    res.headers.forEach((val, key) => {
      newHeaders.set(key, val);
    });

    // Ensure Accept-Ranges is always present
    newHeaders.set('Accept-Ranges', 'bytes');
    if (!newHeaders.has('Content-Type')) {
      newHeaders.set('Content-Type', 'video/mp4');
    }

    const cl = res.headers.get('content-length');
    const contentLen = cl ? parseInt(cl, 10) : 0;

    // Track total size from full GET (status 200)
    if (res.status === 200 && contentLen > 0) {
      totalSizeMap.set(targetUrl, contentLen);
    }

    // If Azure didn't expose Content-Range in CORS for 206 Partial Content, synthesize it
    if (res.status === 206 && !newHeaders.has('content-range') && rangeHeader) {
      const match = rangeHeader.match(/bytes=(\d+)-(\d+)?/);
      if (match) {
        const start = parseInt(match[1], 10);
        let total = totalSizeMap.get(targetUrl);
        if (!total && start === 0 && contentLen > 0) {
          total = contentLen;
          totalSizeMap.set(targetUrl, total);
        }
        if (!total) {
          total = await getTotalSize(targetUrl);
        }
        const totalStr = total ? total.toString() : '*';
        const end = match[2] ? parseInt(match[2], 10) : (contentLen > 0 ? (start + contentLen - 1) : (total ? total - 1 : ''));
        newHeaders.set('Content-Range', `bytes ${start}-${end}/${totalStr}`);
      }
    }

    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers: newHeaders
    });
  } catch (err) {
    console.error('[SW] Video fetch error:', err);
    return new Response('Video proxy failed', { status: 500 });
  }
}
