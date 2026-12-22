export function evaluateAssertion(
  actual: unknown,
  operator: string,
  expected: unknown
): boolean {

  switch (operator) {

      case "equals":
          return actual === expected;

      case "not_equals":
          return actual !== expected;

      case "greater_than":
          return typeof actual === "number" &&
                 typeof expected === "number" &&
                 actual > expected;

      case "less_than":
          return typeof actual === "number" &&
                 typeof expected === "number" &&
                 actual < expected;

      case "contains":
          if (typeof actual === "string" && typeof expected === "string") {
              return actual.includes(expected);
          }
          if (Array.isArray(actual)) {
              return actual.includes(expected);
          }
          return false;

      case "exists":
          return actual !== undefined && actual !== null;

      case "not_exists":
          return actual === undefined || actual === null;

      default:
          throw new Error("Unsupported operator");
  }
}

export function extractActualValue(
  response: any,
  assertionType: string,
  fieldPath?: string
): unknown {

  switch (assertionType) {

      case "status_code":
          return response.statusCode ?? response.status;

      case "response_time":
          return response.responseTime ?? response.response_time_ms;

      case "response_header":
          return response.responseHeaders?.[fieldPath?.toLowerCase() ?? ""]
              ?? response.headers?.[fieldPath?.toLowerCase() ?? ""];

      case "response_body":
          let body = response.responseBody ?? response.data;

          if (typeof body === "string") {
              try {
                  body = JSON.parse(body);
              } catch {
                  // Keep plain-text response bodies as strings.
              }
          }

          if (!fieldPath) return body;

          return fieldPath.split(".").reduce(
              (obj, key) => obj?.[key],
              body
          );

      default:
          throw new Error("Unsupported assertion type");
  }
}


