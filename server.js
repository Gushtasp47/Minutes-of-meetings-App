require('dotenv').config();
const express = require('express');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'clublogin.html'));
});

// Connect to Neon PostgreSQL
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  max: 10
});

pool.on('error', (err) => {
  console.error('⚠️ Unexpected DB client error:', err.message);
});

pool.connect()
  .then(client => {
    console.log('✅ Connected to Neon PostgreSQL');
    client.release();
  })
  .catch(err => console.error('❌ DB connection error:', err.message));


// ─── SIGN UP ───────────────────────────────────────────────
app.post('/api/signup', async (req, res) => {
  const { username, email, password, role, team_name } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ error: 'Username, email, and password are required.' });
  }

  try {
    let teamId = null;
    if (team_name) {
      const teamResult = await pool.query(
        `INSERT INTO teams (team_name) VALUES ($1) ON CONFLICT DO NOTHING RETURNING id`,
        [team_name]
      );
      if (teamResult.rows.length > 0) {
        teamId = teamResult.rows[0].id;
      } else {
        const existing = await pool.query('SELECT id FROM teams WHERE team_name = $1', [team_name]);
        teamId = existing.rows[0]?.id || null;
      }
    }

    const password_hash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (username, email, password_hash, role, team_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, username, role, email`,
      [username, email, password_hash, role || null, teamId]
    );

    res.status(201).json({ message: 'Sign-up successful!', user: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Email already in use.' });
    }
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});


// ─── LOG IN ────────────────────────────────────────────────
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  try {
    const result = await pool.query(
      `SELECT u.*, t.team_name 
       FROM users u
       LEFT JOIN teams t ON u.team_id = t.id
       WHERE u.username = $1`,
      [username]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const user = result.rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    res.json({
      message: 'Login successful!',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        team_id: user.team_id,
        team_name: user.team_name,
        created_at: user.created_at
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});


// ─── GET ALL USERS (for team member list) ─────────────────
app.get('/api/users', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.username, u.email, u.role, t.team_name
       FROM users u
       LEFT JOIN teams t ON u.team_id = t.id
       ORDER BY u.username`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});


// ─── MEETINGS ─────────────────────────────────────────────

