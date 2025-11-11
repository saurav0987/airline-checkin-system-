const express = require('express');
const router = express.Router();
const Queue = require('../models/queue');
const Stack = require('../models/stack');
const { OAuth2Client } = require('google-auth-library');

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || 'YOUR_GOOGLE_CLIENT_ID';
const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID);

// Initialize Queue and Stack
const checkinQueue = new Queue();
const boardingPassStack = new Stack();
const luggageStack = new Stack();

// Temporary user storage (use database in production)
const users = [
{ username: 'admin', password: 'admin123', role: 'staff', email: 'admin@skyhigh.example.com', mobile: '+15550000001' },
{ username: 'passenger1', password: 'pass123', role: 'passenger', email: 'traveler1@skyhigh.example.com', mobile: '+15550000002' }
];

const findUserByIdentifier = ({ identifier, type }) => {
  if (!identifier) return null;
  const normalized = identifier.trim().toLowerCase();

  if (type === 'email') {
    return users.find((u) => u.email?.toLowerCase() === normalized);
  }

  if (type === 'mobile') {
    const digits = normalized.replace(/\s+/g, '');
    return users.find((u) => (u.mobile || '').replace(/\s+/g, '').toLowerCase() === digits);
  }

  return users.find((u) => u.username.toLowerCase() === normalized);
};

// Login
router.post('/login', (req, res) => {
const { identifier, type, password, username } = req.body || {};
const lookupValue = identifier || username;

if (!lookupValue || !password) {
return res.status(400).json({ success: false, message: 'Missing login details.' });
}

const user = findUserByIdentifier({ identifier: lookupValue, type }) ||
  users.find((u) => u.username.toLowerCase() === lookupValue.trim().toLowerCase());

if (!user) {
return res.status(404).json({ success: false, message: 'We couldn\'t find an account with those details. Double-check your username, email, or mobile number.' });
}

if (user.password !== password) {
return res.status(401).json({ success: false, message: 'Incorrect password. Please try again or use a different login method.' });
}

res.json({
success: true,
message: 'Login successful',
user: { username: user.username, role: user.role }
});
});

// Register
router.post('/register', (req, res) => {
const { username, password, email, mobile } = req.body || {};

if (!username || !password) {
return res.status(400).json({ success: false, message: 'Username and password are required.' });
}

if (users.find(u => u.username.toLowerCase() === username.trim().toLowerCase())) {
return res.status(400).json({ success: false, message: 'Username already exists. Try a different one.' });
}

if (email && users.find(u => u.email?.toLowerCase() === email.trim().toLowerCase())) {
return res.status(400).json({ success: false, message: 'That email is already linked to another account.' });
}

if (mobile && users.find(u => (u.mobile || '').replace(/\s+/g, '') === mobile.replace(/\s+/g, ''))) {
return res.status(400).json({ success: false, message: 'That mobile number is already linked to another account.' });
}

users.push({
  username: username.trim(),
  password,
  role: 'passenger',
  email: email?.trim() || null,
  mobile: mobile?.trim() || null
});

res.json({
success: true,
message: 'Registration successful'
});
});

// Google Sign-In (ID token verification)
router.post('/auth/google', async (req, res) => {
try {
const { credential } = req.body; // Google ID token
if (!credential) {
return res.status(400).json({ success: false, message: 'Missing Google credential' });
}


const ticket = await googleClient.verifyIdToken({
  idToken: credential,
  audience: GOOGLE_CLIENT_ID
});

const payload = ticket.getPayload();
const { sub: googleId, email, name, picture } = payload;

let user = users.find(u => u.googleId === googleId || u.username === email);
if (!user) {
  user = {
    username: email || `google_${googleId}`,
    name,
    picture,
    googleId,
    role: 'passenger', // default role
    provider: 'google'
  };
  users.push(user);
}

res.json({
  success: true,
  message: 'Google login successful',
  user: {
    username: user.username,
    role: user.role,
    name: user.name,
    picture: user.picture,
    provider: 'google'
  }
});
} catch (err) {
console.error('Google auth error:', err?.message || err);
res.status(401).json({ success: false, message: 'Invalid Google credential' });
}
});

// Add passenger to queue
router.post('/queue/add', (req, res) => {
const { name, flightNumber, seatPreference, accountUsername } = req.body || {};

if (!name || !name.trim()) {
  return res.status(400).json({ success: false, message: 'Passenger name is required.' });
}

if (!flightNumber || !flightNumber.trim()) {
  return res.status(400).json({ success: false, message: 'Flight number is required.' });
}

const passenger = {
  id: Date.now(),
  name: name.trim(),
  flightNumber: flightNumber.trim(),
  seatPreference: seatPreference || 'any',
  accountUsername: accountUsername ? accountUsername.trim() : null,
  timestamp: new Date().toISOString()
};

checkinQueue.enqueue(passenger);

res.json({
  success: true,
  message: 'Added to check-in queue',
  passenger,
  queueSize: checkinQueue.getSize()
});
});

