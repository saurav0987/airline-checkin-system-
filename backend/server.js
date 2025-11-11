const path = require('path');
require('dotenv').config({ path: path.join(__dirname, 'bck.env') });
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const checkinRoutes = require('./routes/checkin');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Routes
app.use('/api', checkinRoutes);

app.get('/api/auth/google/callback', (req, res) => {
  res.json({
    success: true,
    message: 'Google OAuth callback received. Frontend should exchange the credential via /api/auth/google.',
    query: req.query
  });
});

// Root route
app.get('/', (req, res) => {
  res.json({
    message: 'Airline Check-in System API',
    version: '1.0.0',
    endpoints: {
      login: 'POST /api/login',
      register: 'POST /api/register',
      googleLogin: 'POST /api/auth/google',
      addToQueue: 'POST /api/queue/add',
      processQueue: 'POST /api/queue/process',
      queueStatus: 'GET /api/queue/status',
      undoBoardingPass: 'POST /api/boarding-pass/undo',
      allBoardingPasses: 'GET /api/boarding-pass/all',
      recentBoardingPass: 'GET /api/boarding-pass/recent',
      googleCallback: 'GET /api/auth/google/callback'
    }
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🛫 Airline Check-in System running on http://localhost:${PORT}`);
});