const express = require('express');
const { getDb } = require('./database');
const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static('public'));

function getTaskWithTags(db, id) {
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!task) return null;
  task.tags = db.prepare(
    'SELECT t.name FROM tags t JOIN task_tags tt ON t.id = tt.tag_id WHERE tt.task_id = ?'
  ).all(id).map(r => r.name);
  return task;
}

app.get('/api/tasks', (req, res) => {
  const db = getDb();
  let { status, priority, tag, search, sort, order } = req.query;
  let where = [];
  let params = [];

  if (status) { where.push('t.status = ?'); params.push(status); }
  if (priority) { where.push('t.priority = ?'); params.push(priority); }
  if (tag) {
    where.push('EXISTS (SELECT 1 FROM task_tags tt JOIN tags tg ON tt.tag_id = tg.id WHERE tt.task_id = t.id AND tg.name = ?)');
    params.push(tag);
  }
  if (search) {
    where.push('(t.title LIKE ? OR t.description LIKE ?)');
    const like = '%' + search + '%';
    params.push(like, like);
  }

  const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const allowedSorts = ['created_at', 'due_date', 'priority', 'title'];
  const sortCol = allowedSorts.includes(sort) ? sort : 'created_at';
  const sortDir = order === 'asc' ? 'ASC' : 'DESC';

  const rows = db.prepare(
    'SELECT t.* FROM tasks t ' + whereClause + ' ORDER BY ' + sortCol + ' ' + sortDir
  ).all(...params);

  const tagStmt = db.prepare('SELECT tg.name FROM tags tg JOIN task_tags tt ON tg.id = tt.tag_id WHERE tt.task_id = ?');
  const tasks = rows.map(row => { row.tags = tagStmt.all(row.id).map(r => r.name); return row; });

  db.close();
  res.json(tasks);
});

app.get('/api/tasks/:id', (req, res) => {
  const db = getDb();
  const task = getTaskWithTags(db, req.params.id);
  db.close();
  if (!task) return res.status(404).json({ error: 'Task not found' });
  res.json(task);
});

app.post('/api/tasks', (req, res) => {
  const db = getDb();
  const { title, description, due_date, priority, status, tags } = req.body;
  if (!title || !title.trim()) { db.close(); return res.status(400).json({ error: 'Title is required' }); }

  const result = db.prepare(
    'INSERT INTO tasks (title, description, due_date, priority, status) VALUES (?, ?, ?, ?, ?)'
  ).run(title.trim(), (description || '').trim(), due_date || null, priority || 'medium', status || 'pending');

  const taskId = result.lastInsertRowid;
  if (tags && Array.isArray(tags) && tags.length) {
    const insertTag = db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)');
    const linkTag = db.prepare('INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?, (SELECT id FROM tags WHERE name = ?))');
    for (const tag of tags) { const t = tag.trim().toLowerCase(); if (t) { insertTag.run(t); linkTag.run(taskId, t); } }
  }

  const task = getTaskWithTags(db, taskId);
  db.close();
  res.status(201).json(task);
});

app.put('/api/tasks/:id', (req, res) => {
  const db = getDb();
  const { title, description, due_date, priority, status, tags } = req.body;
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!existing) { db.close(); return res.status(404).json({ error: 'Task not found' }); }

  db.prepare(
    "UPDATE tasks SET title=?, description=?, due_date=?, priority=?, status=?, updated_at=datetime('now') WHERE id=?"
  ).run(
    title !== undefined ? title.trim() : existing.title,
    description !== undefined ? description.trim() : existing.description,
    due_date !== undefined ? due_date : existing.due_date,
    priority || existing.priority,
    status || existing.status,
    req.params.id
  );

  if (tags && Array.isArray(tags)) {
    db.prepare('DELETE FROM task_tags WHERE task_id = ?').run(req.params.id);
    const insertTag = db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)');
    const linkTag = db.prepare('INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?, (SELECT id FROM tags WHERE name = ?))');
    for (const tag of tags) { const t = tag.trim().toLowerCase(); if (t) { insertTag.run(t); linkTag.run(req.params.id, t); } }
  }

  const task = getTaskWithTags(db, req.params.id);
  db.close();
  res.json(task);
});

app.delete('/api/tasks/:id', (req, res) => {
  const db = getDb();
  const result = db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
  db.close();
  if (result.changes === 0) return res.status(404).json({ error: 'Task not found' });
  res.json({ message: 'Task deleted' });
});

app.get('/api/tags', (req, res) => {
  const db = getDb();
  const tags = db.prepare('SELECT name FROM tags ORDER BY name').all().map(r => r.name);
  db.close();
  res.json(tags);
});

app.get('/api/export', (req, res) => {
  const db = getDb();
  const tasks = db.prepare('SELECT * FROM tasks ORDER BY created_at DESC').all();
  const tagStmt = db.prepare('SELECT tg.name FROM tags tg JOIN task_tags tt ON tg.id = tt.tag_id WHERE tt.task_id = ?');
  for (const task of tasks) { task.tags = tagStmt.all(task.id).map(r => r.name); }
  db.close();
  res.json(tasks);
});

app.post('/api/import', (req, res) => {
  const db = getDb();
  const tasks = req.body;
  if (!Array.isArray(tasks)) { db.close(); return res.status(400).json({ error: 'Expected an array of tasks' }); }

  let imported = 0;
  const insertTask = db.prepare(
    'INSERT INTO tasks (title, description, due_date, priority, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const insertTag = db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)');
  const linkTag = db.prepare('INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?, (SELECT id FROM tags WHERE name = ?))');

  const tx = db.transaction(() => {
    for (const task of tasks) {
      if (!task.title) continue;
      const result = insertTask.run(
        task.title, task.description || '', task.due_date || null,
        task.priority || 'medium', task.status || 'pending',
        task.created_at || new Date().toISOString(), task.updated_at || new Date().toISOString()
      );
      if (task.tags && Array.isArray(task.tags)) {
        for (const tag of task.tags) { const t = tag.trim().toLowerCase(); if (t) { insertTag.run(t); linkTag.run(result.lastInsertRowid, t); } }
      }
      imported++;
    }
  });
  tx();

  db.close();
  res.json({ message: 'Import complete', count: imported });
});

app.listen(PORT, () => {
  console.log('Vintage Todo app running at http://localhost:' + PORT);
});
