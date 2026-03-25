const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const db = require("./db");

const app = express();
app.use(cors());
app.use(bodyParser.json());

console.log("🚀 Server running...");


/* ================== ADD BOOKING ================== */
app.post("/add-booking", (req, res) => {
  const { name, phone, address, idproof, room_id, checkout } = req.body;

  const checkin = new Date(); // ✅ FIXED

  if (!name || !room_id || !checkout || !phone || !address || !idproof) {
    return res.send("❌ Missing fields");
  }

  db.query(
    "INSERT INTO Customer (name, phone, address, id_proof) VALUES (?, ?, ?, ?)",
    [name, phone, address, idproof],
    (err, result) => {
      if (err) return res.send(err);

      const customer_id = result.insertId;

      db.query(
        "SELECT status FROM Room WHERE room_id=?",
        [room_id],
        (err2, roomResult) => {
          if (err2) return res.send(err2);

          if (roomResult.length === 0) {
            return res.send("❌ Invalid Room Number");
          }

          if (roomResult[0].status === "Occupied") {
            return res.send("❌ Room already occupied");
          }

          db.query(
            "INSERT INTO Booking (customer_id, room_id, check_in, check_out, status) VALUES (?, ?, ?, ?, 'Checked-In')",
            [customer_id, room_id, checkin, checkout],
            (err3) => {
              if (err3) return res.send(err3);

              db.query(
                "UPDATE Room SET status='Occupied' WHERE room_id=?",
                [room_id]
              );

              res.send("✅ Booking Added Successfully");
            }
          );
        }
      );
    }
  );
});


/* ================== BOOKINGS ================== */
app.get("/bookings", (req, res) => {
  const query = `
    SELECT 
      Customer.name,
      Room.room_id,
      Booking.check_in,
      Booking.check_out,
      Booking.checkout_time,
      Booking.status,
      IFNULL(Bill.total_amount, 0) AS total_amount
    FROM Booking
    JOIN Customer ON Booking.customer_id = Customer.customer_id
    JOIN Room ON Booking.room_id = Room.room_id
    LEFT JOIN Bill ON Booking.booking_id = Bill.booking_id
    ORDER BY Booking.booking_id DESC
  `;

  db.query(query, (err, result) => {
    if (err) return res.send(err);
    res.json(result);
  });
});


/* ================== ROOMS ================== */
app.get("/rooms", (req, res) => {
  db.query("SELECT * FROM Room", (err, result) => {
    if (err) return res.send(err);
    res.json(result);
  });
});


/* ================== DASHBOARD ================== */
app.get("/dashboard", (req, res) => {
  const stats = {};

  db.query("SELECT COUNT(*) AS totalBookings FROM Booking", (err, r1) => {
    stats.bookings = r1[0].totalBookings;

    db.query(
      "SELECT COUNT(*) AS availableRooms FROM Room WHERE status='Available'",
      (err, r2) => {
        stats.rooms = r2[0].availableRooms;

        db.query(
          "SELECT SUM(total_amount) AS revenue FROM Bill",
          (err, r3) => {
            stats.revenue = r3[0].revenue || 0;

            db.query(
              "SELECT COUNT(*) AS staff FROM Employee",
              (err, r4) => {
                stats.staff = r4[0].staff;
                res.json(stats);
              }
            );
          }
        );
      }
    );
  });
});


/* ================== SERVICES ================== */

// GET SERVICES
app.get("/services", (req, res) => {
  const query = `
    SELECT 
      r.room_id,
      s.service_name,
      o.quantity
    FROM Orders o
    JOIN Service s ON o.service_id = s.service_id
    JOIN Booking b ON o.booking_id = b.booking_id
    JOIN Room r ON b.room_id = r.room_id
    WHERE b.status = 'Checked-In'
  `;

  db.query(query, (err, result) => {
    if (err) return res.send(err);
    res.json(result);
  });
});

