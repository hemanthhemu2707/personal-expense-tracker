import { Response } from 'express';
import sql from 'mssql';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { getPool, fallbackStore } from '../config/db';
import { UserDocument, CreateDocumentDTO, UpdateDocumentDTO, DocumentFolderSummary } from '@expense-tracker/shared';

// Helper to format document from DB row
function formatDoc(row: any, includeData = false): UserDocument {
  let tags: string[] = [];
  if (row.Tags) {
    try {
      tags = JSON.parse(row.Tags);
    } catch {
      tags = row.Tags.split(',').map((t: string) => t.trim()).filter(Boolean);
    }
  }

  const doc: UserDocument = {
    id: row.Id || row.id,
    userId: row.UserId || row.userId,
    title: row.Title || row.title,
    originalFileName: row.OriginalFileName || row.originalFileName,
    fileType: row.FileType || row.fileType,
    fileSize: Number(row.FileSize || row.fileSize),
    folderName: row.FolderName || row.folderName || 'General',
    category: row.Category || row.category || 'Other',
    notes: row.Notes || row.notes || undefined,
    tags,
    createdAt: row.CreatedAt ? new Date(row.CreatedAt).toISOString() : new Date().toISOString(),
    updatedAt: row.UpdatedAt ? new Date(row.UpdatedAt).toISOString() : undefined
  };

  if (includeData && (row.FileData || row.fileData)) {
    doc.fileData = row.FileData || row.fileData;
  }

  return doc;
}