// Process next passenger in queue
router.post('/queue/process', (req, res) => {
const passenger = checkinQueue.dequeue();

if (!passenger) {
return res.status(404).json({
success: false,
message: 'Queue is empty'
});
}

// Generate boarding pass
const boardingPass = {
  passId: 'BP' + Date.now(),
  passengerId: passenger.id,
  passengerName: passenger.name,
  flightNumber: passenger.flightNumber,
  seat: generateSeat(passenger.seatPreference),
  gate: 'A' + Math.floor(Math.random() * 20 + 1),
  boardingTime: new Date(Date.now() + 3600000).toISOString(),
  issuedAt: new Date().toISOString(),
  accountUsername: passenger.accountUsername || null
};

// Push to stack
boardingPassStack.push(boardingPass);

res.json({
success: true,
message: 'Passenger processed',
passenger,
boardingPass,
remainingQueue: checkinQueue.getSize()
});
});

// Get queue status
router.get('/queue/status', (req, res) => {
res.json({
success: true,
queueSize: checkinQueue.getSize(),
passengers: checkinQueue.getAllPassengers(),
nextPassenger: checkinQueue.peek()
});
});

// Undo last boarding pass (pop from stack)
router.post('/boarding-pass/undo', (req, res) => {
const boardingPass = boardingPassStack.pop();

if (!boardingPass) {
return res.status(404).json({
success: false,
message: 'No boarding passes to undo'
});
}

res.json({
success: true,
message: 'Boarding pass cancelled',
boardingPass
});
});

// Get all boarding passes
router.get('/boarding-pass/all', (req, res) => {
res.json({
success: true,
totalPasses: boardingPassStack.getSize(),
boardingPasses: boardingPassStack.toArray()
});
});

// Get recent boarding pass
router.get('/boarding-pass/recent', (req, res) => {
const recentPass = boardingPassStack.peek();

res.json({
success: true,
boardingPass: recentPass
});
});

router.get('/boarding-pass/recent-for-passenger', (req, res) => {
const { username, name } = req.query || {};

const identifiers = [username, name]
  .map((value) => (typeof value === 'string' ? value.trim().toLowerCase() : ''))
  .filter(Boolean);

if (!identifiers.length) {
  return res.status(400).json({ success: false, message: 'Passenger identifier is required.' });
}

const match = boardingPassStack.find((bp) => {
  const passName = (bp.passengerName || '').trim().toLowerCase();
  const passAccount = (bp.accountUsername || '').trim().toLowerCase();
  return identifiers.some((id) => id === passName || id === passAccount);
});

if (!match) {
  return res.json({ success: false, message: 'No boarding pass issued yet for this passenger.' });
}

return res.json({ success: true, boardingPass: match });
});

// Inspect stack state (peek + list)
router.get('/boarding-pass/stack/state', (req, res) => {
res.json({
success: true,
top: boardingPassStack.peek(),
total: boardingPassStack.getSize(),
stack: boardingPassStack.toArray()
});
});

router.get('/luggage/state', (req, res) => {
res.json({
success: true,
total: luggageStack.getSize(),
stack: luggageStack.toArray()
});
});

router.post('/luggage/add', (req, res) => {
const { tag, passengerName, passId } = req.body || {};

if (!tag || typeof tag !== 'string' || !tag.trim()) {
return res.status(400).json({ success: false, message: 'Bag tag is required.' });
}

const exists = luggageStack.find((bag) => bag.tag?.toLowerCase() === tag.trim().toLowerCase());
if (exists) {
return res.status(409).json({ success: false, message: 'Bag tag already present in stack.' });
}

const bag = {
tag: tag.trim(),
passengerName: passengerName || 'Unknown Passenger',
passId: passId || null,
addedAt: new Date().toISOString()
};

luggageStack.push(bag);

res.json({
success: true,
bag,
total: luggageStack.getSize(),
stack: luggageStack.toArray()
});
});

router.post('/luggage/pop', (req, res) => {
const bag = luggageStack.pop();
if (!bag) {
return res.status(404).json({ success: false, message: 'No bags in stack.' });
}

res.json({ success: true, bag, total: luggageStack.getSize(), stack: luggageStack.toArray() });
});

router.post('/luggage/reset', (req, res) => {
luggageStack.clear();
res.json({ success: true, total: 0, stack: [] });
});

// Helper function to generate seat
function generateSeat(preference) {
const rows = Math.floor(Math.random() * 30) + 1;
let seat;

if (preference === 'window') {
seat = ['A', 'F'][Math.floor(Math.random() * 2)];
} else if (preference === 'aisle') {
seat = ['C', 'D'][Math.floor(Math.random() * 2)];
} else {
seat = ['A', 'B', 'C', 'D', 'E', 'F'][Math.floor(Math.random() * 6)];
}

return rows + seat;
}

module.exports = router;