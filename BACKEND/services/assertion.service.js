function getBody(response) {
  let body = response.responseBody;

  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      // Keep plain text responses as strings.
    }
  }

  return body;
}

export function getActualValue(response, type, fieldPath) {
  if (type === "status_code") return response.statusCode;
  if (type === "response_time") return response.responseTime;

  if (type === "response_header") {
    return response.responseHeaders?.[fieldPath?.toLowerCase()];
  }

  if (type === "response_body") {
    const body = getBody(response);
    if (!fieldPath) return body;
    return fieldPath.split(".").reduce((value, key) => value?.[key], body);
  }

  throw new Error(`Unsupported assertion type: ${type}`);
}

export function checkAssertion(actual, operator, expected) {
  switch (operator) {
    case "equals":
      return actual === expected;
    case "not_equals":
      return actual !== expected;
    case "less_than":
      return actual < expected;
    case "greater_than":
      return actual > expected;
    case "contains":
    case "contain":
      return typeof actual === "string" && actual.includes(String(expected));
    case "exists":
      return actual !== undefined && actual !== null;
    case "not_exists":
    case "exits":
      return actual === undefined || actual === null;
    default:
      throw new Error(`Unsupported assertion operator: ${operator}`);
  }
}
