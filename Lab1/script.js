"use strict";

const STORAGE_KEY = "lab1_results";
const SIZE = 400;
const C = SIZE / 2;      
const UNIT = 150;        

const canvas = document.getElementById("graph");
const form = document.getElementById("point-form");
const yInput = document.getElementById("y-input");
const errorBox = document.getElementById("error");
const tbody = document.querySelector("#results tbody");
const xButtons = document.querySelectorAll(".x-btn");
const rChecks = document.querySelectorAll(".r-check");
const ALLOWED_R = ["1", "2", "3", "4", "5"];

let selectedX = null;
let results = loadResults();

function loadResults() {
    try {
        const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return Array.isArray(data) ? data : [];
    } catch (e) {
        return [];
    }
}

function saveResults() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(results));
}

function isHit(x, y, r) {
    const [X, Y, R] = alignDecimals([x, y, r]);

    const triangle =
        X <= 0n &&
        Y >= 0n &&
        X >= -R &&
        2n * Y <= X + R;

    const circle =
        X >= 0n &&
        Y >= 0n &&
        4n * (X * X + Y * Y) <= R * R;

    const rectangle =
        X >= 0n &&
        Y <= 0n &&
        2n * X <= R &&
        Y >= -R;

    return triangle || circle || rectangle;
}

function parseY(str) {
    const value = str.trim().replace(",", ".");

    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) {
        return null;
    }

    return value;
}

function toDecimal(value) {
    const text = String(value).toLowerCase();
    const [mantissa, exponent = "0"] = text.split("e");
    const negative = mantissa.startsWith("-");
    const unsigned = mantissa.replace(/^[+-]/, "");
    const [whole, fraction = ""] = unsigned.split(".");

    let integer = BigInt((whole || "0") + fraction);
    let scale = fraction.length - Number(exponent);

    if (negative) {
        integer = -integer;
    }

    if (scale < 0) {
        integer *= 10n ** BigInt(-scale);
        scale = 0;
    }

    return { integer, scale };
}

function alignDecimals(values) {
    const decimals = values.map(toDecimal);
    const scale = Math.max(...decimals.map(value => value.scale));

    return decimals.map(value =>
        value.integer * 10n ** BigInt(scale - value.scale)
    );
}

function validate() {
   if (selectedX === null) {
        return { error: "Выберите значение X." };
    }

    const allowedX = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2];

    if (!allowedX.includes(selectedX)) {
        return { error: "X должно быть одним из предложенных значений." };
    }

    const y = parseY(yInput.value);

    if (y === null) {
        return {
            error: "Y должно быть числом. Разделитель - точка или запятая."
        };
    }

    const [Y, min, max] = alignDecimals([y, "-5", "3"]);

    if (Y < min || Y > max) {
        return { error: "Y должно быть в диапазоне от -5 до 3." };
    }

    const checkedR = [...rChecks].filter(check => check.checked);

    if (checkedR.length === 0) {
        return { error: "Выберите хотя бы одно значение R." };
    }

    if (checkedR.some(check => !ALLOWED_R.includes(check.value))) {
       return { error: "R должно быть одним из значений: 1, 2, 3, 4, 5." };
    }

    const rs = checkedR.map(check => Number(check.value));

    return { x: selectedX, y, rs };
}

