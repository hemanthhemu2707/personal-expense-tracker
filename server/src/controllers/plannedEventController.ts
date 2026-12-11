import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { getPoolSafe, isDbActive, fallbackStore } from '../config/db';
import { CreatePlannedEventDTO, PlannedEvent } from '@expense-tracker/shared';

let plannedEventsTableEnsured = false;

export async function ensurePlannedEventsTable(pool: any): Promise<void> {
  if (plannedEventsTableEnsured || !pool?.rawPool) return;
  try {
    await pool.rawPool.query(`
      CREATE TABLE IF NOT EXISTS planned_events (
        id SERIAL PRIMARY KEY,
        user_id INT NOT NULL,
        title VARCHAR(180) NOT NULL,
        event_date DATE NOT NULL,
        estimated_amount NUMERIC(12, 2) NOT NULL,
        category_name VARCHAR(100) NOT NULL DEFAULT 'Planned Event',
        notes TEXT NULL,
        is_completed BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    plannedEventsTableEnsured = true;
  } catch (err: any) {
    console.warn('ensurePlannedEventsTable notice:', err.message);
  }
}

function mapPlannedEventRow(row: any): PlannedEvent {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    title: String(row.title),
    eventDate: row.event_date instanceof Date
      ? row.event_date.toISOString().slice(0, 10)
      : String(row.event_date || '').slice(0, 10),
    estimatedAmount: Number(row.estimated_amount || 0),
    categoryName: String(row.category_name || 'Planned Event'),
    notes: row.notes || undefined,
    isCompleted: Boolean(row.is_completed),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined
  };
}

export async function getPlannedEventsForUser(userId: number, pool: any): Promise<PlannedEvent[]> {
  if (!isDbActive() || !pool?.rawPool) {
    return (fallbackStore.plannedEvents || [])
      .filter(e => e.userId === userId)
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  }

  try {
    await ensurePlannedEventsTable(pool);
    const result = await pool.rawPool.query(
      `SELECT id, user_id, title, TO_CHAR(event_date, 'YYYY-MM-DD') AS event_date,
              estimated_amount, category_name, notes, is_completed, created_at
       FROM planned_events
       WHERE user_id = $1
       ORDER BY is_completed ASC, event_date ASC, id DESC`,
      [userId]
    );
    return (result.rows || []).map(mapPlannedEventRow);
  } catch (err: any) {
    console.warn('getPlannedEventsForUser error:', err.message);
    return [];
  }
}

export async function getPlannedEvents(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const pool = isDbActive() ? await getPoolSafe() : null;
  const events = await getPlannedEventsForUser(userId, pool);
  return res.json(events);
}

export async function createPlannedEvent(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const body = (req.body || {}) as CreatePlannedEventDTO;
  const title = (body.title || '').trim();
  const eventDate = (body.eventDate || '').slice(0, 10);
  const estimatedAmount = Number(body.estimatedAmount || 0);
  const categoryName = (body.categoryName || 'Planned Event').trim();
  const notes = (body.notes || '').trim() || undefined;

  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate) || estimatedAmount <= 0) {
    return res.status(400).json({ error: 'Valid title, YYYY-MM-DD eventDate, and positive estimatedAmount are required.' });
  }

  const pool = isDbActive() ? await getPoolSafe() : null;
  if (pool?.rawPool) {
    try {
      await ensurePlannedEventsTable(pool);
      const inserted = await pool.rawPool.query(
        `INSERT INTO planned_events (user_id, title, event_date, estimated_amount, category_name, notes)
         VALUES ($1, $2, $3::date, $4, $5, $6)
         RETURNING id, user_id, title, TO_CHAR(event_date, 'YYYY-MM-DD') AS event_date,
                   estimated_amount, category_name, notes, is_completed, created_at`,
        [userId, title, eventDate, estimatedAmount, categoryName, notes || null]
      );
      return res.status(201).json(mapPlannedEventRow(inserted.rows[0]));
    } catch (err: any) {
      console.error('createPlannedEvent DB error:', err.message);
      return res.status(500).json({ error: 'Failed to create planned event.' });
    }
  }

  const nextId = (fallbackStore.plannedEvents.reduce((m, e) => Math.max(m, e.id), 0) || 0) + 1;
  const created: PlannedEvent = {
    id: nextId,
    userId,
    title,
    eventDate,
    estimatedAmount,
    categoryName,
    notes,
    isCompleted: false,
    createdAt: new Date().toISOString()
  };
  fallbackStore.plannedEvents.push(created);
  return res.status(201).json(created);
}

export async function togglePlannedEvent(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const id = Number(req.params.id);
  const isCompleted = Boolean(req.body?.isCompleted);

  if (!Number.isFinite(id)) {
    return res.status(400).json({ error: 'Invalid event id.' });
  }

  const pool = isDbActive() ? await getPoolSafe() : null;
  if (pool?.rawPool) {
    try {
      await ensurePlannedEventsTable(pool);
      const updated = await pool.rawPool.query(
        `UPDATE planned_events
         SET is_completed = $1
         WHERE id = $2 AND user_id = $3
         RETURNING id, user_id, title, TO_CHAR(event_date, 'YYYY-MM-DD') AS event_date,
                   estimated_amount, category_name, notes, is_completed, created_at`,
        [isCompleted, id, userId]
      );
      if (!updated.rows.length) {
        return res.status(404).json({ error: 'Planned event not found.' });
      }
      return res.json(mapPlannedEventRow(updated.rows[0]));
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to update planned event.' });
    }
  }

  const found = fallbackStore.plannedEvents.find(e => e.id === id && e.userId === userId);
  if (!found) return res.status(404).json({ error: 'Planned event not found.' });
  found.isCompleted = isCompleted;
  return res.json(found);
}

export async function deletePlannedEvent(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const id = Number(req.params.id);

  if (!Number.isFinite(id)) {
    return res.status(400).json({ error: 'Invalid event id.' });
  }

  const pool = isDbActive() ? await getPoolSafe() : null;
  if (pool?.rawPool) {
    try {
      await ensurePlannedEventsTable(pool);
      await pool.rawPool.query('DELETE FROM planned_events WHERE id = $1 AND user_id = $2', [id, userId]);
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to delete planned event.' });
    }
  }

  fallbackStore.plannedEvents = fallbackStore.plannedEvents.filter(e => !(e.id === id && e.userId === userId));
  return res.json({ success: true });
}
