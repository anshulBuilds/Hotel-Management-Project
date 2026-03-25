// ================= ADD BOOKING =================
function addBooking() {
  const name = document.getElementById("name").value.trim();
  // const room = parseInt(document.getElementById("room").value);
  const roomInput = document.getElementById("room").value.trim();
  const phone = document.getElementById("phone").value.trim();
  const address = document.getElementById("address").value.trim();
  const idproof = document.getElementById("idproof").value.trim();
  const checkout = document.getElementById("checkout").value;

  if (!name || !roomInput || !checkout || !phone || !address || !idproof) {
    alert("❌ Please fill all fields!");
    return;
  }

  const room = parseInt(roomInput);
  if(isNaN(room) || room <= 0){
    alert("❌ Invalid room number");
    return;
  }

  if(phone.length < 10){
    alert("❌ Invalid phone number");
    return;
  }

  fetch("http://localhost:3000/add-booking", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      name,
      phone,
      address,
      idproof,
      room_id: room,
      checkout
    })
  })
  .then(res => res.text())
  .then(data => {
    alert(data);
    location.reload();
  })
  .catch(err => {
    console.error(err);
    alert("❌ Server error");
  });
}


// ================= LOAD BOOKINGS =================
function loadBookings() {
  const table = document.getElementById("bookingTable");
  if (!table) return;

  fetch("http://localhost:3000/bookings")
    .then(res => res.json())
    .then(data => {
      table.innerHTML = "";

      data.forEach(b => {
        table.innerHTML += `
          <tr>
            <td>${b.name}</td>
            <td>${b.room_id}</td>
            <td>
              ${new Date(b.check_in).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata"
              })}
            </td>
            <td>
              ${
                b.checkout_time
                  ? new Date(b.checkout_time).toLocaleString("en-IN", {
                      timeZone: "Asia/Kolkata"
                    })
                  : "Not Checked-Out"
              }
            </td>
          </tr>
        `;
      });
    })
    .catch(err => console.error(err));
}


// ================= DASHBOARD =================
function loadDashboard() {
  if (!document.getElementById("totalBookings")) return;

  fetch("http://localhost:3000/dashboard")
    .then(res => res.json())
    .then(data => {
      document.getElementById("totalBookings").innerText = data.bookings;
      document.getElementById("availableRooms").innerText = data.rooms;
      document.getElementById("revenue").innerText = "₹" + data.revenue;
      document.getElementById("staff").innerText = data.staff;
    })
    .catch(err => console.error(err));
}


// ================= RECENT BOOKINGS =================
function loadRecentBookings() {
  const table = document.getElementById("recentBookings");
  if (!table) return;

  fetch("http://localhost:3000/bookings")
    .then(res => res.json())
    .then(data => {
      table.innerHTML = "";

      data.slice(0, 5).forEach(b => {
        const statusClass = b.status === "Checked-Out" ? "checkout" : "active";

        const btn =
          b.status === "Checked-In"
            ? `<button onclick="checkout(${b.room_id})">Checkout</button>`
            : `<button disabled>Done</button>`;

        table.innerHTML += `
          <tr>
            <td>${b.name}</td>
            <td>${b.room_id}</td>
            <td><span class="status ${statusClass}">${b.status}</span></td>
            <td>₹${b.total_amount || 0}</td>
            <td>${btn}</td>
          </tr>
        `;
      });
    })
    .catch(err => console.error(err));
}


// ================= CHECKOUT =================
function checkout(roomId) {
  fetch("http://localhost:3000/checkout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ room_id: roomId })
  })
  .then(res => res.json())
  .then(data => {

    // 🔥 SAFE CHECK
    if (!data || data.totalBill === undefined) {
      alert("❌ Checkout failed or no data received");
      return;
    }

    alert(
`✅ Checkout Done
⏱ Hours: ${data.hoursStayed}
🏨 Room: ₹${data.roomCharges}
🍔 Food: ₹${data.foodCharges}
💰 Total: ₹${data.totalBill}`
    );

    location.reload();
  })
  .catch(err => {
    console.error(err);
    alert("❌ Checkout error");
  });
}


// ================= LOAD ROOMS =================
function loadRooms() {
  const container = document.getElementById("roomsContainer");
  if (!container) return;

  fetch("http://localhost:3000/rooms")
    .then(res => res.json())
    .then(data => {
      container.innerHTML = "";

      data.forEach(room => {
        let statusClass = room.status === "Available" ? "available" : "occupied";
        let statusText = room.status === "Available" ? "Ready ✅" : "Occupied ❌";

        container.innerHTML += `
          <div class="room ${statusClass}">
            <h4>Room ${room.room_id}</h4>
            <p>Status: ${statusText}</p>
          </div>
        `;
      });
    })
    .catch(err => console.error(err));
}


// ================= LOAD SERVICES =================
function loadServices() {
  const container = document.getElementById("servicesContainer");
  const dashboardBox = document.getElementById("pendingServices");

  fetch("http://localhost:3000/services")
    .then(res => res.json())
    .then(data => {

      if (container) {
        container.innerHTML = "";
        data.forEach(s => {
          container.innerHTML += `
            <div class="services-card">
              <h3>Room ${s.room_id}</h3>
              <p>${s.service_name} (${s.quantity})</p>
              <span class="badge preparing">Pending</span>
            </div>
          `;
        });
      }

      if (dashboardBox) {
        dashboardBox.innerHTML = "";
        data.forEach(s => {
          dashboardBox.innerHTML += `
            <div class="service preparing">
              🍽 Room ${s.room_id} - ${s.service_name} (${s.quantity})
            </div>
          `;
        });
      }
    })
    .catch(err => console.error(err));
}


// ================= ADD SERVICE =================
function addService() {
  const room_id = document.getElementById("serviceRoom").value.trim();
  const service_name = document.getElementById("serviceName").value;
  const quantity = parseInt(document.getElementById("quantity").value) || 1;
  
  if(quantity <= 0){
    alert("❌ Invalid Quantity");
    return;
  }

  if (!room_id || !service_name) {
    alert("❌ Fill all fields");
    return;
  }

  fetch("http://localhost:3000/add-service", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      room_id,
      service_name,
      quantity
    })
  })
  .then(res => res.text())
  .then(data => {
    alert(data);
    location.reload();
  })
  .catch(err => {
    console.error(err);
    alert("❌ Service error");
  });
}
function loadAvailableRooms(){
  const dropdown = document.getElementById("room");
  if(!dropdown) return;

  fetch("http://localhost:3000/available-rooms")
  .then(res => res.json())
  .then(data => {
    dropdown.innerHTML = "option value=''> Select Room</option>";

    data.forEach(room =>{
      dropdown.innerHTML += `<option value="${room.room_id}">${room.room_id}</option>`;
    });
  })
  .catch(err => console.error(err));
}

function loadGuests() {
  const table = document.getElementById("guestTable");
  if (!table) return;

  fetch("http://localhost:3000/guests")
    .then(res => res.json())
    .then(data => {
      console.log("Guests Data:", data); // 🔥 DEBUG

      table.innerHTML = "";

      data.forEach(g => {
        table.innerHTML += `
          <tr>
            <td>${g.name}</td>
            <td>${g.phone}</td>
            <td>${g.id_proof}</td>
            <td>${g.status}</td>
          </tr>
        `;
      });
    })
    .catch(err => console.error(err));
}


// ================= INIT =================
window.onload = function () {
  loadDashboard();
  loadBookings();
  loadRecentBookings();
  loadRooms();
  loadServices();
  loadGuests();
};