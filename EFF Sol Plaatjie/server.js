require('dotenv').config();
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const app = express();

// Middleware
app.use(express.json());

// CORS Configuration (Crucial for Netlify <-> Render communication)
// Replace 'https://your-netlify-site-name.netlify.app' with your actual Netlify URL after deployment
app.use(cors({
    origin: '*', // For development. Lock this down to your Netlify URL in production!
    methods: ['GET', 'POST']
}));

// Database Connection
const connection = mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: {
        rejectUnauthorized: true // TiDB requires secure connection
    }
});

connection.connect(err => {
    if (err) {
        console.error('Database connection failed: ' + err.stack);
        return;
    }
    console.log('Connected to TiDB.');
});

// --- API Endpoints ---

// 1. Get All Pages (for Menu)
app.get('/api/pages', (req, res) => {
    connection.query('SELECT slug, title FROM website_pages', (err, results) => {
        if (err) return res.status(500).json(err);
        res.json(results);
    });
});

// 2. Get Single Page Content
app.get('/api/pages/:slug', (req, res) => {
    connection.query('SELECT * FROM website_pages WHERE slug = ?', [req.params.slug], (err, results) => {
        if (err) return res.status(500).json(err);
        res.json(results[0]);
    });
});

// 3. Admin: Add/Update Page
app.post('/api/admin/pages', (req, res) => {
    const { slug, title, content } = req.body;
    // Simple UPSERT (Insert or Update if exists)
    const query = `
        INSERT INTO website_pages (slug, title, content) 
        VALUES (?, ?, ?) 
        ON DUPLICATE KEY UPDATE title=?, content=?`;
    
    connection.query(query, [slug, title, content, title, content], (err, result) => {
        if (err) return res.status(500).json(err);
        res.json({ message: 'Page saved successfully' });
    });
});

// 4. Submit Issue & Generate Ref No
app.post('/api/submit', (req, res) => {
    const { type, name, email, message } = req.body;
    
    // Generate Reference Number: e.g., COMP-17182939
    const prefix = type.substring(0, 4).toUpperCase();
    const uniqueId = Date.now().toString().slice(-6);
    const refNo = `${prefix}-${uniqueId}`;

    const query = 'INSERT INTO submissions (ref_no, type, name, email, message) VALUES (?, ?, ?, ?, ?)';
    
    connection.query(query, [refNo, type, name, email, message], (err, result) => {
        if (err) return res.status(500).json(err);
        // Return the Reference Number to the frontend so it can be sent in the email
        res.json({ success: true, ref_no: refNo });
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));