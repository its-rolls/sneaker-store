import { api } from "../api.js";
import { getCart, setQty, replaceCart, getCoupon, setCoupon } from "../cart.js";
import { renderLayout, escapeHtml, money, toast } from "../ui.js";

renderLayout();

const linesEl = document.getElementById("lines");
const summary = document.getElementById("summary");

function renderLines(lines) {
    i