// ADD SERVICE
app.post("/add-service", (req, res) => {
  const { room_id, service_name, quantity } = req.body;

  if (!room_id || !service_name) {
    return res.send("❌ Missing fields");
  }

  const qty = quantity || 1;

  db.query(
    "SELECT booking_id, customer_id FROM Booking WHERE room_id=? AND status='Checked-In'",
    [room_id],
    (err, result) => {
      if (err) return res.send(err);
      if (result.length === 0) return res.send("❌ No active booking");

      const booking_id = result[0].booking_id;
      const customer_id = result[0].customer_id;

      db.query(
        "SELECT service_id FROM Service WHERE service_name=?",
        [service_name],
        (err2, r2) => {
          if (err2) return res.send(err2);
          if (r2.length === 0) return res.send("❌ Service not found");

          const service_id = r2[0].service_id;

          db.query(
            "INSERT INTO Orders (customer_id, quantity, booking_id, service_id) VALUES (?, ?, ?, ?)",
            [customer_id, qty, booking_id, service_id],
            (err3) => {
              if (err3) return res.send(err3);
              res.send("✅ Service Added");
            }
          );
        }
      );
    }
  );
});


/* ================== GUESTS ================== */
app.get("/guests", (req, res) => {
  const query = `
    SELECT 
      Customer.name,
      Customer.phone,
      Customer.id_proof,
      Booking.status
    FROM Customer
    JOIN Booking ON Customer.customer_id = Booking.customer_id
  `;

  db.query(query, (err, result) => {
    if (err) return res.send(err);
    res.json(result);
  });
});


/* ================== CHECKOUT ================== */
app.post("/checkout", (req, res) => {
  const { room_id } = req.body;

  db.query(
    "SELECT booking_id, check_in FROM Booking WHERE room_id=? AND status='Checked-In'",
    [room_id],
    (err, result) => {
      if (err) return res.send(err);
      if (result.length === 0) return res.send("❌ No booking found");

      const booking_id = result[0].booking_id;

      const checkin = new Date(result[0].check_in);
      const checkoutTime = new Date();

      // 🔥 SAFE HOURS
      let hours = Math.ceil((checkoutTime - checkin) / (1000 * 60 * 60));
      if (hours <= 0) hours = 1;
      if (hours > 24) hours = 24;
      const days = Math.ceil(hours/24);

      // ROOM PRICE FROM CATEGORY
      db.query(
        `
        SELECT rc.price_per_day 
        FROM Room r
        JOIN Room_Category rc ON r.category_id = rc.category_id
        WHERE r.room_id=?
        `,
        [room_id],
        (err2, roomResult) => {
          if (err2) return res.send(err2);

          const price = roomResult[0]?.price_per_day || 1000;
          const roomCharges = days * price;

          // SERVICE CHARGES
          db.query(
            `
            SELECT SUM(o.quantity * s.price) AS total
            FROM Orders o
            JOIN Service s ON o.service_id = s.service_id
            WHERE o.booking_id=?
            `,
            [booking_id],
            (err3, foodResult) => {
              if (err3) return res.send(err3);

              const foodCharges = Number(foodResult[0]?.total || 0);
              const total = roomCharges + foodCharges;

              db.query(
                `
                INSERT INTO Bill (booking_id, room_charges, food_charges, total_amount)
                VALUES (?, ?, ?, ?)
                `,
                [booking_id, roomCharges, foodCharges, total],
                (err4) => {
                  if (err4) return res.send(err4);

                  db.query(
                    "UPDATE Booking SET status='Checked-Out', checkout_time=NOW() WHERE booking_id=?",
                    [booking_id]
                  );

                  db.query(
                    "UPDATE Room SET status='Available' WHERE room_id=?",
                    [room_id]
                  );

                  res.json({
                    hoursStayed: hours,
                    roomCharges,
                    foodCharges,
                    totalBill: total
                  });
                }
              );
            }
          );
        }
      );
    }
  );
});


/* ================== START ================== */
app.listen(3000, () => {
  console.log("✅ Server running on http://localhost:3000");
});