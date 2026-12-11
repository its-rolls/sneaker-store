import { api } from "../api.js";
import {
    renderLayout,
    requireUser,
    escapeHtml,
    money,
    formatDate,
    statusBadge,
    toast,
    showErrors,
    setBusy
} from "../ui.js";

// The same rules the server uses, so the menu only offers valid moves.
const NEXT_STATUS = {
    pending: ["processing", "cancelled"],
    processing: ["shipped", "cancelled"],
    shipped: ["delivered"],
    delivered: [],
    cancelled: []
};

const loaded = {};

function showTab(name) {
    document.querySelectorAll(".tab").forEach((tab) => {
        tab.classList.toggle("active", tab.dataset.tab === name);
    });
    document.querySelectorAll("[data-panel]").forEach((panel) => {
        panel.hidden = panel.dataset.panel !== name;
    });

    if (!loaded[name]) {
        loaded[name] = true;
        loaders[name]();
    }
}

/* Dashboard */

async function loadDashboard() {
    const stats = await api("/admin/stats");

    document.getElementById("stats").innerHTML = `
        <div class="stat"><span class="muted">Revenue</span><strong>${money(stats.revenue)}</strong></div>
        <div class="stat"><span class="muted">Orders</span><strong>${stats.orderCount}</strong></div>
        <div class="stat"><span class="muted">Average order</span><strong>${money(stats.averageOrder)}</strong></div>
        <div class="stat"><span class="muted">Customers</span><strong>${stats.customerCount}</strong></div>
    `;

    const highest = Math.max(...stats.salesByDay.map((day) => day.total), 1);
    document.getElementById("chart").innerHTML = stats.salesByDay.map((day) => `
        <div style="height: ${(day.total / highest) * 100}%" title="${day.date}: ${money(day.total)}"></div>
    `).join("");

    document.getElementById("topProducts").innerHTML = stats.topProducts.map((product) => `
        <div class="summary-row">
            <span>${escapeHtml(product.emoji)} ${escapeHtml(product.name)}</span>
            <span class="muted">${product.sold} sold</span>
        </div>
    `).join("");

    document.getElementById("lowStock").innerHTML = stats.lowStock.length
        ? stats.lowStock.map((product) => `
            <div class="summary-row">
                <span>${escapeHtml(product.emoji)} ${escapeHtml(product.name)}</span>
                <span class="${product.stock === 0 ? "status cancelled" : "status pending"}">${product.stock} left</span>
            </div>
        `).join("")
        : `<p class="muted">Everything is well stocked.</p>`;
}

/* Orders */

function statusMenu(order) {
    const options = NEXT_STATUS[order.status];
    if (options.length === 0) return `<span class="muted">Done</span>`;

    return `
        <select data-order="${order.id}">
            <option value="">Choose...</option>
            ${options.map((status) => `<option value="${status}">${status}</option>`).join("")}
        </select>
    `;
}

async function loadOrders() {
    const search = document.getElementById("orderSearch").value.trim();
    const status = document.getElementById("orderStatus").value;
    const query = new URLSearchParams({ search, status, limit: 100 });
    const { orders } = await api("/orders?" + query);

    document.getElementById("ordersTable").innerHTML = orders.length
        ? orders.map((order) => `
            <tr>
                <td><a href="/order?id=${order.id}"><strong>${escapeHtml(order.number)}</strong></a></td>
                <td>${escapeHtml(order.customerName)}<br><span class="muted">${escapeHtml(order.customerEmail)}</span></td>
                <td>${formatDate(order.createdAt)}</td>
                <td>${money(order.total)}</td>
                <td><button class="link-btn" data-paid="${order.id}">${order.paid ? "Yes" : "No"}</button></td>
                <td>${statusBadge(order.status)}</td>
                <td>${statusMenu(order)}</td>
            </tr>
        `).join("")
        : `<tr><td colspan="7" class="muted">No orders found.</td></tr>`;
}

let searchTimer;
document.getElementById("orderSearch").addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadOrders, 300);
});

document.getElementById("orderStatus").addEventListener("change", loadOrders);

document.getElementById("ordersTable").addEventListener("change", async (event) => {
    const id = event.target.dataset.order;
    const status = event.target.value;
    if (!id || !status) return;

    try {
        await api(`/orders/${id}/status`, { method: "PATCH", body: { status } });
        toast(`Order marked as ${status}.`);
        loaded.dashboard = false;
        loadOrders();
    } catch (error) {
        toast(error.message, "error");
    }
});

document.getElementById("ordersTable").addEventListener("click", async (event) => {
    const id = event.target.dataset.paid;
    if (!id) return;

    try {
        await api(`/orders/${id}/paid`, { method: "PATCH" });
        loadOrders();
    } catch (error) {
        toast(error.message, "error");
    }
});

/* Products */

async function loadProducts() {
    const { products } = await api("/products?limit=100&sort=newest");

    document.getElementById("productsTable").innerHTML = products.map((product) => `
        <tr data-id="${product.id}">
            <td>${escapeHtml(product.emoji)}</td>
            <td><a href="/product?slug=${encodeURIComponent(product.slug)}">${escapeHtml(product.name)}</a><br><span class="muted">${escapeHtml(product.brand)}</span></td>
            <td><input type="number" step="0.01" name="price" value="${product.price}"></td>
            <td><input type="number" name="stock" value="${product.stock}"></td>
            <td>${product.sold}</td>
            <td><input type="checkbox" name="featured" ${product.featured ? "checked" : ""}></td>
            <td>
                <button class="btn small" data-action="save">Save</button>
                <button class="link-btn" data-action="delete">Delete</button>
            </td>
        </tr>
    `).join("");
}

document.getElementById("productsTable").addEventListener("click", async (event) => {
    const action = event.target.dataset.action;
    if (!action) return;

    const row = event.target.closest("tr");
    const id = row.dataset.id;

    try {
        if (action === "save") {
            await api(`/products/${id}`, {
                method: "PATCH",
                body: {
                    price: row.querySelector("[name=price]").value,
                    stock: row.querySelector("[name=stock]").value,
                    featured: row.querySelector("[name=featured]").checked
                }
            });
            toast("Product saved.");
        }

        if (action === "delete") {
            if (!confirm("Delete this product? This cannot be undone.")) return;
            await api(`/products/${id}`, { method: "DELETE" });
            row.remove();
            toast("Product deleted.");
        }

        loaded.dashboard = false;
    } catch (error) {
        toast(error.message, "error");
    }
});

document.getElementById("productForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector("button");
    const body = Object.fromEntries(new FormData(form));

    body.sizes = body.sizes
        .split(",")
        .map((size) => size.trim())
        .filter(Boolean);

    setBusy(button, true, "Adding...");
    try {
        await api("/products", { method: "POST", body });
        toast("Product added to the shop.");
        form.reset();
        loadProducts();
    } catch (error) {
        showErrors(form, error);
    } finally {
        setBusy(button, false);
    }
});

/* Start */

const loaders = {
    dashboard: loadDashboard,
    orders: loadOrders,
    products: loadProducts
};

document.querySelector(".tabs").addEventListener("click", (event) => {
    const tab = event.target.dataset.tab;
    if (tab) showTab(tab);
});

async function start() {
    renderLayout();
    const user = await requireUser();
    if (!user) return;

    if (user.role !== "admin") {
        document.querySelector("main").innerHTML = `<div class="empty">This page is for store admins only.</div>`;
        return;
    }

    showTab("dashboard");
}

start();
