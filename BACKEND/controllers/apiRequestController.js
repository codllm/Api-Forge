import { json } from "express";
import { sql } from "../database/db.js";
import { executeHttpRequest } from "../services/request.service.js";

async function getOwnedCollection(workspaceId, collectionId, userId) {
  const rows = await sql`
    SELECT c.id, c.workspace_id
    FROM collections c
    JOIN workspaces w ON w.id = c.workspace_id
    WHERE c.id = ${collectionId}
      AND c.workspace_id = ${workspaceId}
      AND w.owner_id = ${userId}
    LIMIT 1
  `;

  return rows[0];
}

function requestValues(body) {
  return {
    name: body.name,
    method: (body.method || "GET").toUpperCase(),
    url: body.url,
    headers: body.headers || {},
    query_params: body.query_params || {},
    body: body.body ?? null,
    auth: body.auth || null,
    timeout_ms: body.timeout_ms || 10000,
  };
}

function validateRequest(values, needsName = true) {
  if (!values.url || !values.method || (needsName && !values.name)) {
    return needsName ? "name, method, and url are required" : "method and url are required";
  }

  try {
    new URL(values.url);
  } catch {
    return "A valid URL is required";
  }

  return null;
}

export async function createApiRequest(req, res) {
  try {
    const { workspaceId, collectionId } = req.params;
    const collection = await getOwnedCollection(workspaceId, collectionId, req.user?.id);

    if (!collection) return res.status(404).json({ message: "Collection not found" });

    const values = requestValues(req.body);
    const validationError = validateRequest(values, true);
    if (validationError) return res.status(400).json({ message: validationError });

    const rows = await sql`
      INSERT INTO api_requests
        (collection_id, name, method, url, headers, query_params, body, timeout_ms)
      VALUES
        (${collectionId}, ${values.name ===null ? null : values.name}, ${values.method}, ${values.url},
         ${JSON.stringify(values.headers)}::jsonb,
         ${JSON.stringify(values.query_params)}::jsonb,
         ${values.body === null ? null : JSON.stringify(values.body)}::jsonb,
         ${values.timeout_ms})
      RETURNING *
    `;

    return res.status(201).json({ message: "Request saved", request: rows[0] });
  } catch (error) {
    console.error("Save API request failed:", error);
    return res.status(500).json({ message: "Failed to save API request" });
  }
}

export async function getApiRequests(req, res) {
  try {
    const { workspaceId, collectionId } = req.params;
    const collection = await getOwnedCollection(workspaceId, collectionId, req.user?.id);
    if (!collection) return res.status(404).json({ message: "Collection not found" });

    const requests = await sql`
      SELECT * FROM api_requests
      WHERE collection_id = ${collectionId}
      ORDER BY created_at DESC
    `;

    return res.status(200).json({ requests });
  } catch (error) {
    console.error("Get API requests failed:", error);
    return res.status(500).json({ message: "Failed to fetch API requests" });
  }
}

export async function getApiRequestById(req, res) {
  try {
    const { workspaceId, collectionId, requestId } = req.params;
    const collection = await getOwnedCollection(workspaceId, collectionId, req.user?.id);
    if (!collection) return res.status(404).json({ message: "Collection not found" });

    const rows = await sql`
      SELECT * FROM api_requests
      WHERE id = ${requestId} AND collection_id = ${collectionId}
      LIMIT 1
    `;

    if (!rows[0]) return res.status(404).json({ message: "Saved request not found" });
    return res.status(200).json({ request: rows[0] });
  } catch (error) {
    console.error("Get API request failed:", error);
    return res.status(500).json({ message: "Failed to fetch API request" });
  }
}

export async function updateApiRequest(req, res) {
  try {
    const { workspaceId, collectionId, requestId } = req.params;
    const collection = await getOwnedCollection(workspaceId, collectionId, req.user?.id);
    if (!collection) return res.status(404).json({ message: "Collection not found" });

    const values = requestValues(req.body);
    const validationError = validateRequest(values, true);
    if (validationError) return res.status(400).json({ message: validationError });

    const rows = await sql`
      UPDATE api_requests
      SET name = ${values.name},
          method = ${values.method},
          url = ${values.url},
          headers = ${JSON.stringify(values.headers)}::jsonb,
          query_params = ${JSON.stringify(values.query_params)}::jsonb,
          body = ${values.body === null ? null : JSON.stringify(values.body)}::jsonb,
          timeout_ms = ${values.timeout_ms},
          updated_at = NOW()
      WHERE id = ${requestId} AND collection_id = ${collectionId}
      RETURNING *
    `;

    if (!rows[0]) return res.status(404).json({ message: "Saved request not found" });
    return res.status(200).json({ message: "Request updated", request: rows[0] });
  } catch (error) {
    console.error("Update API request failed:", error);
    return res.status(500).json({ message: "Failed to update API request" });
  }
}

