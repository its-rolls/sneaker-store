import { api } from "../api.js";
import {
    renderLayout,
    requireUser,
    productCard,
    escapeHtml,
    money,
    formatDate,
    statusBadge,
    toast,
    showErrors,
    setBusy
} from "../ui.js";

function showTab(name) {
    document.querySelectorAll(".tab").forEach((tab) => {
        tab.classList.toggle("active", tab.dataset.tab === name);
    });
    document.querySelectorAll("[data-panel]").forEach((panel) => {
        panel.hidden = panel.dataset.panel !== name;
    });
    history.replaceState(null, "", "#" + name);
}

async function loadOrders() {
    const container = document.getElementById("orders");
    const { orders } = await api("/orders/mine");

    if (orders.length === 0) {
        container.innerHTML = `<div class="empty">You have no orders yet. <a href="/shop"><u>Find your next pair</u></a>.</div>`;
        return;
    }

    container.innerHTML = orders.map((order) => `
        <a class="order-card" href="/order?id=${order.id}">
            <div>
                <strong>${escapeHtml(order.number)}</strong>
                <p class="muted">${formatDate(order.createdAt)} · ${order.itemCount} ${order.itemCount === 1 ? "item" : "items"}</p>
                <p>${order.items.map((item) => escapeHtml(item.emoji)).join(" ")}</p>
            </div>
            <div>
                ${statusBadge(order.status)}
                <p class="price">${money(order.total)}</p>
            </div>
        </a>
    `).join("");
}

async function loadWishlist() {
    const grid = document.getElementById("wishlist");
    const { products } = await api("/wishlist");

    grid.innerHTML = products.length
        ? products.map(productCard).join("")
        : `<div class="empty">Tap "Save" on any shoe to keep it here for later.</div>`;
}

function fillProfile(user) {
    const form = document.getElementById("profileForm");
    form.name.value = user.name;
    form.phone.value = user.phone || "";
    form.line1.value = user.address?.line1 || "";
    form.city.value = user.address?.city || "";
    document.getElementById("greeting").textContent = `Hi, ${user.name.split(" ")[0]}`;
}

document.querySelector(".tabs").addEventListener("click", (event) => {
    const tab = event.target.dataset.tab;
    if (tab) showTab(tab);
});

document.getElementById("profileForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector("button");
    setBusy(button, true, "Saving...");

    try {
        const { user } = await api("/auth/me", {
            method: "PATCH",
            body: Object.fromEntries(new FormData(form))
        });
        fillProfile(user);
        toast("Your details are saved.");
    } catch (error) {
        showErrors(form, error);
    } finally {
        setBusy(button, false);
    }
});

document.getElementById("passwordForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector("button");
    setBusy(button, true, "Saving...");

    try {
        await api("/auth/me/password", {
            method: "POST",
            body: Object.fromEntries(new FormData(form))
        });
        form.reset();
        toast("Your password has been changed.");
    } catch (error) {
        showErrors(form, error);
    } finally {
        setBusy(button, false);
    }
});

document.getElementById("logoutBtn").addEventListener("click", async () => {
    await api("/auth/logout", { method: "POST" });
    location.href = "/";
});

async function start() {
    renderLayout();
    const user = await requireUser();
    if (!user) return;

    fillProfile(user);
    const tab = location.hash.slice(1);
    showTab(["orders", "wishlist", "profile"].includes(tab) ? tab : "orders");

    try {
        await Promise.all([loadOrders(), loadWishlist()]);
    } catch (error) {
        toast(error.message, "error");
    }
}

start();