function drawGraphForRadius(ctx, currentR) {
    ctx.clearRect(0, 0, SIZE, SIZE);
    const label = currentR === null ? "R" : currentR;
    const half = currentR === null ? "R/2" : currentR / 2;

    ctx.fillStyle = "#3399ff";
    ctx.beginPath();
    ctx.moveTo(C - UNIT, C);                   
    ctx.lineTo(C, C - UNIT / 2);
    ctx.lineTo(C, C);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();                           
    ctx.moveTo(C, C);
    ctx.arc(C, C, UNIT / 2, -Math.PI / 2, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillRect(C, C, UNIT / 2, UNIT);        

    ctx.strokeStyle = "#000";
    ctx.fillStyle = "#000";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(10, C); ctx.lineTo(SIZE - 10, C);
    ctx.moveTo(C, SIZE - 10); ctx.lineTo(C, 10);
    ctx.stroke();

    ctx.beginPath();                           
    ctx.moveTo(SIZE - 10, C); ctx.lineTo(SIZE - 18, C - 4); ctx.lineTo(SIZE - 18, C + 4);
    ctx.moveTo(C, 10); ctx.lineTo(C - 4, 18); ctx.lineTo(C + 4, 18);
    ctx.fill();

    ctx.font = "13px Arial";
    ctx.fillText("x", SIZE - 14, C - 8);
    ctx.fillText("y", C + 8, 16);

    
    const ticks = [
        [UNIT, label], [UNIT / 2, half]
    ];
    ctx.textAlign = "center";
    for (const [d, text] of ticks) {
        for (const s of [1, -1]) {
            const t = s === 1 ? text : "-" + text;
            ctx.beginPath();
            ctx.moveTo(C + s * d, C - 4); ctx.lineTo(C + s * d, C + 4);
            ctx.moveTo(C - 4, C - s * d); ctx.lineTo(C + 4, C - s * d);
            ctx.stroke();
            ctx.fillText(t, C + s * d, C + 18);
            ctx.textAlign = "left";
            ctx.fillText(t, C + 8, C - s * d + 4);
            ctx.textAlign = "center";
        }
    }

    if (currentR !== null) {
        for (const p of results) {
            const px = C + (p.x / currentR) * UNIT;
            const py = C - (p.y / currentR) * UNIT;
            if (px < 0 || px > SIZE || py < 0 || py > SIZE) continue;
            ctx.fillStyle = isHit(p.x, p.y, currentR) ? "#1b8a3a" : "#c01c28";
            ctx.beginPath();
            ctx.arc(px, py, 4, 0, 2 * Math.PI);
            ctx.fill();
            ctx.strokeStyle = "#fff";
            ctx.stroke();
        }
    }
    ctx.textAlign = "start";
}

function drawGraph() {
    const cell = document.getElementById("canvas-cell");
    cell.replaceChildren();

    const radii = [...rChecks]
        .filter(check => check.checked)
        .map(check => Number(check.value));

    if (radii.length === 0) {
        radii.push(null);
    }

    radii.forEach((r, index) => {
        const title = document.createElement("p");
        title.textContent = r === null
            ? "Выберите радиус R"
            : `R = ${r}`;

        const graph = index === 0
            ? canvas
            : document.createElement("canvas");

        graph.width = SIZE;
        graph.height = SIZE;

        const item = document.createElement("div");
        item.className = "graph-item";
        item.appendChild(title);
        item.appendChild(graph);
        cell.appendChild(item);

        drawGraphForRadius(graph.getContext("2d"), r);
    });
}

function formatDate(ts) {
    return new Date(ts).toLocaleString("ru-RU", {
        day: "2-digit", month: "2-digit", year: "numeric",
        hour: "2-digit", minute: "2-digit", second: "2-digit"
    });
}

function renderTable() {
    tbody.innerHTML = "";
    for (const p of [...results].reverse()) {
        const tr = document.createElement("tr");
        const cells = [p.x, p.y, p.r];
        for (const v of cells) {
            const td = document.createElement("td");
            td.textContent = v;
            tr.appendChild(td);
        }
        const res = document.createElement("td");
        res.className = p.hit ? "hit" : "miss";
        res.textContent = p.hit ? "Попадание" : "Промах";
        tr.appendChild(res);

        const date = document.createElement("td");
        date.textContent = formatDate(p.time);
        tr.appendChild(date);
        tbody.appendChild(tr);
    }
}

xButtons.forEach(btn => {
    btn.addEventListener("click", () => {
        xButtons.forEach(b => b.classList.remove("selected"));
        btn.classList.add("selected");
        selectedX = Number(btn.value);
    });
});

rChecks.forEach(check => {
    check.addEventListener("change", () => {
        if (check.checked && !ALLOWED_R.includes(check.value)) {
            check.checked = false;
            errorBox.textContent =
                "R должно быть одним из значений: 1, 2, 3, 4, 5.";
        } else {
            errorBox.textContent = "";
        }

        drawGraph();
    });
});

form.addEventListener("submit", e => {
    e.preventDefault();
    const v = validate();
    if (v.error) {
        errorBox.textContent = v.error;
        return;
    }
    errorBox.textContent = "";

    const now = Date.now();
    for (const r of v.rs) {
        results.push({ x: v.x, y: v.y, r, hit: isHit(v.x, v.y, r), time: now });
    }
    saveResults();
    renderTable();
    drawGraph();
});

document.getElementById("clear-btn").addEventListener("click", () => {
    results = [];
    saveResults();
    renderTable();
    drawGraph();
});


renderTable();
drawGraph();