export async function deleteApiRequest(req, res) {
  try {
    const { workspaceId, collectionId, requestId } = req.params;
    const collection = await getOwnedCollection(workspaceId, collectionId, req.user?.id);
    if (!collection) return res.status(404).json({ message: "Collection not found" });

    const rows = await sql`
      DELETE FROM api_requests
      WHERE id = ${requestId} AND collection_id = ${collectionId}
      RETURNING id
    `;

    if (!rows[0]) return res.status(404).json({ message: "Saved request not found" });
    return res.status(200).json({ message: "Request deleted", id: rows[0].id });
  } catch (error) {
    console.error("Delete API request failed:", error);
    return res.status(500).json({ message: "Failed to delete API request" });
  }
}

async function saveExecution({ requestId, result }) {
  const rows = await sql`
    INSERT INTO request_executions
      (request_id, status_code, response_time_ms, response_headers,
       response_body, response_size, success, error_message)
    VALUES
      (${requestId}, ${result.statusCode || null}, ${result.responseTime},
       ${result.responseHeaders ? JSON.stringify(result.responseHeaders) : null}::jsonb,
       ${result.responseBody || null}, ${result.responseBody ? Buffer.byteLength(result.responseBody) : null},
       ${result.success}, ${result.errorMessage || null})
    RETURNING *
  `;

  return rows[0];
}

async function runRequest(req, res, savedRequest = null) {
  const { workspaceId, collectionId } = req.params;
  const userId = req.user?.id;
  const values = savedRequest || requestValues(req.body);
  const validationError = validateRequest(values, Boolean(savedRequest));
  if (validationError) return res.status(400).json({ message: validationError });

  const result = await executeHttpRequest(values);
  const execution = savedRequest
    ? await saveExecution({ requestId: savedRequest.id, result })
    : null;

  return res.status(result.success ? 200 : 502).json({
    success: result.success,
    response: {
      status_code: result.statusCode || null,
      response_time_ms: result.responseTime,
      response_headers: result.responseHeaders || null,
      response_body: result.responseBody || null,
      error_message: result.errorMessage || null,
    },
    execution,
  });
}

export async function executeUnsavedRequest(req, res) {
  try {
    const { workspaceId, collectionId } = req.params;
    const collection = await getOwnedCollection(workspaceId, collectionId, req.user?.id);
    if (!collection) return res.status(404).json({ message: "Collection not found" });
    return await runRequest(req, res);
  } catch (error) {
    console.error("Execute API request failed:", error);
    return res.status(500).json({
      message: "Failed to execute API request",
      error: error.message,
    });
  }
}

export async function executeSavedRequest(req, res) {
  try {
    const { workspaceId, collectionId, requestId } = req.params;
    const collection = await getOwnedCollection(workspaceId, collectionId, req.user?.id);
    if (!collection) return res.status(404).json({ message: "Collection not found" });

    const rows = await sql`
      SELECT * FROM api_requests
      WHERE id = ${requestId} AND collection_id = ${collectionId}
      LIMIT 1
    `;

    if (!rows[0]) return res.status(404).json({ message: "Saved request not found" });
    return await runRequest(req, res, rows[0]);
  } catch (error) {
    console.error("Execute saved request failed:", error);
    return res.status(500).json({ message: "Failed to execute saved request" });
  }
}

export async function getExecutions(req, res) {
  try {
    const { workspaceId, collectionId, requestId } = req.params;
    const collection = await getOwnedCollection(workspaceId, collectionId, req.user?.id);
    if (!collection) return res.status(404).json({ message: "Collection not found" });

    const executions = requestId
      ? await sql`
          SELECT re.*
          FROM request_executions re
          JOIN api_requests ar ON ar.id = re.request_id
          WHERE ar.collection_id = ${collectionId}
            AND re.request_id = ${requestId}
          ORDER BY re.executed_at DESC
        `
      : await sql`
          SELECT re.*
          FROM request_executions re
          JOIN api_requests ar ON ar.id = re.request_id
          WHERE ar.collection_id = ${collectionId}
          ORDER BY re.executed_at DESC
        `;

    return res.status(200).json({ executions });
  } catch (error) {
    console.error("Get executions failed:", error);
    return res.status(500).json({ message: "Failed to fetch execution history" });
  }
}
