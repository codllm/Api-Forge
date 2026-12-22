import { sql } from "../database/db.js";

async function workspaceBelongsToUser(workspaceId, userId) {
  const rows = await sql`
    SELECT id
    FROM workspaces
    WHERE id = ${workspaceId} AND owner_id = ${userId}
    LIMIT 1
  `;

  return rows.length > 0;
}

export async function createCollection(req, res) {
  try {
    const { workspaceId } = req.params;
    const { name, description } = req.body;
    const userId = req.user?.id;

    if (!workspaceId || !userId || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ message: "Workspace id and collection name are required" });
    }

    if (!(await workspaceBelongsToUser(workspaceId, userId))) {
      return res.status(404).json({ message: "Workspace not found" });
    }

    const rows = await sql`
      INSERT INTO collections (workspace_id, name, description)
      VALUES (${workspaceId}, ${name.trim()}, ${description || null})
      RETURNING *
    `;

    return res.status(201).json({
      message: "Collection created successfully",
      collection: rows[0],
    });
  } catch (error) {
    console.error("Create collection failed:", error);
    return res.status(500).json({ message: "Failed to create collection" });
  }
}

export async function getCollections(req, res) {
  try {
    const { workspaceId } = req.params;
    const userId = req.user?.id;

    if (!workspaceId || !userId) {
      return res.status(400).json({ message: "Workspace id is required" });
    }

    if (!(await workspaceBelongsToUser(workspaceId, userId))) {
      return res.status(404).json({ message: "Workspace not found" });
    }

    const collections = await sql`
      SELECT *
      FROM collections
      WHERE workspace_id = ${workspaceId}
      ORDER BY created_at DESC
    `;

    return res.status(200).json({ collections });
  } catch (error) {
    console.error("Get collections failed:", error);
    return res.status(500).json({ message: "Failed to fetch collections" });
  }
}

export async function getCollectionById(req, res) {
  try {
    const { workspaceId, collectionId } = req.params;
    const userId = req.user?.id;

    if (!workspaceId || !collectionId || !userId) {
      return res.status(400).json({ message: "Workspace id and collection id are required" });
    }

    if (!(await workspaceBelongsToUser(workspaceId, userId))) {
      return res.status(404).json({ message: "Workspace not found" });
    }

    const rows = await sql`
      SELECT *
      FROM collections
      WHERE id = ${collectionId} AND workspace_id = ${workspaceId}
      LIMIT 1
    `;

    if (!rows[0]) {
      return res.status(404).json({ message: "Collection not found" });
    }

    return res.status(200).json({ collection: rows[0] });
  } catch (error) {
    console.error("Get collection failed:", error);
    return res.status(500).json({ message: "Failed to fetch collection" });
  }
}

export async function updateCollection(req, res) {
  try {
    const { workspaceId, collectionId } = req.params;
    const { name, description } = req.body;
    const userId = req.user?.id;

    if (!workspaceId || !collectionId || !userId) {
      return res.status(400).json({ message: "Workspace id and collection id are required" });
    }

    if (name === undefined && description === undefined) {
      return res.status(400).json({ message: "Name or description is required" });
    }

    if (name !== undefined && (typeof name !== "string" || !name.trim())) {
      return res.status(400).json({ message: "Collection name cannot be empty" });
    }

    if (!(await workspaceBelongsToUser(workspaceId, userId))) {
      return res.status(404).json({ message: "Workspace not found" });
    }

    const rows = await sql`
      UPDATE collections
      SET name = COALESCE(${name === undefined ? null : name.trim()}, name),
          description = COALESCE(${description === undefined ? null : description}, description)
      WHERE id = ${collectionId} AND workspace_id = ${workspaceId}
      RETURNING *
    `;

    if (!rows[0]) {
      return res.status(404).json({ message: "Collection not found" });
    }

    return res.status(200).json({
      message: "Collection updated successfully",
      collection: rows[0],
    });
  } catch (error) {
    console.error("Update collection failed:", error);
    return res.status(500).json({ message: "Failed to update collection" });
  }
}

export async function deleteCollection(req, res) {
  try {
    const { workspaceId, collectionId } = req.params;
    const userId = req.user?.id;

    if (!workspaceId || !collectionId || !userId) {
      return res.status(400).json({ message: "Workspace id and collection id are required" });
    }

    if (!(await workspaceBelongsToUser(workspaceId, userId))) {
      return res.status(404).json({ message: "Workspace not found" });
    }

    const rows = await sql`
      DELETE FROM collections
      WHERE id = ${collectionId} AND workspace_id = ${workspaceId}
      RETURNING id
    `;

    if (!rows[0]) {
      return res.status(404).json({ message: "Collection not found" });
    }

    return res.status(200).json({
      message: "Collection deleted successfully",
      id: rows[0].id,
    });
  } catch (error) {
    console.error("Delete collection failed:", error);
    return res.status(500).json({ message: "Failed to delete collection" });
  }
}
