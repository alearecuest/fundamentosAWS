const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
};

/**
 * Handler del endpoint HTTP GET /health para StudyNotes (Clase 3).
 * Compatible con Lambda Function URL (Payload Format 2.0) e invocaciones directas.
 */
export async function handler(event) {
  const method = event?.requestContext?.http?.method;
  const rawPath = event?.rawPath;

  if (method && method !== 'GET') {
    return {
      statusCode: 405,
      headers: { ...JSON_HEADERS, allow: 'GET' },
      body: JSON.stringify({
        ok: false,
        error: 'Method Not Allowed',
      }),
    };
  }

  if (rawPath !== undefined && rawPath !== '/health' && rawPath !== '/health/') {
    return {
      statusCode: 404,
      headers: JSON_HEADERS,
      body: JSON.stringify({
        ok: false,
        error: 'Not Found',
      }),
    };
  }

  return {
    statusCode: 200,
    headers: JSON_HEADERS,
    body: JSON.stringify({
      ok: true,
      service: 'studynotes',
      class: 3,
      region: process.env.AWS_REGION || 'unknown',
      time: new Date().toISOString(),
    }),
  };
}
