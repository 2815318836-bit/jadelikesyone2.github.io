const orders = [
  { id: "WX-0524-001", train: "C70-482196", workshop: "北京西机务段", position: "3轴左侧", code: "BW-20260524-1732", status: "换装中", hmis: "待同步", worker: "李晨", method: "NFC" },
  { id: "WX-0524-002", train: "P64-301778", workshop: "石家庄机务段", position: "2轴右侧", code: "BW-20260524-0916", status: "待审核", hmis: "待复核", worker: "马远", method: "二维码补扫" },
  { id: "WX-0524-003", train: "C80-771204", workshop: "唐山机务段", position: "4轴左侧", code: "BW-20260523-6621", status: "已同步", hmis: "已同步", worker: "张宁", method: "NFC" },
  { id: "WX-0524-004", train: "NX70-618455", workshop: "张家口机务段", position: "1轴右侧", code: "BW-20260524-2205", status: "待配送", hmis: "未生成", worker: "周洋", method: "NFC" },
  { id: "WX-0524-005", train: "C70E-803119", workshop: "北京西机务段", position: "5轴左侧", code: "BW-20260524-4810", status: "已同步", hmis: "已同步", worker: "冯磊", method: "NFC" },
  { id: "WX-0524-006", train: "P70-334502", workshop: "石家庄机务段", position: "6轴右侧", code: "BW-20260524-3302", status: "换装中", hmis: "待同步", worker: "赵雨", method: "短码人工校验" }
];

const scans = [
  { code: "BW-20260524-1732", train: "C70-482196", text: "工单匹配，允许换装", time: "18:31" },
  { code: "BW-20260524-0916", train: "P64-301778", text: "二维码补扫，进入复核", time: "18:26" },
  { code: "BW-20260523-6621", train: "C80-771204", text: "已回传HMIS", time: "18:12" },
  { code: "BW-20260524-2205", train: "NX70-618455", text: "仓库待配送", time: "17:58" }
];

const stocks = [
  { workshop: "北京西机务段", count: 286, max: 320 },
  { workshop: "石家庄机务段", count: 96, max: 260 },
  { workshop: "唐山机务段", count: 132, max: 260 },
  { workshop: "张家口机务段", count: 118, max: 260 }
];

const syncItems = [
  { id: "WX-0524-001", train: "C70-482196", state: "字段完整，等待推送" },
  { id: "WX-0524-002", train: "P64-301778", state: "轮位需要值班员复核" },
  { id: "WX-0524-006", train: "P70-334502", state: "短码校验通过，等待批量导入" },
  { id: "WX-0524-009", train: "C64K-735022", state: "离线缓存已补传" }
];

let currentScan = {
  code: "BW-20260524-1732",
  train: "C70-482196",
  position: "3轴左侧"
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

function tagFor(value) {
  if (value.includes("已") || value.includes("匹配") || value.includes("完整")) return "ok";
  if (value.includes("审核") || value.includes("复核") || value.includes("待") || value.includes("未")) return "warn";
  return "danger";
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("is-visible"), 2200);
}

function switchView(view) {
  const target = $(`#view-${view}`);
  if (!target) return;
  $$(".view").forEach((panel) => panel.classList.toggle("is-active", panel === target));
  $$(".nav-item").forEach((item) => item.classList.toggle("is-active", item.dataset.view === view));
  window.scrollTo({ top: 0, behavior: "smooth" });
  drawCharts();
}

function renderMetrics() {
  const pendingSync = orders.filter((order) => order.hmis !== "已同步").length + syncItems.length;
  const stockAlerts = stocks.filter((stock) => stock.count < 120).length;
  $("#metric-orders").textContent = String(122 + orders.length);
  $("#metric-sync").textContent = String(pendingSync);
  $("#metric-stock-alerts").textContent = String(stockAlerts);
}

function renderOverviewOrders() {
  const rows = orders.map((order) => `
    <tr>
      <td>${order.id}</td>
      <td>${order.train}</td>
      <td>${order.workshop}</td>
      <td>${order.position}</td>
      <td>${order.code}</td>
      <td><span class="tag ${tagFor(order.status)}">${order.status}</span></td>
      <td><span class="tag ${tagFor(order.hmis)}">${order.hmis}</span></td>
    </tr>
  `).join("");
  $("#overview-orders").innerHTML = rows;
  $("#order-count-label").textContent = `${orders.length}条记录`;
  renderMetrics();
}

