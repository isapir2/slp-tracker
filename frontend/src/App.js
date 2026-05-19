import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);

  const [students, setStudents] = useState([]);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [goals, setGoals] = useState([]);
  const [goalDescription, setGoalDescription] = useState('');
  const [targetAccuracy, setTargetAccuracy] = useState(80);
  const [requiredSessions, setRequiredSessions] = useState(3);
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [logs, setLogs] = useState([]);
  
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().split('T')[0]);
  const [successfulTrials, setSuccessfulTrials] = useState(0);
  const [totalTrials, setTotalTrials] = useState(10);
  const [notes, setNotes] = useState('');

  // Helper for authorized requests
  const authConfig = useCallback(() => ({
    headers: { Authorization: `Bearer ${token}` }
  }), [token]);

  const fetchStudents = useCallback(() => {
    if (!token) return;
    axios.get('http://localhost:5001/api/students', authConfig())
      .then(response => setStudents(response.data))
      .catch(error => console.error("Error fetching students", error));
  }, [token, authConfig]);

  useEffect(() => {
    if (token) fetchStudents();
  }, [token, fetchStudents]);

  const handleLogin = (e) => {
    e.preventDefault();
    const endpoint = isRegistering ? 'register' : 'login';
    axios.post(`http://localhost:5001/api/auth/${endpoint}`, { email, password })
      .then(response => {
        if (!isRegistering) {
          const { token, clinician } = response.data;
          setToken(token);
          setUser(clinician);
          localStorage.setItem('token', token);
          localStorage.setItem('user', JSON.stringify(clinician));
        } else {
          setIsRegistering(false);
          alert('Registration successful! Please log in.');
        }
      })
      .catch(err => alert('Authentication failed'));
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setStudents([]);
    setSelectedStudent(null);
    setSelectedGoal(null);
  };

  const fetchGoals = (studentId) => {
    axios.get(`http://localhost:5001/api/goals/${studentId}`, authConfig())
      .then(response => setGoals(response.data))
      .catch(error => console.error("Error fetching goals", error));
  };

  const fetchLogs = (goalId) => {
    axios.get(`http://localhost:5001/api/logs/${goalId}`, authConfig())
      .then(response => setLogs(response.data))
      .catch(error => console.error("Error fetching logs", error));
  };

  const handleAddStudent = (e) => {
    e.preventDefault();
    axios.post('http://localhost:5001/api/students', { first_name: firstName, last_name: lastName }, authConfig())
      .then(response => {
        setStudents([...students, response.data]);
        setFirstName('');
        setLastName('');
      });
  };

  const handleAddGoal = (e) => {
    e.preventDefault();
    axios.post('http://localhost:5001/api/goals', {
      student_id: selectedStudent.id,
      description: goalDescription,
      target_accuracy_percentage: targetAccuracy,
      required_sessions: requiredSessions
    }, authConfig())
    .then(response => {
      setGoals([...goals, response.data]);
      setGoalDescription('');
    });
  };

  const handleAddLog = (e) => {
    e.preventDefault();

    if (parseInt(successfulTrials) > parseInt(totalTrials)) {
      alert("Successful trials cannot exceed total trials!");
      return;
    }

    axios.post('http://localhost:5001/api/logs', {
      goal_id: selectedGoal.id,
      session_date: sessionDate,
      successful_trials: successfulTrials,
      total_trials: totalTrials,
      notes: notes
    }, authConfig())
    .then(response => {
      setLogs([response.data, ...logs]);
      setSuccessfulTrials(0);
      setNotes('');
    })
    .catch(error => {
      if (error.response && error.response.data.message) {
        alert(error.response.data.message);
      } else {
        console.error("There was an error adding the log!", error);
      }
    });
  };

  const calculateProgress = (goal, goalLogs) => {
    if (!goalLogs || goalLogs.length === 0) return 0;
    const sortedLogs = [...goalLogs].sort((a, b) => new Date(b.session_date) - new Date(a.session_date));
    let count = 0;
    for (let log of sortedLogs) {
      if ((log.successful_trials / log.total_trials) * 100 >= goal.target_accuracy_percentage) {
        count++;
      } else break;
      if (count >= goal.required_sessions) break;
    }
    return count;
  };

  if (!token) {
    return (
      <div style={{ padding: '50px', textAlign: 'center', fontFamily: 'sans-serif' }}>
        <h1>SLP Tracker</h1>
        <h2>{isRegistering ? 'Create Account' : 'Login'}</h2>
        <form onSubmit={handleLogin} style={{ display: 'inline-block', textAlign: 'left', border: '1px solid #ccc', padding: '20px', borderRadius: '8px' }}>
          <div style={{ marginBottom: '10px' }}>
            <label>Email:</label><br/>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required style={{ padding: '8px', width: '250px' }} />
          </div>
          <div style={{ marginBottom: '20px' }}>
            <label>Password:</label><br/>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required style={{ padding: '8px', width: '250px' }} />
          </div>
          <button type="submit" style={{ padding: '10px 20px', width: '100%', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px' }}>
            {isRegistering ? 'Register' : 'Login'}
          </button>
          <p style={{ marginTop: '15px', cursor: 'pointer', color: '#007bff' }} onClick={() => setIsRegistering(!isRegistering)}>
            {isRegistering ? 'Already have an account? Login' : 'Need an account? Register'}
          </p>
        </form>
      </div>
    );
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', maxWidth: '1000px', margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #eee', marginBottom: '20px' }}>
        <h1>SLP Caseload Tracker</h1>
        <div>
          <span>Logged in as <strong>{user?.email}</strong></span>
          <button onClick={handleLogout} style={{ marginLeft: '15px', padding: '5px 10px' }}>Logout</button>
        </div>
      </header>

      <section style={{ marginBottom: '40px', backgroundColor: '#f8f9fa', padding: '15px', borderRadius: '8px' }}>
        <h2>Add New Student</h2>
        <form onSubmit={handleAddStudent} style={{ display: 'flex', gap: '10px' }}>
          <input type="text" placeholder="First Name" value={firstName} onChange={e => setFirstName(e.target.value)} required />
          <input type="text" placeholder="Last Name" value={lastName} onChange={e => setLastName(e.target.value)} required />
          <button type="submit">Add Student</button>
        </form>
      </section>

      <div style={{ display: 'flex', gap: '20px' }}>
        <section style={{ flex: 1 }}>
          <h2>My Students</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {students.map(s => (
              <button key={s.id} onClick={() => { setSelectedStudent(s); fetchGoals(s.id); setSelectedGoal(null); }}
                style={{ padding: '12px', border: '1px solid #ddd', borderRadius: '4px', textAlign: 'left', cursor: 'pointer',
                  backgroundColor: selectedStudent?.id === s.id ? '#007bff' : 'white', color: selectedStudent?.id === s.id ? 'white' : 'black' }}>
                {s.first_name} {s.last_name}
              </button>
            ))}
          </div>
        </section>

        {selectedStudent && (
          <section style={{ flex: 2, borderLeft: '1px solid #eee', paddingLeft: '20px' }}>
            <h2>Goals for {selectedStudent.first_name}</h2>
            <form onSubmit={handleAddGoal} style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px', backgroundColor: '#f9f9f9', padding: '15px', borderRadius: '8px' }}>
              <input type="text" placeholder="Goal description" value={goalDescription} onChange={e => setGoalDescription(e.target.value)} required />
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <label>Target: <input type="number" value={targetAccuracy} onChange={e => setTargetAccuracy(e.target.value)} style={{ width: '50px' }} />%</label>
                <label>over <input type="number" value={requiredSessions} onChange={e => setRequiredSessions(e.target.value)} style={{ width: '40px' }} /> sessions</label>
              </div>
              <button type="submit" style={{ backgroundColor: '#28a745', color: 'white', border: 'none', padding: '8px', borderRadius: '4px' }}>Add Goal</button>
            </form>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {goals.map(g => (
                <div key={g.id} onClick={() => { setSelectedGoal(g); fetchLogs(g.id); }}
                  style={{ padding: '15px', border: '1px solid #ddd', borderRadius: '8px', cursor: 'pointer',
                    backgroundColor: selectedGoal?.id === g.id ? '#e9f7ef' : 'white' }}>
                  <strong>{g.description}</strong> ({g.target_accuracy_percentage}% over {g.required_sessions} sessions)
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {selectedGoal && (() => {
        const currentProgress = calculateProgress(selectedGoal, logs);
        const isMastered = currentProgress >= selectedGoal.required_sessions;

        return (
          <section style={{ marginTop: '40px', borderTop: '2px solid #007bff', paddingTop: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2>Tracking: {selectedGoal.description}</h2>
              <div style={{ 
                padding: '10px 20px', 
                backgroundColor: isMastered ? '#28a745' : '#ffc107', 
                color: isMastered ? 'white' : 'black',
                borderRadius: '20px', 
                fontWeight: 'bold' 
              }}>
                {isMastered ? '✨ Goal Mastered! ✨' : `Progress: ${currentProgress} / ${selectedGoal.required_sessions} sessions met`}
              </div>
            </div>
            
            <div style={{ display: 'flex', gap: '30px' }}>
              <div style={{ flex: 1 }}>
                {!isMastered ? (
                  <form onSubmit={handleAddLog} style={{ display: 'flex', flexDirection: 'column', gap: '12px', backgroundColor: '#f0f4f8', padding: '20px', borderRadius: '8px' }}>
                    <h3>Log Session</h3>
                    <input type="date" value={sessionDate} onChange={e => setSessionDate(e.target.value)} required />
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <input type="number" placeholder="Success" value={successfulTrials} onChange={e => setSuccessfulTrials(e.target.value)} required style={{ flex: 1 }} />
                      <input type="number" placeholder="Total" value={totalTrials} onChange={e => setTotalTrials(e.target.value)} required style={{ flex: 1 }} />
                    </div>
                    <textarea placeholder="Notes" value={notes} onChange={e => setNotes(e.target.value)} style={{ height: '60px' }} />
                    <button type="submit" style={{ backgroundColor: '#007bff', color: 'white', border: 'none', padding: '10px', borderRadius: '4px' }}>Save</button>
                  </form>
                ) : (
                  <div style={{ backgroundColor: '#e9f7ef', padding: '20px', borderRadius: '8px', border: '1px solid #28a745' }}>
                    <h3 style={{ color: '#28a745', marginTop: 0 }}>Goal Complete</h3>
                    <p>This goal has been mastered. To continue tracking with different levels of support or new parameters, please <strong>create a new goal</strong> for this student.</p>
                  </div>
                )}
              </div>
              
              <div style={{ flex: 2 }}>
                <h3>History</h3>
                <table style={{ width: '100%' }}>
                  <thead><tr style={{ textAlign: 'left' }}><th>Date</th><th>Acc.</th><th>Status</th><th>Notes</th></tr></thead>
                  <tbody>
                    {logs.map(l => {
                      const acc = Math.round((l.successful_trials / l.total_trials) * 100);
                      const isMet = acc >= selectedGoal.target_accuracy_percentage;
                      return (
                        <tr key={l.id} style={{ borderBottom: '1px solid #eee' }}>
                          <td>{new Date(l.session_date).toLocaleDateString()}</td>
                          <td>{acc}%</td>
                          <td><span style={{ color: isMet ? 'green' : 'red' }}>{isMet ? 'Met' : 'Below'}</span></td>
                          <td style={{ fontSize: '0.85em' }}>{l.notes}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        );
      })()}
    </div>
  );
}


export default App;