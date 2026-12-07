import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { getPool, fallbackStore, sql } from '../config/db';
import { UserDocument, CreateDocumentDTO, UpdateDocumentDTO, DocumentFolderSummary } from '@expense-tracker/shared';
import {
  isBlobStorageConfigured,
  uploadDataUrlToBlob,
  fetchBlobAsDataUrl,
  deleteBlobIfExists
} from '../services/blobStorageService';

let userDocsSchemaEnsured = false;

function isImageMime(fileType: string): boolean {
  const t = (fileType || '').toLowerCase();
  return t.includes('image') || t.includes('png') || t.includes('jpg') || t.includes('jpeg') || t.includes('webp');
}

// Helper to format document from DB row
function formatDoc(row: any, includeData = false, hydratedData?: string | null): UserDocument {
  let tags: string[] = [];
  if (row.Tags) {
    try {
      tags = JSON.parse(row.Tags);
    } catch {
      tags = row.Tags.split(',').map((t: string) => t.trim()).filter(Boolean);
    }
  }

  const hasBlob = Boolean(row.BlobUrl || row.blobUrl);
  const doc: UserDocument = {
    id: row.Id || row.id,
    userId: row.UserId || row.userId,
    title: row.Title || row.title,
    originalFileName: row.OriginalFileName || row.originalFileName,
    fileType: row.FileType || row.fileType,
    fileSize: Number(row.FileSize || row.fileSize),
    storageProvider: hasBlob ? 'vercel-blob' : 'database',
    folderName: row.FolderName || row.folderName || 'General',
    category: row.Category || row.category || 'Other',
    notes: row.Notes || row.notes || undefined,
    tags,
    createdAt: row.CreatedAt ? new Date(row.CreatedAt).toISOString() : new Date().toISOString(),
    updatedAt: row.UpdatedAt ? new Date(row.UpdatedAt).toISOString() : undefined
  };

  if (includeData) {
    const rawData = hydratedData ?? row.FileData ?? row.fileData;
    if (rawData) {
      doc.fileData = rawData;
    }
  }

  return doc;
}