// Self-healing table check helper
export async function ensureUserDocumentsTable(pool: sql.ConnectionPool): Promise<void> {
  try {
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'UserDocuments')
      BEGIN
          CREATE TABLE UserDocuments (
              Id INT IDENTITY(1,1) PRIMARY KEY,
              UserId INT NOT NULL,
              Title NVARCHAR(200) NOT NULL,
              OriginalFileName NVARCHAR(255) NOT NULL,
              FileType NVARCHAR(100) NOT NULL,
              FileSize INT NOT NULL,
              FileData NVARCHAR(MAX) NOT NULL,
              FolderName NVARCHAR(100) NOT NULL DEFAULT 'General',
              Category NVARCHAR(100) NOT NULL DEFAULT 'Other',
              Notes NVARCHAR(MAX) NULL,
              Tags NVARCHAR(255) NULL,
              CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
              UpdatedAt DATETIME2 NULL
          );
          CREATE INDEX IX_UserDocuments_UserId ON UserDocuments(UserId, FolderName, CreatedAt DESC);
      END;
    `);
  } catch (e: any) {
    console.warn('ensureUserDocumentsTable warning:', e.message);
  }
}

// 1. Get Documents list for authenticated user
export async function getDocuments(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const pool = getPool();

  const search = ((req.query.search as string) || '').toLowerCase().trim();
  const folder = (req.query.folder as string) || '';
  const category = (req.query.category as string) || '';
  const fileType = (req.query.fileType as string) || '';
  const includeData = req.query.includeData === 'true';

  if (pool) {
    try {
      let query = `
        SELECT
          Id,
          UserId,
          Title,
          OriginalFileName,
          FileType,
          FileSize,
          FolderName,
          Category,
          Notes,
          Tags,
          CreatedAt,
          UpdatedAt
          ${includeData ? ', FileData' : ''}
        FROM UserDocuments
        WHERE UserId = @UserId
      `;

      const request = pool.request().input('UserId', sql.Int, userId);

      if (folder && folder !== 'all') {
        query += ` AND FolderName = @FolderName`;
        request.input('FolderName', sql.NVarChar, folder);
      }

      if (category && category !== 'all') {
        query += ` AND Category = @Category`;
        request.input('Category', sql.NVarChar, category);
      }

      if (fileType && fileType !== 'all') {
        if (fileType === 'pdf') {
          query += ` AND FileType LIKE '%pdf%'`;
        } else if (fileType === 'image') {
          query += ` AND (FileType LIKE '%image%' OR FileType LIKE '%png%' OR FileType LIKE '%jpg%' OR FileType LIKE '%jpeg%')`;
        }
      }

      if (search) {
        query += ` AND (
          LOWER(Title) LIKE @Search
          OR LOWER(OriginalFileName) LIKE @Search
          OR LOWER(Category) LIKE @Search
          OR LOWER(FolderName) LIKE @Search
          OR LOWER(ISNULL(Notes, '')) LIKE @Search
          OR LOWER(ISNULL(Tags, '')) LIKE @Search
        )`;
        request.input('Search', sql.NVarChar, `%${search}%`);
      }

      query += ` ORDER BY CreatedAt DESC`;

      const result = await request.query(query);
      const docs = (result.recordset || []).map((r: any) => formatDoc(r, includeData));
      return res.json(docs);
    } catch (err: any) {
      console.error('getDocuments DB error:', err.message);
      if (err.message && (err.message.includes('Invalid object name') || err.message.includes('UserDocuments'))) {
        ensureUserDocumentsTable(pool).catch(() => {});
      }
    }
  }

  // Fallback store
  let docs = (fallbackStore.documents || []).filter(d => d.userId === userId);

  if (folder && folder !== 'all') {
    docs = docs.filter(d => d.folderName.toLowerCase() === folder.toLowerCase());
  }

  if (category && category !== 'all') {
    docs = docs.filter(d => d.category.toLowerCase() === category.toLowerCase());
  }

  if (fileType && fileType !== 'all') {
    if (fileType === 'pdf') {
      docs = docs.filter(d => d.fileType.toLowerCase().includes('pdf'));
    } else if (fileType === 'image') {
      docs = docs.filter(d => d.fileType.toLowerCase().includes('image') || d.fileType.toLowerCase().includes('png') || d.fileType.toLowerCase().includes('jpeg'));
    }
  }

  if (search) {
    docs = docs.filter(d =>
      d.title.toLowerCase().includes(search) ||
      d.originalFileName.toLowerCase().includes(search) ||
      d.folderName.toLowerCase().includes(search) ||
      d.category.toLowerCase().includes(search) ||
      (d.notes && d.notes.toLowerCase().includes(search)) ||
      (d.tags && d.tags.some(t => t.toLowerCase().includes(search)))
    );
  }

  // Strip fileData in list if not requested
  const output = docs.map(d => {
    if (includeData) return d;
    const { fileData, ...rest } = d;
    return rest;
  });

  return res.json(output);
}

// 2. Get Single Document By ID (Includes Full FileData for Preview & Download)
export async function getDocumentById(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const id = parseInt(req.params.id, 10);

  if (isNaN(id)) {
    return res.status(400).json({ error: 'Invalid document ID' });
  }

  const pool = getPool();
  if (pool) {
    try {
      const result = await pool.request()
        .input('Id', sql.Int, id)
        .input('UserId', sql.Int, userId)
        .query(`
          SELECT *
          FROM UserDocuments
          WHERE Id = @Id AND UserId = @UserId
        `);

      if (result.recordset && result.recordset.length > 0) {
        return res.json(formatDoc(result.recordset[0], true));
      }
      return res.status(404).json({ error: 'Document not found' });
    } catch (err: any) {
      console.error('getDocumentById DB error:', err.message);
    }
  }

  const doc = (fallbackStore.documents || []).find(d => d.id === id && d.userId === userId);
  if (!doc) {
    return res.status(404).json({ error: 'Document not found' });
  }
  return res.json(doc);
}

// 3. Create / Upload New Document
export async function createDocument(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const dto: CreateDocumentDTO = req.body;

  if (!dto.title || !dto.title.trim()) {
    return res.status(400).json({ error: 'Document title is required' });
  }

  if (!dto.fileData || !dto.fileData.trim()) {
    return res.status(400).json({ error: 'File data is required' });
  }

  if (!dto.fileType) {
    return res.status(400).json({ error: 'File type is required' });
  }

  const title = dto.title.trim();
  const originalFileName = (dto.originalFileName || 'document').trim();
  const fileType = dto.fileType.trim();
  const fileSize = Number(dto.fileSize) || 0;
  const folderName = (dto.folderName || 'General').trim();
  const category = (dto.category || 'Other').trim();
  const notes = dto.notes?.trim() || null;
  const tagsStr = dto.tags && dto.tags.length > 0 ? JSON.stringify(dto.tags) : null;
  const fileData = dto.fileData;

  const pool = getPool();
  if (pool) {
    try {
      const result = await pool.request()
        .input('UserId', sql.Int, userId)
        .input('Title', sql.NVarChar, title)
        .input('OriginalFileName', sql.NVarChar, originalFileName)
        .input('FileType', sql.NVarChar, fileType)
        .input('FileSize', sql.Int, fileSize)
        .input('FileData', sql.NVarChar(sql.MAX), fileData)
        .input('FolderName', sql.NVarChar, folderName)
        .input('Category', sql.NVarChar, category)
        .input('Notes', sql.NVarChar(sql.MAX), notes)
        .input('Tags', sql.NVarChar, tagsStr)
        .query(`
          INSERT INTO UserDocuments (
            UserId, Title, OriginalFileName, FileType, FileSize, FileData, FolderName, Category, Notes, Tags, CreatedAt
          )
          OUTPUT INSERTED.*
          VALUES (
            @UserId, @Title, @OriginalFileName, @FileType, @FileSize, @FileData, @FolderName, @Category, @Notes, @Tags, SYSUTCDATETIME()
          );
        `);

      if (result.recordset && result.recordset.length > 0) {
        return res.status(201).json(formatDoc(result.recordset[0], false));
      }
    } catch (err: any) {
      console.error('createDocument DB error:', err.message);
      if (err.message && (err.message.includes('Invalid object name') || err.message.includes('UserDocuments'))) {
        try {
          await ensureUserDocumentsTable(pool);
          const retryRes = await pool.request()
            .input('UserId', sql.Int, userId)
            .input('Title', sql.NVarChar, title)
            .input('OriginalFileName', sql.NVarChar, originalFileName)
            .input('FileType', sql.NVarChar, fileType)
            .input('FileSize', sql.Int, fileSize)
            .input('FileData', sql.NVarChar(sql.MAX), fileData)
            .input('FolderName', sql.NVarChar, folderName)
            .input('Category', sql.NVarChar, category)
            .input('Notes', sql.NVarChar(sql.MAX), notes)
            .input('Tags', sql.NVarChar, tagsStr)
            .query(`
              INSERT INTO UserDocuments (
                UserId, Title, OriginalFileName, FileType, FileSize, FileData, FolderName, Category, Notes, Tags, CreatedAt
              )
              OUTPUT INSERTED.*
              VALUES (
                @UserId, @Title, @OriginalFileName, @FileType, @FileSize, @FileData, @FolderName, @Category, @Notes, @Tags, SYSUTCDATETIME()
              );
            `);
          if (retryRes.recordset && retryRes.recordset.length > 0) {
            return res.status(201).json(formatDoc(retryRes.recordset[0], false));
          }
        } catch (retryErr: any) {
          console.error('Self-healing retry failed:', retryErr.message);
        }
      }
      return res.status(500).json({ error: 'Failed to save document to database: ' + err.message });
    }
  }

  // Fallback store
  const newId = (fallbackStore.documents.length > 0 ? Math.max(...fallbackStore.documents.map(d => d.id)) : 0) + 1;
  const newDoc: UserDocument = {
    id: newId,
    userId,
    title,
    originalFileName,
    fileType,
    fileSize,
    fileData,
    folderName,
    category,
    notes: notes || undefined,
    tags: dto.tags || [],
    createdAt: new Date().toISOString()
  };

  fallbackStore.documents.unshift(newDoc);
  const { fileData: _fd, ...rest } = newDoc;
  return res.status(201).json(rest);
}

// 4. Update Document Metadata
export async function updateDocument(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const id = parseInt(req.params.id, 10);
  const dto: UpdateDocumentDTO = req.body;

  if (isNaN(id)) {
    return res.status(400).json({ error: 'Invalid document ID' });
  }

  const pool = getPool();
  if (pool) {
    try {
      const check = await pool.request()
        .input('Id', sql.Int, id)
        .input('UserId', sql.Int, userId)
        .query(`SELECT Id FROM UserDocuments WHERE Id = @Id AND UserId = @UserId`);

      if (!check.recordset || check.recordset.length === 0) {
        return res.status(404).json({ error: 'Document not found or unauthorized' });
      }

      let updateQuery = `
        UPDATE UserDocuments
        SET
          UpdatedAt = SYSUTCDATETIME()
      `;

      const request = pool.request()
        .input('Id', sql.Int, id)
        .input('UserId', sql.Int, userId);

      if (dto.title !== undefined) {
        updateQuery += `, Title = @Title`;
        request.input('Title', sql.NVarChar, dto.title.trim());
      }

      if (dto.folderName !== undefined) {
        updateQuery += `, FolderName = @FolderName`;
        request.input('FolderName', sql.NVarChar, dto.folderName.trim());
      }

      if (dto.category !== undefined) {
        updateQuery += `, Category = @Category`;
        request.input('Category', sql.NVarChar, dto.category.trim());
      }

      if (dto.notes !== undefined) {
        updateQuery += `, Notes = @Notes`;
        request.input('Notes', sql.NVarChar(sql.MAX), dto.notes ? dto.notes.trim() : null);
      }

      if (dto.tags !== undefined) {
        updateQuery += `, Tags = @Tags`;
        request.input('Tags', sql.NVarChar, dto.tags.length > 0 ? JSON.stringify(dto.tags) : null);
      }

      if (dto.fileData) {
        updateQuery += `, FileData = @FileData`;
        request.input('FileData', sql.NVarChar(sql.MAX), dto.fileData);
      }

      if (dto.originalFileName) {
        updateQuery += `, OriginalFileName = @OriginalFileName`;
        request.input('OriginalFileName', sql.NVarChar, dto.originalFileName.trim());
      }

      if (dto.fileType) {
        updateQuery += `, FileType = @FileType`;
        request.input('FileType', sql.NVarChar, dto.fileType.trim());
      }

      if (dto.fileSize) {
        updateQuery += `, FileSize = @FileSize`;
        request.input('FileSize', sql.Int, dto.fileSize);
      }

      updateQuery += `
        OUTPUT INSERTED.*
        WHERE Id = @Id AND UserId = @UserId;
      `;

      const result = await request.query(updateQuery);
      if (result.recordset && result.recordset.length > 0) {
        return res.json(formatDoc(result.recordset[0], false));
      }
    } catch (err: any) {
      console.error('updateDocument DB error:', err.message);
      return res.status(500).json({ error: 'Failed to update document: ' + err.message });
    }
  }

  // Fallback store
  const docIdx = fallbackStore.documents.findIndex(d => d.id === id && d.userId === userId);
  if (docIdx === -1) {
    return res.status(404).json({ error: 'Document not found' });
  }

  const existing = fallbackStore.documents[docIdx];
  const updated: UserDocument = {
    ...existing,
    title: dto.title !== undefined ? dto.title.trim() : existing.title,
    folderName: dto.folderName !== undefined ? dto.folderName.trim() : existing.folderName,
    category: dto.category !== undefined ? dto.category.trim() : existing.category,
    notes: dto.notes !== undefined ? (dto.notes ? dto.notes.trim() : undefined) : existing.notes,
    tags: dto.tags !== undefined ? dto.tags : existing.tags,
    fileData: dto.fileData || existing.fileData,
    originalFileName: dto.originalFileName || existing.originalFileName,
    fileType: dto.fileType || existing.fileType,
    fileSize: dto.fileSize || existing.fileSize,
    updatedAt: new Date().toISOString()
  };

  fallbackStore.documents[docIdx] = updated;
  const { fileData: _fd, ...rest } = updated;
  return res.json(rest);
}

// 5. Delete Document
export async function deleteDocument(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const id = parseInt(req.params.id, 10);

  if (isNaN(id)) {
    return res.status(400).json({ error: 'Invalid document ID' });
  }

  const pool = getPool();
  if (pool) {
    try {
      const result = await pool.request()
        .input('Id', sql.Int, id)
        .input('UserId', sql.Int, userId)
        .query(`DELETE FROM UserDocuments WHERE Id = @Id AND UserId = @UserId`);

      if (result.rowsAffected && result.rowsAffected[0] > 0) {
        return res.json({ success: true, message: 'Document deleted successfully' });
      }
      return res.status(404).json({ error: 'Document not found or unauthorized' });
    } catch (err: any) {
      console.error('deleteDocument DB error:', err.message);
      return res.status(500).json({ error: 'Failed to delete document: ' + err.message });
    }
  }

  const initialLen = fallbackStore.documents.length;
  fallbackStore.documents = fallbackStore.documents.filter(d => !(d.id === id && d.userId === userId));

  if (fallbackStore.documents.length < initialLen) {
    return res.json({ success: true, message: 'Document deleted successfully' });
  }

  return res.status(404).json({ error: 'Document not found' });
}

// 6. Get Document Folders Summary
export async function getDocumentFolders(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const pool = getPool();

  if (pool) {
    try {
      const result = await pool.request()
        .input('UserId', sql.Int, userId)
        .query(`
          SELECT
            FolderName AS folderName,
            COUNT(*) AS documentCount,
            SUM(CAST(FileSize AS BIGINT)) AS totalSizeBytes
          FROM UserDocuments
          WHERE UserId = @UserId
          GROUP BY FolderName
          ORDER BY documentCount DESC, FolderName ASC
        `);

      const folders: DocumentFolderSummary[] = (result.recordset || []).map((r: any) => ({
        folderName: r.folderName || 'General',
        documentCount: Number(r.documentCount) || 0,
        totalSizeBytes: Number(r.totalSizeBytes) || 0
      }));

      return res.json(folders);
    } catch (err: any) {
      console.error('getDocumentFolders DB error:', err.message);
    }
  }

  // Fallback
  const userDocs = (fallbackStore.documents || []).filter(d => d.userId === userId);
  const map: Record<string, { count: number; totalSize: number }> = {};

  for (const d of userDocs) {
    const f = d.folderName || 'General';
    if (!map[f]) map[f] = { count: 0, totalSize: 0 };
    map[f].count++;
    map[f].totalSize += d.fileSize || 0;
  }

  const folders: DocumentFolderSummary[] = Object.keys(map).map(folderName => ({
    folderName,
    documentCount: map[folderName].count,
    totalSizeBytes: map[folderName].totalSize
  }));

  return res.json(folders);
}
