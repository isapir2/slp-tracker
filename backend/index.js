require('dotenv').config();
const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const port = 5001;

app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false } 
});

// Middleware to verify JWT
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ message: 'No token provided' });

  jwt.verify(token, process.env.JWT_SECRET, (err, clinician) => {
    if (err) return res.status(403).json({ message: 'Invalid token' });
    req.clinician = clinician;
    next();
  });
};

// --- AUTH ROUTES ---

// Register
app.post('/api/auth/register', async (req, res) => {
  const { email, password } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await pool.query(
      'INSERT INTO Clinician (email, password_hash) VALUES ($1, $2) RETURNING id, email',
      [email, hashedPassword]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).send('Registration failed');
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM Clinician WHERE email = $1', [email]);
    const clinician = result.rows[0];

    if (clinician && await bcrypt.compare(password, clinician.password_hash)) {
      const token = jwt.sign({ id: clinician.id, email: clinician.email }, process.env.JWT_SECRET, { expiresIn: '24h' });
      res.json({ token, clinician: { id: clinician.id, email: clinician.email } });
    } else {
      res.status(401).json({ message: 'Invalid credentials' });
    }
  } catch (err) {
    console.error(err);
    res.status(500).send('Login error');
  }
});

// --- PROTECTED ROUTES ---

// Fetch students for logged in clinician
app.get('/api/students', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM Student WHERE clinician_id = $1', [req.clinician.id]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).send('Server Error');
  }
});

// Add student to logged in clinician
app.post('/api/students', authenticateToken, async (req, res) => {
  const { first_name, last_name } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO Student (first_name, last_name, clinician_id) VALUES ($1, $2, $3) RETURNING *',
      [first_name, last_name, req.clinician.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).send('Server Error');
  }
});

// Fetch goals (checked against student clinician_id)
app.get('/api/goals/:student_id', authenticateToken, async (req, res) => {
  const { student_id } = req.params;
  try {
    // Basic verification: does this student belong to this clinician?
    const studentCheck = await pool.query('SELECT * FROM Student WHERE id = $1 AND clinician_id = $2', [student_id, req.clinician.id]);
    if (studentCheck.rows.length === 0) return res.status(403).send('Unauthorized');

    const result = await pool.query('SELECT * FROM Goal WHERE student_id = $1', [student_id]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).send('Server Error');
  }
});

app.post('/api/goals', authenticateToken, async (req, res) => {
  const { student_id, description, target_accuracy_percentage, required_sessions } = req.body;
  try {
    const studentCheck = await pool.query('SELECT * FROM Student WHERE id = $1 AND clinician_id = $2', [student_id, req.clinician.id]);
    if (studentCheck.rows.length === 0) return res.status(403).send('Unauthorized');

    const result = await pool.query(
      'INSERT INTO Goal (student_id, description, target_accuracy_percentage, required_sessions) VALUES ($1, $2, $3, $4) RETURNING *',
      [student_id, description, target_accuracy_percentage, required_sessions || 3]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).send('Server Error');
  }
});

// Logs
app.get('/api/logs/:goal_id', authenticateToken, async (req, res) => {
  const { goal_id } = req.params;
  try {
    // Check if goal belongs to student belonging to this clinician
    const ownershipCheck = await pool.query(
      'SELECT g.* FROM Goal g JOIN Student s ON g.student_id = s.id WHERE g.id = $1 AND s.clinician_id = $2',
      [goal_id, req.clinician.id]
    );
    if (ownershipCheck.rows.length === 0) return res.status(403).send('Unauthorized');

    const result = await pool.query('SELECT * FROM Session_Log WHERE goal_id = $1 ORDER BY session_date DESC', [goal_id]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).send('Server Error');
  }
});

app.post('/api/logs', authenticateToken, async (req, res) => {
  const { goal_id, session_date, successful_trials, total_trials, notes } = req.body;
  
  if (parseInt(successful_trials) > parseInt(total_trials)) {
    return res.status(400).json({ message: 'Successful trials cannot exceed total trials' });
  }

  try {
    // Check ownership and current mastery status
    const goalData = await pool.query(
      'SELECT g.*, s.clinician_id FROM Goal g JOIN Student s ON g.student_id = s.id WHERE g.id = $1 AND s.clinician_id = $2',
      [goal_id, req.clinician.id]
    );
    
    if (goalData.rows.length === 0) return res.status(403).send('Unauthorized');
    const goal = goalData.rows[0];

    // Fetch recent logs to see if it's already mastered
    const logsResult = await pool.query(
      'SELECT * FROM Session_Log WHERE goal_id = $1 ORDER BY session_date DESC LIMIT $2',
      [goal_id, goal.required_sessions]
    );
    
    const recentLogs = logsResult.rows;
    if (recentLogs.length >= goal.required_sessions) {
      let metCount = 0;
      for (let log of recentLogs) {
        if ((log.successful_trials / log.total_trials) * 100 >= goal.target_accuracy_percentage) {
          metCount++;
        } else break;
      }
      if (metCount >= goal.required_sessions) {
        return res.status(400).json({ message: 'This goal has already been mastered and is locked.' });
      }
    }

    const result = await pool.query(
      'INSERT INTO Session_Log (goal_id, session_date, successful_trials, total_trials, notes) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [goal_id, session_date, successful_trials, total_trials, notes]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});