// Self-healing table & column check helper (PostgreSQL compatible)
export async function ensureUserDocumentsTable(pool: any): Promise<void> {
  if (userDocsSchemaEnsured || !pool) return;
  try {
    await pool.request().query(`
      CREATE TABLE IF NOT EXISTS UserDocuments (
        Id SERIAL PRIMARY KEY,
        UserId INT NOT NULL,
        Title VARCHAR(200) NOT NULL,
        OriginalFileName VARCHAR(255) NOT NULL,
        FileType VARCHAR(100) NOT NULL,
        FileSize INT NOT NULL,
        FileData TEXT NOT NULL,
        BlobUrl TEXT NULL,
        FolderName VARCHAR(100) NOT NULL DEFAULT 'General',
        Category VARCHAR(100) NOT NULL DEFAULT 'Other',
        Notes TEXT NULL,
        Tags VARCHAR(255) NULL,
        CreatedAt TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UpdatedAt TIMESTAMPTZ NULL
      );
      ALTER TABLE user_documents ADD COLUMN IF NOT EXISTS blob_url TEXT NULL;
    `);
    userDocsSchemaEnsured = true;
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
      await ensureUserDocumentsTable(pool);
      let query = `
        SELECT
          Id,
          UserId,
          Title,
          OriginalFileName,
          FileType,
          FileSize,
          BlobUrl,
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
      const rows = result.recordset || [];

      if (includeData) {
        const docs = await Promise.all(
          rows.map(async (r: any) => {
            const rawInline = r.FileData || r.fileData;
            const blobUrl = r.BlobUrl || r.blobUrl;
            const mime = r.FileType || r.fileType || '';
            // Hydrate image thumbnails on list load; PDFs hydrate on demand via getDocumentById
            if (!rawInline && blobUrl && isImageMime(mime) && isBlobStorageConfigured()) {
              try {
                const hydrated = await fetchBlobAsDataUrl(blobUrl, mime);
                return formatDoc(r, true, hydrated);
              } catch {
                return formatDoc(r, false);
              }
            }
            return formatDoc(r, true);
          })
        );
        return res.json(docs);
      }

      const docs = rows.map((r: any) => formatDoc(r, false));
      return res.json(docs);
    } catch (err: any) {
      console.error('getDocuments DB error:', err.message);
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
      await ensureUserDocumentsTable(pool);
      const result = await pool.request()
        .input('Id', sql.Int, id)
        .input('UserId', sql.Int, userId)
        .query(`
          SELECT *
          FROM UserDocuments
          WHERE Id = @Id AND UserId = @UserId
        `);

      if (result.recordset && result.recordset.length > 0) {
        const row = result.recordset[0];
        let hydrated: string | null = row.FileData || row.fileData || null;
        const blobUrl = row.BlobUrl || row.blobUrl;
        if (!hydrated && blobUrl && isBlobStorageConfigured()) {
          hydrated = await fetchBlobAsDataUrl(blobUrl, row.FileType || row.fileType || 'application/octet-stream');
        }
        return res.json(formatDoc(row, true, hydrated));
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
    let uploadedBlobUrl: string | null = null;
    try {
      await ensureUserDocumentsTable(pool);

      let storedFileData = fileData;
      if (isBlobStorageConfigured()) {
        uploadedBlobUrl = await uploadDataUrlToBlob(userId, originalFileName, fileType, fileData);
        storedFileData = '';
      }

      const result = await pool.request()
        .input('UserId', sql.Int, userId)
        .input('Title', sql.NVarChar, title)
        .input('OriginalFileName', sql.NVarChar, originalFileName)
        .input('FileType', sql.NVarChar, fileType)
        .input('FileSize', sql.Int, fileSize)
        .input('FileData', sql.NVarChar(sql.MAX), storedFileData)
        .input('BlobUrl', sql.NVarChar(sql.MAX), uploadedBlobUrl)
        .input('FolderName', sql.NVarChar, folderName)
        .input('Category', sql.NVarChar, category)
        .input('Notes', sql.NVarChar(sql.MAX), notes)
        .input('Tags', sql.NVarChar, tagsStr)
        .query(`
          INSERT INTO UserDocuments (
            UserId, Title, OriginalFileName, FileType, FileSize, FileData, BlobUrl, FolderName, Category, Notes, Tags, CreatedAt
          )
          OUTPUT INSERTED.*
          VALUES (
            @UserId, @Title, @OriginalFileName, @FileType, @FileSize, @FileData, @BlobUrl, @FolderName, @Category, @Notes, @Tags, SYSUTCDATETIME()
          );
        `);

      if (result.recordset && result.recordset.length > 0) {
        return res.status(201).json(formatDoc(result.recordset[0], false));
      }
    } catch (err: any) {
      if (uploadedBlobUrl) {
        await deleteBlobIfExists(uploadedBlobUrl);
      }
      console.error('createDocument DB error:', err.message);
      return res.status(500).json({ error: 'Failed to save document: ' + err.message });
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
    let newBlobUrl: string | null = null;
    try {
      await ensureUserDocumentsTable(pool);
      const check = await pool.request()
        .input('Id', sql.Int, id)
        .input('UserId', sql.Int, userId)
        .query(`SELECT Id, BlobUrl, OriginalFileName, FileType FROM UserDocuments WHERE Id = @Id AND UserId = @UserId`);

      if (!check.recordset || check.recordset.length === 0) {
        return res.status(404).json({ error: 'Document not found or unauthorized' });
      }

      const existingRow = check.recordset[0];
      const oldBlobUrl = existingRow.BlobUrl || existingRow.blobUrl;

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
        if (isBlobStorageConfigured()) {
          const targetName = (dto.originalFileName || existingRow.OriginalFileName || 'document').trim();
          const targetType = (dto.fileType || existingRow.FileType || 'application/octet-stream').trim();
          newBlobUrl = await uploadDataUrlToBlob(userId, targetName, targetType, dto.fileData);
          updateQuery += `, BlobUrl = @BlobUrl, FileData = @FileData`;
          request.input('BlobUrl', sql.NVarChar(sql.MAX), newBlobUrl);
          request.input('FileData', sql.NVarChar(sql.MAX), '');
        } else {
          updateQuery += `, FileData = @FileData`;
          request.input('FileData', sql.NVarChar(sql.MAX), dto.fileData);
        }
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
        WHERE Id = @Id AND UserId = @UserId;
      `;

      await request.query(updateQuery);

      if (newBlobUrl && oldBlobUrl && oldBlobUrl !== newBlobUrl) {
        await deleteBlobIfExists(oldBlobUrl);
      }

      const updatedRes = await pool.request()
        .input('Id', sql.Int, id)
        .input('UserId', sql.Int, userId)
        .query(`SELECT * FROM UserDocuments WHERE Id = @Id AND UserId = @UserId`);

      if (updatedRes.recordset && updatedRes.recordset.length > 0) {
        return res.json(formatDoc(updatedRes.recordset[0], false));
      }
    } catch (err: any) {
      if (newBlobUrl) {
        await deleteBlobIfExists(newBlobUrl);
      }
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
      await ensureUserDocumentsTable(pool);
      const existing = await pool.request()
        .input('Id', sql.Int, id)
        .input('UserId', sql.Int, userId)
        .query(`SELECT Id, BlobUrl FROM UserDocuments WHERE Id = @Id AND UserId = @UserId`);

      if (!existing.recordset || existing.recordset.length === 0) {
        return res.status(404).json({ error: 'Document not found or unauthorized' });
      }

      const blobUrl = existing.recordset[0].BlobUrl || existing.recordset[0].blobUrl;
      const result = await pool.request()
        .input('Id', sql.Int, id)
        .input('UserId', sql.Int, userId)
        .query(`DELETE FROM UserDocuments WHERE Id = @Id AND UserId = @UserId`);

      if (result.rowsAffected && result.rowsAffected[0] > 0) {
        await deleteBlobIfExists(blobUrl);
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
