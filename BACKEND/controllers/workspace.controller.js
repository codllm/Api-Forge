import { sql } from "../database/db.js";

function getWorkspaceId(req, res) {
  const id = req.params.id;
  if (!id) {
    res.status(400).json({ message: "A valid workspace id is required" });
    return null;
  }
  return id;
}

function getUserId(req, res) {
  const userId = req.user?.id;

  if (!userId) {
    res.status(401).json({ message: "Authenticated user id is missing" });
    return null;
  }
  return userId;
}

export async function createWorkspace(req, res) {
  try {
    const userId = getUserId(req, res);
    if (!userId) return;

    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const description = typeof req.body.description === "string" ? req.body.description.trim() : null;

    if (!name) return res.status(400).json({ message: "Workspace name is required" });

    const rows = await sql`
      INSERT INTO workspaces (name, description, owner_id)
      VALUES (${name}, ${description}, ${userId})
      RETURNING *
    `;

    return res.status(201).json({ message: "Workspace created successfully", workspace: rows[0] });
  } catch (error) {
    console.error("Create workspace failed:", error);
    return res.status(500).json({ message: "Failed to create workspace" });
  }
}

export async function getAllWorkspaces(req, res) {
  try {
    const userId = getUserId(req, res);
    if (!userId) return;

    const workspaces = await sql`
      SELECT * FROM workspaces
      WHERE owner_id = ${userId}
      ORDER BY created_at DESC, id DESC
    `;

    return res.status(200).json({ workspaces });
  } catch (error) {
    console.error("Get workspaces failed:", error);
    return res.status(500).json({ message: "Failed to fetch workspaces" });
  }
}

export async function getWorkspaceById(req, res) {
  try {
    const id = getWorkspaceId(req, res);
    if (!id) return;
    const userId = getUserId(req, res);
    if (!userId) return;

    const rows = await sql`
      SELECT * FROM workspaces
      WHERE id = ${id} AND owner_id = ${userId}
      LIMIT 1
    `;

    if (!rows[0]) return res.status(404).json({ message: "Workspace not found" });
    return res.status(200).json({ workspace: rows[0] });
  } catch (error) {
    console.error("Get workspace failed:", error);
    return res.status(500).json({ message: "Failed to fetch workspace" });
  }
}

export async function updateWorkspace(req, res) {
  try {
    const id = getWorkspaceId(req, res);
    if (!id) return;
    const userId = getUserId(req, res);
    if (!userId) return;

    const hasName = Object.prototype.hasOwnProperty.call(req.body, "name");
    const hasDescription = Object.prototype.hasOwnProperty.call(req.body, "description");
    if (!hasName && !hasDescription) {
      return res.status(400).json({ message: "Provide name or description to update" });
    }

    const name = hasName ? (typeof req.body.name === "string" ? req.body.name.trim() : "") : null;
    const description = hasDescription
      ? (typeof req.body.description === "string" ? req.body.description.trim() : "")
      : null;

    if (hasName && !name) return res.status(400).json({ message: "Workspace name cannot be empty" });

    const rows = await sql`
      UPDATE workspaces
      SET name = COALESCE(${name}, name),
          description = COALESCE(${description}, description)
      WHERE id = ${id} AND owner_id = ${userId}
      RETURNING *
    `;

    if (!rows[0]) return res.status(404).json({ message: "Workspace not found" });
    return res.status(200).json({ message: "Workspace updated successfully", workspace: rows[0] });
  } catch (error) {
    console.error("Update workspace failed:", error);
    return res.status(500).json({ message: "Failed to update workspace" });
  }
}

export async function deleteWorkspace(req, res) {
  try {
    const id = getWorkspaceId(req, res);
    if (!id) return;
    const userId = getUserId(req, res);
    if (!userId) return;

    const rows = await sql`
      DELETE FROM workspaces
      WHERE id = ${id} AND owner_id = ${userId}
      RETURNING id
    `;

    if (!rows[0]) return res.status(404).json({ message: "Workspace not found" });
    return res.status(200).json({ message: "Workspace deleted successfully", id: rows[0].id });
  } catch (error) {
    console.error("Delete workspace failed:", error);
    return res.status(500).json({ message: "Failed to delete workspace" });
  }
}
