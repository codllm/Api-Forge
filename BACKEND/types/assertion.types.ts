export type AssertionOperator =
  | "equals"
  | "not_equals"
  | "less_than"
  | "greater_than"
  | "contains"
  | "exists"
  | "not_exists";

export type AssertionType =
  | "status_code"
  | "response_time"
  | "response_header"
  | "response_body";

export interface TestCase {
  assertion_type: AssertionType;
  operator: AssertionOperator;
  expected_value?: unknown;
  field_path?: string;
}
