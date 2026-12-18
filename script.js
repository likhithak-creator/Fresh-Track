// FRESHTRACK - FOOD WASTE MANAGEMENT SYSTEM

let foodItems = JSON.parse(
    localStorage.getItem("freshtrackItems") || "[]"
);

// SAVE FOOD DATA
function saveItems() {
    localStorage.setItem(
        "freshtrackItems",
        JSON.stringify(foodItems)
    );
}

// CALCULATE EXPIRY DAYS
function daysLeft(date) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const expiry = new Date(date + "T00:00:00");

    return Math.round(
        (expiry - today) / 86400000
    );
}

// CHECK FOOD STATUS
function getStatus(item) {
    const days = daysLeft(item.expiryDate);

    if (days < 0) return "Expired";
    if (days <= item.reminderDays) return "Near Expiry";

    return "Fresh";
}

// PREVENT HTML INJECTION
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// ADD FOOD PRODUCT
document.getElementById("foodForm").addEventListener("submit", function(e) {
    e.preventDefault();

    const item = {
        id: Date.now().toString(),
        name: document.getElementById("foodName").value.trim(),
        category: document.getElementById("category").value,
        quantity: Number(document.getElementById("quantity").value),
        expiryDate: document.getElementById("expiryDate").value,
        reminderDays: Number(document.getElementById("reminderDays").value)
    };

    if (!item.name || !item.expiryDate ||
        item.quantity < 1 || item.reminderDays < 0) {
        alert("Please enter valid details.");
        return;
    }

    foodItems.push(item);
    saveItems();

    this.reset();

    document.getElementById("quantity").value = 1;
    document.getElementById("reminderDays").value = 3;

    renderWebsite();
    checkNotifications();

    alert("Food product added successfully!");
});

// DISPLAY FOOD INVENTORY
function renderInventory() {
    const list = document.getElementById("foodList");
    const search = document.getElementById("search").value.toLowerCase();

    const filtered = foodItems.filter(item =>
        item.name.toLowerCase().includes(search)
    );

    if (filtered.length === 0) {
        list.innerHTML = "<p>No food products found.</p>";
        return;
    }

    list.innerHTML = filtered.map(item => {
        const status = getStatus(item);
        const days = daysLeft(item.expiryDate);

        const className =
            status === "Fresh" ? "" :
            status === "Expired" ? "expired" : "near";

        const message =
            days < 0 ? "Expired " + Math.abs(days) + " day(s) ago" :
            days === 0 ? "Expires today" :
            days + " day(s) remaining";

        return `
            <div class="food-item ${className}">
                <h3>${escapeHTML(item.name)}</h3>
                <p>Category: ${escapeHTML(item.category)}</p>
                <p>Quantity: ${item.quantity}</p>
                <p>Expiry: ${escapeHTML(item.expiryDate)}</p>
                <p class="status">${status}</p>
                <p>${message}</p>
                <button class="delete"
                    onclick="deleteFood('${item.id}')">
                    Delete
                </button>
            </div>
        `;
    }).join("");
}

// UPDATE DASHBOARD
function renderDashboard() {
    const fresh = foodItems.filter(
        i => getStatus(i) === "Fresh"
    ).length;

    const near = foodItems.filter(
        i => getStatus(i) === "Near Expiry"
    ).length;

    const expired = foodItems.filter(
        i => getStatus(i) === "Expired"
    ).length;

    document.getElementById("total").textContent = foodItems.length;
    document.getElementById("fresh").textContent = fresh;
    document.getElementById("near").textContent = near;
    document.getElementById("expired").textContent = expired;

    const reminders = foodItems
        .filter(i => getStatus(i) !== "Fresh")
        .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

    document.getElementById("reminders").innerHTML =
        reminders.length
        ? reminders.map(i => {
            const days = daysLeft(i.expiryDate);

            return `<li>${escapeHTML(i.name)} - ${
                days < 0 ? "Expired" :
                days === 0 ? "Expires today" :
                "Expires in " + days + " day(s)"
            }</li>`;
        }).join("")
        : "<li>All food items are fresh!</li>";

    const useFirst = foodItems
        .filter(i => daysLeft(i.expiryDate) >= 0)
        .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

    document.getElementById("useFirst").innerHTML =
        useFirst.length
        ? useFirst.slice(0, 5).map(i =>
            `<li>${escapeHTML(i.name)} - ${daysLeft(i.expiryDate)} day(s) left</li>`
        ).join("")
        : "<li>No items available.</li>";
}

// DELETE FOOD
function deleteFood(id) {
    foodItems = foodItems.filter(item => item.id !== id);

    saveItems();
    renderWebsite();
}

// SEARCH FOOD
document.getElementById("search").addEventListener(
    "input",
    renderInventory
);

// ENABLE BROWSER NOTIFICATIONS
document.getElementById("enableNotifications").addEventListener(
    "click",
    async function() {

        if (!("Notification" in window)) {
            document.getElementById("permissionStatus").textContent =
                "Browser notifications are not supported.";
            return;
        }

        const permission = await Notification.requestPermission();

        if (permission === "granted") {
            document.getElementById("permissionStatus").textContent =
                "Notifications enabled successfully!";

            checkNotifications();
        } else {
            document.getElementById("permissionStatus").textContent =
                "Please allow notifications in browser settings.";
        }
    }
);

// AUTOMATIC EXPIRY NOTIFICATIONS
function checkNotifications() {
    if (!("Notification" in window) ||
        Notification.permission !== "granted") return;

    const notified = JSON.parse(
        localStorage.getItem("freshtrackNotified") || "{}"
    );

    const today = new Date().toLocaleDateString("en-CA");

    foodItems.forEach(item => {
        const days = daysLeft(item.expiryDate);

        if (days >= 0 && days <= item.reminderDays) {
            const key = item.id + "_" + today;

            if (!notified[key]) {
                new Notification("FreshTrack - Expiry Alert", {
                    body: item.name +
                        (days === 0
                            ? " expires today!"
                            : " expires in " + days + " day(s)!"),
                    tag: key
                });

                notified[key] = true;
            }
        }
    });

    localStorage.setItem(
        "freshtrackNotified",
        JSON.stringify(notified)
    );
}

// UPDATE WEBSITE
function renderWebsite() {
    renderDashboard();
    renderInventory();
}

// INITIALIZE WEBSITE
renderWebsite();
checkNotifications();

// CHECK EVERY HOUR WHILE WEBSITE IS OPEN
setInterval(checkNotifications, 60 * 60 * 1000);

// UPDATE WHEN USER RETURNS TO WEBSITE
document.addEventListener("visibilitychange", function() {
    if (!document.hidden) {
        renderWebsite();
        checkNotifications();
    }
});