import { sql } from "../database/db.js";
import { executeHttpRequest } from "../services/request.service.js";
import { checkAssertion, getActualValue } from "../services/assertion.service.js";

async function getOwnedRequest(workspaceId, collectionId, requestId, userId) {
  const rows = await sql`
    SELECT ar.*
    FROM api_requests ar
    JOIN collections c ON c.id = ar.collection_id
    JOIN workspaces w ON w.id = c.workspace_id
    WHERE ar.id = ${requestId}
      AND ar.collection_id = ${collectionId}
      AND c.workspace_id = ${workspaceId}
      AND w.owner_id = ${userId}
    LIMIT 1
  `;

  return rows[0];
}

async function getTestCase(requestId, testCaseId) {
  const rows = await sql`
    SELECT * FROM test_cases
    WHERE id = ${testCaseId} AND request_id = ${requestId}
    LIMIT 1
  `;

  return rows[0];
}

function jsonValue(value) {
  return value === undefined ? null : JSON.stringify(value);
}

export async function createTestCase(req, res) {
  try {
    const { workspaceId, collectionId, requestId } = req.params;
    const { name, assertion_type, operator, expected_value, field_path } = req.body; //testCase details
    const request = await getOwnedRequest(workspaceId, collectionId, requestId, req.user?.id);

    if (!request) return res.status(404).json({ message: "Saved request not found" });
    if (!name || !assertion_type || !operator) {
      return res.status(400).json({ message: "name, assertion_type, and operator are required" });
    }

    const rows = await sql`
      INSERT INTO test_cases
        (request_id, name, assertion_type, operator, expected_value, field_path)
      VALUES
        (${requestId}, ${name}, ${assertion_type}, ${operator},
         ${jsonValue(expected_value)}::jsonb, ${field_path || null})
      RETURNING *
    `;

    return res.status(201).json({ message: "Test case created", testCase: rows[0] });
  } catch (error) {
    console.error("Create test case failed:", error);
    return res.status(500).json({ message: "Failed to create test case", error: error.message });
  }
}

export async function getTestCases(req, res) {
  try {
    const { workspaceId, collectionId, requestId } = req.params;
    const request = await getOwnedRequest(workspaceId, collectionId, requestId, req.user?.id);
    if (!request) return res.status(404).json({ message: "Saved request not found" });

    const testCases = await sql`
      SELECT * FROM test_cases
      WHERE request_id = ${requestId}
      ORDER BY created_at DESC
    `;

    return res.status(200).json({ testCases });
  } catch (error) {
    console.error("Get test cases failed:", error);
    return res.status(500).json({ message: "Failed to fetch test cases", error: error.message });
  }
}

export async function updateTestCase(req, res) {
  try {
    const { workspaceId, collectionId, requestId, testCaseId } = req.params;
    const request = await getOwnedRequest(workspaceId, collectionId, requestId, req.user?.id);
    if (!request) return res.status(404).json({ message: "Saved request not found" });

    const { name, assertion_type, operator, expected_value, field_path } = req.body;
    if (!name && !assertion_type && !operator && expected_value === undefined && field_path === undefined) {
      return res.status(400).json({ message: "Provide a field to update" });
    }

    if (name !== undefined && !name.trim()) {
      return res.status(400).json({ message: "Test case name cannot be empty" });
    }

    const rows = await sql`
      UPDATE test_cases
      SET name = COALESCE(${name ?? null}, name),
          assertion_type = COALESCE(${assertion_type ?? null}, assertion_type),
          operator = COALESCE(${operator ?? null}, operator),
          expected_value = COALESCE(${expected_value === undefined ? null : jsonValue(expected_value)}::jsonb, expected_value),
          field_path = COALESCE(${field_path ?? null}, field_path)
      WHERE id = ${testCaseId} AND request_id = ${requestId}
      RETURNING *
    `;

    if (!rows[0]) return res.status(404).json({ message: "Test case not found" });
    return res.status(200).json({ message: "Test case updated", testCase: rows[0] });
  } catch (error) {
    console.error("Update test case failed:", error);
    return res.status(500).json({ message: "Failed to update test case", error: error.message });
  }
}

export async function deleteTestCase(req, res) {
  try {
    const { workspaceId, collectionId, requestId, testCaseId } = req.params;
    const request = await getOwnedRequest(workspaceId, collectionId, requestId, req.user?.id);
    if (!request) return res.status(404).json({ message: "Saved request not found" });

    const rows = await sql`
      DELETE FROM test_cases
      WHERE id = ${testCaseId} AND request_id = ${requestId}
      RETURNING id
    `;

    if (!rows[0]) return res.status(404).json({ message: "Test case not found" });
    return res.status(200).json({ message: "Test case deleted", id: rows[0].id });
  } catch (error) {
    console.error("Delete test case failed:", error);
    return res.status(500).json({ message: "Failed to delete test case", error: error.message });
  }
}

export async function runTestCase(req, res) {
  try {
    const { workspaceId, collectionId, requestId, testCaseId } = req.params;
    const request = await getOwnedRequest(workspaceId, collectionId, requestId, req.user?.id);
    if (!request) return res.status(404).json({ message: "Saved request not found" });

    const testCase = await getTestCase(requestId, testCaseId);
    if (!testCase) return res.status(404).json({ message: "Test case not found" });

    const response = await executeHttpRequest({
      url: request.url,
      method: request.method,
      headers: request.headers || {},
      query_params: request.query_params || {},
      body: request.body,
      timeout_ms: request.timeout_ms || 10000,
    });

    const executionRows = await sql`
      INSERT INTO request_executions
        (request_id, status_code, response_time_ms, response_headers,
         response_body, response_size, success, error_message)
      VALUES
        (${requestId}, ${response.statusCode || null}, ${response.responseTime},
         ${response.responseHeaders ? JSON.stringify(response.responseHeaders) : null}::jsonb,
         ${response.responseBody || null},
         ${response.responseBody ? Buffer.byteLength(response.responseBody) : null},
         ${response.success}, ${response.errorMessage || null})
      RETURNING *
    `;

    let actualValue = null;
    let passed = false;
    let errorMessage = response.errorMessage || null;

    if (response.success || response.statusCode) {
      try {
        actualValue = getActualValue(response, testCase.assertion_type, testCase.field_path);
        passed = checkAssertion(actualValue, testCase.operator, testCase.expected_value);
      } catch (error) {
        errorMessage = error.message;
      }
    }

    const resultRows = await sql`
      INSERT INTO test_results
        (test_case_id, execution_id, actual_value, passed, error_message)
      VALUES
        (${testCaseId}, ${executionRows[0].id}, ${jsonValue(actualValue)}::jsonb,
         ${passed}, ${errorMessage})
      RETURNING *
    `;

    return res.status(200).json({
      passed,
      testCase,
      execution: executionRows[0],
      result: resultRows[0],
    });
  } catch (error) {
    console.error("Run test case failed:", error);
    return res.status(500).json({ message: "Failed to run test case", error: error.message });
  }
}