function renderOrderList() {
  const keyword = $("#order-search")?.value.trim().toLowerCase() || "";
  const filter = $("#order-filter")?.value || "all";
  const filtered = orders.filter((order) => {
    const text = `${order.id} ${order.train} ${order.code} ${order.workshop}`.toLowerCase();
    return (!keyword || text.includes(keyword)) && (filter === "all" || order.status === filter);
  });

  $("#filtered-count").textContent = `${filtered.length}条`;
  $("#order-list").innerHTML = filtered.map((order) => `
    <article class="order-card">
      <div>
        <strong>${order.id} / ${order.train}</strong>
        <small>${order.workshop} · ${order.position} · ${order.worker} · ${order.method}</small>
        <small>${order.code}</small>
      </div>
      <span class="tag ${tagFor(order.status)}">${order.status}</span>
    </article>
  `).join("");
}

function renderScans() {
  $("#scan-count").textContent = `${scans.length}条`;
  $("#scan-timeline").innerHTML = scans.map((scan) => `
    <article class="timeline-row">
      <strong>${scan.code}</strong>
      <small>${scan.time} · ${scan.train} · ${scan.text}</small>
    </article>
  `).join("");
}

function renderStocks() {
  $("#stock-grid").innerHTML = stocks.map((stock) => {
    const pct = Math.max(8, Math.min(100, Math.round((stock.count / stock.max) * 100)));
    const level = stock.count < 120 ? "low" : stock.count < 150 ? "warn" : "";
    return `
      <article class="stock-item ${level}">
        <span>${stock.workshop}</span>
        <strong>${stock.count}</strong>
        <small>${stock.count < 120 ? "低于安全线" : "库存正常"}</small>
        <div class="stock-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>
      </article>
    `;
  }).join("");
  renderStockTips();
  renderMetrics();
}

function renderStockTips() {
  const tips = stocks
    .filter((stock) => stock.count < 150)
    .sort((a, b) => a.count - b.count);

  $("#stock-tips").innerHTML = tips.length
    ? tips.map((stock) => `
        <article class="tip-row">
          <strong>${stock.workshop}</strong>
          <small>${stock.count < 120 ? "低于安全线，建议优先补货 80 件" : "接近安全线，建议关注消耗速度"}</small>
        </article>
      `).join("")
    : `<article class="tip-row"><strong>库存稳定</strong><small>当前各机务段均高于预警阈值</small></article>`;
}

function renderSyncList() {
  $("#sync-count").textContent = `${syncItems.length}条待处理`;
  $("#sync-list").innerHTML = syncItems.map((item) => `
    <article class="sync-row">
      <strong>${item.id} / ${item.train}</strong>
      <small>${item.state}</small>
    </article>
  `).join("");
  renderMetrics();
}

function drawWeeklyChart() {
  const canvas = $("#weeklyChart");
  if (!canvas || !canvas.offsetParent) return;
  const ctx = canvas.getContext("2d");
  const values = [96, 118, 104, 143, 167, 132, 156];
  const labels = ["一", "二", "三", "四", "五", "六", "日"];
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#f7f8f5";
  ctx.fillRect(0, 0, width, height);
  const max = 180;
  const pad = 34;
  const gap = 16;
  const barWidth = (width - pad * 2 - gap * (values.length - 1)) / values.length;
  ctx.strokeStyle = "#d9dfd8";
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i += 1) {
    const y = pad + i * 50;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(width - pad, y);
    ctx.stroke();
  }
  values.forEach((value, index) => {
    const x = pad + index * (barWidth + gap);
    const barHeight = ((height - 74) * value) / max;
    const y = height - 38 - barHeight;
    ctx.fillStyle = index === 4 ? "#b42318" : "#0f766e";
    ctx.fillRect(x, y, barWidth, barHeight);
    ctx.fillStyle = "#182118";
    ctx.font = "14px Microsoft YaHei, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(value), x + barWidth / 2, y - 8);
    ctx.fillStyle = "#647067";
    ctx.fillText(labels[index], x + barWidth / 2, height - 14);
  });
}

function drawStatusChart() {
  const canvas = $("#statusChart");
  if (!canvas || !canvas.offsetParent) return;
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) / 2 - 34;
  const data = [
    { value: 78, color: "#0f766e" },
    { value: 16, color: "#b66b00" },
    { value: 6, color: "#b42318" }
  ];
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#f7f8f5";
  ctx.fillRect(0, 0, width, height);
  let start = -Math.PI / 2;
  data.forEach((item) => {
    const end = start + (item.value / 100) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, start, end);
    ctx.lineWidth = 28;
    ctx.strokeStyle = item.color;
    ctx.stroke();
    start = end;
  });
  ctx.fillStyle = "#182118";
  ctx.font = "700 34px Microsoft YaHei, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("78%", cx, cy + 4);
  ctx.fillStyle = "#647067";
  ctx.font = "14px Microsoft YaHei, sans-serif";
  ctx.fillText("已确认闭环", cx, cy + 30);
}

function drawCharts() {
  drawWeeklyChart();
  drawStatusChart();
}