// Create a meeting (form submission)
app.post('/api/meetings', async (req, res) => {
  const { title, agenda, created_by, team_id, meeting_date, meeting_time } = req.body;

  if (!title || !created_by) {
    return res.status(400).json({ error: 'Title and creator are required.' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO meetings (title, agenda, created_by, team_id, meeting_date, meeting_time)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [title, agenda || null, created_by, team_id || null, meeting_date || null, meeting_time || null]
    );
    res.status(201).json({ message: 'Meeting created!', meeting: result.rows[0] });
  } catch (err) {
    console.error('Create meeting error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Get all meetings (history)
app.get('/api/meetings', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT m.*, u.username as creator_name, t.team_name
       FROM meetings m
       LEFT JOIN users u ON m.created_by = u.id
       LEFT JOIN teams t ON m.team_id = t.id
       ORDER BY m.meeting_date DESC, m.id DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get meetings error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Get single meeting
app.get('/api/meetings/:id', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT m.*, u.username as creator_name, t.team_name
       FROM meetings m
       LEFT JOIN users u ON m.created_by = u.id
       LEFT JOIN teams t ON m.team_id = t.id
       WHERE m.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Meeting not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Get meeting error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});


// ─── ATTENDANCE ────────────────────────────────────────────

// Save attendance for a meeting
app.post('/api/attendance', async (req, res) => {
  const { meeting_id, present_user_ids, absent_user_ids } = req.body;

  if (!meeting_id) {
    return res.status(400).json({ error: 'Meeting ID is required.' });
  }

  try {
    // Delete existing attendance for this meeting first
    await pool.query('DELETE FROM attendees WHERE meeting_id = $1', [meeting_id]);

    // Insert present
    for (const user_id of (present_user_ids || [])) {
      await pool.query(
        `INSERT INTO attendees (meeting_id, user_id) VALUES ($1, $2)
         ON CONFLICT (meeting_id, user_id) DO NOTHING`,
        [meeting_id, user_id]
      );
    }

    res.json({ message: 'Attendance saved successfully!' });
  } catch (err) {
    console.error('Save attendance error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Get attendance for a meeting
app.get('/api/attendance/:meeting_id', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT a.*, u.username, u.role
       FROM attendees a
       LEFT JOIN users u ON a.user_id = u.id
       WHERE a.meeting_id = $1`,
      [req.params.meeting_id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get attendance error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Get attendance history (all meetings with counts)
app.get('/api/attendance-history', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT m.id as meeting_id, m.title, m.meeting_date, m.meeting_time,
              COUNT(a.id) as present_count,
              (SELECT COUNT(*) FROM users) as total_members
       FROM meetings m
       LEFT JOIN attendees a ON m.id = a.meeting_id
       GROUP BY m.id, m.title, m.meeting_date, m.meeting_time
       ORDER BY m.meeting_date DESC, m.id DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Attendance history error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});


// ─── TASKS ─────────────────────────────────────────────────

// Create task
app.post('/api/tasks', async (req, res) => {
  const { meeting_id, assigned_by, assigned_to, task_description, status } = req.body;

  if (!assigned_by || !assigned_to || !task_description) {
    return res.status(400).json({ error: 'assigned_by, assigned_to, and task_description are required.' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO tasks (meeting_id, assigned_by, assigned_to, task_description, status)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [meeting_id || null, assigned_by, assigned_to, task_description, status || 'pending']
    );
    res.status(201).json({ message: 'Task created!', task: result.rows[0] });
  } catch (err) {
    console.error('Create task error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Get all tasks
app.get('/api/tasks', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT t.*,
              u1.username as assigned_by_name,
              u2.username as assigned_to_name,
              m.title as meeting_title
       FROM tasks t
       LEFT JOIN users u1 ON t.assigned_by = u1.id
       LEFT JOIN users u2 ON t.assigned_to = u2.id
       LEFT JOIN meetings m ON t.meeting_id = m.id
       ORDER BY t.id DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get tasks error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Update task status
app.patch('/api/tasks/:id', async (req, res) => {
  const { status } = req.body;
  try {
    const result = await pool.query(
      `UPDATE tasks SET status = $1 WHERE id = $2 RETURNING *`,
      [status, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Task not found.' });
    res.json({ message: 'Task updated!', task: result.rows[0] });
  } catch (err) {
    console.error('Update task error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Delete task
app.delete('/api/tasks/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM tasks WHERE id = $1', [req.params.id]);
    res.json({ message: 'Task deleted!' });
  } catch (err) {
    console.error('Delete task error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});


// ─── MINUTES ───────────────────────────────────────────────

// Save meeting minutes
app.post('/api/minutes', async (req, res) => {
  const { meeting_id, transcript_text, summary_text } = req.body;

  if (!meeting_id) {
    return res.status(400).json({ error: 'Meeting ID is required.' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO minutes (meeting_id, transcript_text, summary_text)
       VALUES ($1, $2, $3)
       ON CONFLICT (meeting_id) DO UPDATE
         SET transcript_text = EXCLUDED.transcript_text,
             summary_text = EXCLUDED.summary_text
       RETURNING *`,
      [meeting_id, transcript_text || null, summary_text || null]
    );
    res.status(201).json({ message: 'Minutes saved!', minutes: result.rows[0] });
  } catch (err) {
    console.error('Save minutes error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Get minutes for a meeting
app.get('/api/minutes/:meeting_id', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM minutes WHERE meeting_id = $1',
      [req.params.meeting_id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'No minutes found.' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Get minutes error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});


// ─── USER PROFILE ──────────────────────────────────────────
app.get('/api/profile/:userId', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.username, u.email, u.role, u.created_at, t.team_name
       FROM users u
       LEFT JOIN teams t ON u.team_id = t.id
       WHERE u.id = $1`,
      [req.params.userId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'User not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Profile error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

process.on('uncaughtException', (err) => {
  try {
    console.error('🔥 Uncaught Exception');
    console.error('Message:', err.message);
    console.error('Stack:', err.stack);

    // Example: cleanup logic
    // closeDatabaseConnection();
    // server.close();

  } catch (loggingError) {
    console.error('Error while logging:', loggingError);
  } finally {
    process.exit(1); // Always exit after an uncaught exception
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});