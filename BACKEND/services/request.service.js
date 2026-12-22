export async function executeHttpRequest({
  url,
  method = "GET",
  headers = {},
  query_params = {},
  body,
  auth,
  timeout_ms = 10000,
}) {
  const startTime = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeout_ms);

  try {
    const requestUrl = new URL(url);

    for (const [key, value] of Object.entries(query_params)) {
      requestUrl.searchParams.set(key, value);
    }

    const requestHeaders = { ...headers };

    if (auth?.type === "bearer") {
      requestHeaders.Authorization = `Bearer ${auth.token}`;
    }

    if (auth?.type === "basic") {
      const encoded = Buffer.from(`${auth.username}:${auth.password}`).toString("base64");
      requestHeaders.Authorization = `Basic ${encoded}`;
    }

    let requestBody;
    if (body && !["GET", "HEAD"].includes(method.toUpperCase())) {
      requestBody = typeof body === "string" ? body : JSON.stringify(body);
      requestHeaders["Content-Type"] ||= "application/json";
    }

    const response = await fetch(requestUrl, {
      method: method.toUpperCase(),
      headers: requestHeaders,
      body: requestBody,
      signal: controller.signal,
    });

    return {
      success: response.ok,
      statusCode: response.status,
      responseBody: await response.text(),
      responseHeaders: Object.fromEntries(response.headers.entries()),
      responseTime: Date.now() - startTime,
    };
  } catch (error) {
    return {
      success: false,
      errorMessage: error.name === "AbortError" ? "Request timed out" : error.message,
      responseTime: Date.now() - startTime,
    };
  } finally {
    clearTimeout(timeout);
  }
}