function simulateScan() {
  const samples = [
    { code: "BW-20260524-1732", train: "C70-482196", position: "3轴左侧", matched: true },
    { code: "BW-20260524-4810", train: "C70E-803119", position: "5轴左侧", matched: true },
    { code: "BW-20260525-0068", train: "NX70-618455", position: "1轴右侧", matched: false },
    { code: "BW-20260524-3302", train: "P70-334502", position: "6轴右侧", matched: true }
  ];
  currentScan = samples[Math.floor(Math.random() * samples.length)];
  $("#scan-code").textContent = currentScan.code;
  $("#scan-train").textContent = currentScan.train;
  $("#scan-position").textContent = currentScan.position;
  $("#scan-status").textContent = currentScan.matched ? "工单匹配" : "待仓库确认";
  $("#scan-status").className = currentScan.matched ? "ok" : "";
  const ripple = $("#scan-ripple");
  ripple.classList.remove("is-scanning");
  void ripple.offsetWidth;
  ripple.classList.add("is-scanning");
  scans.unshift({
    code: currentScan.code,
    train: currentScan.train,
    text: currentScan.matched ? "工单匹配，允许换装" : "库存状态待确认",
    time: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
  });
  renderScans();
  showToast("已读取NFC标签并完成本地校验");
}

function confirmInstall() {
  const order = orders.find((item) => item.code === currentScan.code || item.train === currentScan.train);
  if (!order) {
    showToast("未找到匹配工单，已进入异常待审核队列");
    syncItems.unshift({ id: "异常记录", train: currentScan.train, state: "无匹配工单，等待值班员复核" });
    renderSyncList();
    return;
  }
  order.status = "待审核";
  order.hmis = "待同步";
  syncItems.unshift({ id: order.id, train: order.train, state: "换装确认完成，等待HMIS推送" });
  renderOverviewOrders();
  renderOrderList();
  renderSyncList();
  showToast("换装确认已写入同步队列");
}

function setupEvents() {
  $$(".nav-item").forEach((button) => button.addEventListener("click", () => switchView(button.dataset.view)));
  $$("[data-view-jump]").forEach((button) => button.addEventListener("click", () => switchView(button.dataset.viewJump)));
  $$(".segment").forEach((button) => {
    button.addEventListener("click", () => {
      $$(".segment").forEach((item) => item.classList.remove("is-active"));
      button.classList.add("is-active");
      $("#mode-status").textContent = `当前：${button.dataset.mode}`;
      showToast(`运行模式已切换为${button.dataset.mode}`);
    });
  });

  $("#order-search").addEventListener("input", renderOrderList);
  $("#order-filter").addEventListener("change", renderOrderList);
  $("#clear-filter").addEventListener("click", () => {
    $("#order-search").value = "";
    $("#order-filter").value = "all";
    renderOrderList();
  });

  $("#new-order-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const order = {
      id: `WX-0524-${String(orders.length + 1).padStart(3, "0")}`,
      train: data.get("train"),
      workshop: data.get("workshop"),
      position: data.get("position"),
      code: data.get("code"),
      status: "待配送",
      hmis: "未生成",
      worker: data.get("worker"),
      method: data.get("method")
    };
    orders.unshift(order);
    renderOverviewOrders();
    renderOrderList();
    showToast("更换申请已进入仓库工单池");
  });

  $("#simulate-scan").addEventListener("click", simulateScan);
  $("#confirm-install").addEventListener("click", confirmInstall);

  $("#stock-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const item = stocks.find((stock) => stock.workshop === data.get("workshop"));
    const amount = Number(data.get("amount"));
    if (item) {
      item.count += data.get("type") === "入库" ? amount : -amount;
      item.count = Math.max(0, item.count);
      renderStocks();
      showToast(`${data.get("type")}流水已登记`);
    }
  });

  $("#stock-adjust").addEventListener("click", () => {
    const low = stocks.filter((stock) => stock.count < 120).map((stock) => stock.workshop).join("、");
    showToast(low ? `建议优先补货：${low}` : "当前库存均高于安全线");
    switchView("inventory");
  });

  $("#sync-now").addEventListener("click", () => {
    const processed = syncItems.splice(0, Math.min(2, syncItems.length));
    processed.forEach((item) => {
      const order = orders.find((candidate) => candidate.id === item.id);
      if (order) {
        order.status = "已同步";
        order.hmis = "已同步";
      }
    });
    renderOverviewOrders();
    renderOrderList();
    renderSyncList();
    showToast(processed.length ? `已推送${processed.length}条记录至HMIS队列` : "暂无待同步记录");
  });

  window.addEventListener("resize", drawCharts);
}

function init() {
  renderOverviewOrders();
  renderOrderList();
  renderScans();
  renderStocks();
  renderSyncList();
  setupEvents();
  drawCharts();
}

document.addEventListener("DOMContentLoaded", init);
