import { evaluateAssertion, extractActualValue } from "./assertion.engine";
import type { TestCase } from "./assertion.types";

export function runAllTests(response: unknown, testCases: TestCase[]) {
  return testCases.map((test) => {
    const actual = extractActualValue(
      response,
      test.assertion_type,
      test.field_path
    );

    return {
      assertion_type: test.assertion_type,
      operator: test.operator,
      expected: test.expected_value,
      actual,
      passed: evaluateAssertion(actual, test.operator, test.expected_value),
    };
  });
}
