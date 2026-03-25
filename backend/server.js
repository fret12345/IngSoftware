const express = require('express');
const cors = require('cors');
const db = require('./database');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// =======================
// MOTORCYCLES ENDPOINTS
// =======================

app.get('/api/motorcycles', (req, res) => {
    db.all("SELECT * FROM Motorcycles", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/motorcycles/:id', (req, res) => {
    const { id } = req.params;
    db.get("SELECT * FROM Motorcycles WHERE id = ?", [id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: "Motorcycle not found" });
        res.json(row);
    });
});

app.post('/api/motorcycles', (req, res) => {
    const { brand, model, year, price, stock, image_url } = req.body;
    db.run(
        "INSERT INTO Motorcycles (brand, model, year, price, stock, image_url) VALUES (?, ?, ?, ?, ?, ?)",
        [brand, model, year, price, stock, image_url],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(201).json({ id: this.lastID, brand, model, year, price, stock, image_url });
        }
    );
});

app.put('/api/motorcycles/:id', (req, res) => {
    const { id } = req.params;
    const { brand, model, year, price, stock, image_url } = req.body;
    db.run(
        "UPDATE Motorcycles SET brand = ?, model = ?, year = ?, price = ?, stock = ?, image_url = ? WHERE id = ?",
        [brand, model, year, price, stock, image_url, id],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            if (this.changes === 0) return res.status(404).json({ error: "Motorcycle not found" });
            res.json({ message: "Motorcycle updated successfully" });
        }
    );
});

app.delete('/api/motorcycles/:id', (req, res) => {
    const { id } = req.params;
    db.run("DELETE FROM Motorcycles WHERE id = ?", [id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ error: "Motorcycle not found" });
        res.json({ message: "Motorcycle deleted successfully" });
    });
});

// =======================
// SALES ENDPOINTS
// =======================

app.post('/api/sales', (req, res) => {
    const { customer_name, customer_document, customer_phone, items } = req.body;
    
    if (!items || items.length === 0) {
        return res.status(400).json({ error: "No items in the sale." });
    }

    db.serialize(() => {
        db.run("BEGIN TRANSACTION");

        db.get("SELECT id FROM Customers WHERE document = ?", [customer_document], (err, row) => {
            if (err) { db.run("ROLLBACK"); return res.status(500).json({ error: err.message }); }
            
            let customerId;
            if (row) {
                customerId = row.id;
                processSale(customerId);
            } else {
                db.run("INSERT INTO Customers (name, document, phone) VALUES (?, ?, ?)", 
                    [customer_name, customer_document, customer_phone], 
                    function(err) {
                        if (err) { db.run("ROLLBACK"); return res.status(500).json({ error: err.message }); }
                        customerId = this.lastID;
                        processSale(customerId);
                });
            }

            function processSale(custId) {
                let totalAmount = 0;
                let itemsProcessed = 0;
                let saleId;

                db.run("INSERT INTO Sales (customer_id, total_amount) VALUES (?, 0)", [custId], function(err) {
                    if (err) { db.run("ROLLBACK"); return res.status(500).json({ error: err.message }); }
                    saleId = this.lastID;

                    let hasError = false;
                    
                    items.forEach(item => {
                        db.get("SELECT price, stock FROM Motorcycles WHERE id = ?", [item.motorcycle_id], (err, moto) => {
                            if (err || !moto || moto.stock < item.quantity) {
                                hasError = true;
                                db.run("ROLLBACK");
                                return res.status(400).json({ error: "Invalid item or insufficient stock" });
                            }
                            
                            const subtotal = moto.price * item.quantity;
                            totalAmount += subtotal;
                            
                            db.run("INSERT INTO Sale_Details (sale_id, motorcycle_id, quantity, unit_price) VALUES (?, ?, ?, ?)",
                                [saleId, item.motorcycle_id, item.quantity, moto.price], function(err) {
                                    if (err) { hasError = true; db.run("ROLLBACK"); return res.status(500).json({ error: err.message }); }
                                }
                            );

                            db.run("UPDATE Motorcycles SET stock = stock - ? WHERE id = ?",
                                [item.quantity, item.motorcycle_id], function(err) {
                                    if (err) { hasError = true; db.run("ROLLBACK"); return res.status(500).json({ error: err.message }); }
                                    
                                    itemsProcessed++;
                                    if (itemsProcessed === items.length && !hasError) {
                                        db.run("UPDATE Sales SET total_amount = ? WHERE id = ?", [totalAmount, saleId], function(err) {
                                            if (err) { db.run("ROLLBACK"); return res.status(500).json({ error: err.message }); }
                                            db.run("COMMIT");
                                            res.status(201).json({ message: "Sale processed successfully", saleId, totalAmount });
                                        });
                                    }
                                }
                            );
                        });
                    });
                });
            }
        });
    });
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
