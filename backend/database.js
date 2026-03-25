const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'motostore.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error connecting to database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        // Enable foreign keys
        db.run('PRAGMA foreign_keys = ON;', (err) => {
            if (err) console.error("Pragma error:", err);
        });
        
        initializeDatabase();
    }
});

function initializeDatabase() {
    db.serialize(() => {
        // Create Motorcycles Table
        db.run(`CREATE TABLE IF NOT EXISTS Motorcycles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            brand TEXT NOT NULL,
            model TEXT NOT NULL,
            year INTEGER NOT NULL,
            price REAL NOT NULL,
            stock INTEGER NOT NULL,
            image_url TEXT
        )`);

        // Create Customers Table
        db.run(`CREATE TABLE IF NOT EXISTS Customers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            document TEXT UNIQUE NOT NULL,
            phone TEXT
        )`);

        // Create Sales Table
        db.run(`CREATE TABLE IF NOT EXISTS Sales (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            customer_id INTEGER NOT NULL,
            date DATETIME DEFAULT CURRENT_TIMESTAMP,
            total_amount REAL NOT NULL,
            FOREIGN KEY(customer_id) REFERENCES Customers(id)
        )`);

        // Create Sale Details Table
        db.run(`CREATE TABLE IF NOT EXISTS Sale_Details (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sale_id INTEGER NOT NULL,
            motorcycle_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL,
            unit_price REAL NOT NULL,
            FOREIGN KEY(sale_id) REFERENCES Sales(id),
            FOREIGN KEY(motorcycle_id) REFERENCES Motorcycles(id)
        )`);
    });
}

module.exports = db;
