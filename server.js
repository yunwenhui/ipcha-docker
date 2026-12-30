const http = require("http");

const port = Number(process.env.PORT) || 3000;
const appLabel = process.env.APP_LABEL || "DeployVera Free IP Probe";

function isPrivateIp(ip) {
  if (!ip) return true;
  if (ip === "127.0.0.1" || ip === "::1" || ip === "localhost") return true;
  if (ip.startsWith("10.") || ip.startsWith("192.168.")) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return true;
  return false;
}

function pickFirstValidIp(raw) {
  if (!raw) return "";
  const parts = String(raw)
    .split(",")
    .map((s) => s.trim().replace(/^::ffff:/, ""))
    .filter(Boolean);
  for (const ip of parts) {
    if (!isPrivateIp(ip) && /^[a-fA-F0-9.:]+$/.test(ip)) {
      return ip;
    }
  }
  return parts[0] || "";
}

function getClientIp(req) {
  const cfIp = pickFirstValidIp(req.headers["cf-connecting-ip"]);
  if (cfIp) return cfIp;

  const realIp = pickFirstValidIp(req.headers["x-real-ip"]);
  if (realIp) return realIp;

  const xffIp = pickFirstValidIp(req.headers["x-forwarded-for"]);
  if (xffIp) return xffIp;

  const addr = req.socket.remoteAddress || "";
  return addr.replace(/^::ffff:/, "");
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: 5000 }, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on("timeout", () => {
      req.destroy(new Error("timeout"));
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj, null, 2));
}

const HTML = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${appLabel}</title>
  <style>
    :root {
      --bg: #0b1020;
      --card: rgba(255, 255, 255, 0.06);
      --border: rgba(255, 255, 255, 0.12);
      --text: #eef2ff;
      --muted: #94a3b8;
      --accent: #38bdf8;
      --accent-2: #818cf8;
      --ok: #34d399;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif;
      color: var(--text);
      background:
        radial-gradient(900px 500px at 15% -10%, rgba(56, 189, 248, 0.22), transparent 60%),
        radial-gradient(800px 500px at 85% 0%, rgba(129, 140, 248, 0.2), transparent 60%),
        var(--bg);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .wrap { width: 100%; max-width: 820px; }
    .top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 18px;
      gap: 12px;
      flex-wrap: wrap;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 12px;
      border-radius: 999px;
      background: var(--card);
      border: 1px solid var(--border);
      font-size: 13px;
      color: var(--muted);
    }
    .dot {
      width: 8px; height: 8px; border-radius: 50%;
      background: var(--ok);
      box-shadow: 0 0 10px var(--ok);
    }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 28px;
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.35);
    }
    .label { font-size: 13px; color: var(--muted); letter-spacing: 0.04em; margin-bottom: 8px; }
    .ip-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      margin-bottom: 22px;
    }
    .ip {
      font-size: clamp(28px, 5vw, 44px);
      font-weight: 700;
      letter-spacing: -0.02em;
      background: linear-gradient(90deg, #ffffff, #bae6fd, #c7d2fe);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      word-break: break-all;
    }
    .btn {
      border: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.08);
      color: var(--text);
      padding: 10px 16px;
      border-radius: 12px;
      cursor: pointer;
      font-size: 14px;
      transition: 0.2s ease;
    }
    .btn:hover { background: rgba(255, 255, 255, 0.16); transform: translateY(-1px); }
    .btn-primary {
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      border: none;
      color: #0b1020;
      font-weight: 600;
    }
    .search {
      display: flex;
      gap: 10px;
      margin-bottom: 24px;
      flex-wrap: wrap;
    }
    .search input {
      flex: 1;
      min-width: 200px;
      padding: 12px 16px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: rgba(0, 0, 0, 0.28);
      color: var(--text);
      font-size: 14px;
      outline: none;
    }
    .search input:focus { border-color: var(--accent); }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
      gap: 12px;
    }
    .item {
      background: rgba(0, 0, 0, 0.22);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 14px;
      padding: 14px 16px;
    }
    .item .k { font-size: 12px; color: var(--muted); margin-bottom: 6px; }
    .item .v { font-size: 14px; font-weight: 500; word-break: break-word; }
    .footer {
      margin-top: 16px;
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      color: var(--muted);
      flex-wrap: wrap;
      gap: 8px;
    }
    .err { color: #fca5a5; font-size: 13px; margin-bottom: 12px; min-height: 18px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="top">
      <div class="badge"><span class="dot"></span><span>${appLabel}</span></div>
      <div class="badge" id="uptime">运行检测中...</div>
    </div>

    <div class="card">
      <div class="label">当前查询 IP</div>
      <div class="ip-row">
        <div class="ip" id="ipText">检测中...</div>
        <button class="btn" id="copyBtn">复制 IP</button>
      </div>

      <form class="search" id="searchForm">
        <input id="ipInput" placeholder="输入任意 IPv4 / IPv6 地址查询（留空查询本机）" />
        <button class="btn btn-primary" type="submit">查询 IP</button>
      </form>
      <div class="err" id="errText"></div>

      <div class="grid">
        <div class="item"><div class="k">国家 / 地区</div><div class="v" id="country">-</div></div>
        <div class="item"><div class="k">省 / 城市</div><div class="v" id="city">-</div></div>
        <div class="item"><div class="k">运营商 (ISP)</div><div class="v" id="isp">-</div></div>
        <div class="item"><div class="k">AS 编号 / 组织</div><div class="v" id="asn">-</div></div>
        <div class="item"><div class="k">时区</div><div class="v" id="tz">-</div></div>
        <div class="item"><div class="k">请求协议 / Host</div><div class="v" id="host">-</div></div>
      </div>

      <div class="footer">
        <span>API 接口：<code>/api/ip</code> · 健康检查：<code>/health</code></span>
        <span id="timeText">-</span>
      </div>
    </div>
  </div>

  <script>
    const $ = (id) => document.getElementById(id);

    async function queryIp(targetIp = "") {
      $("errText").textContent = "";
      $("ipText").textContent = "查询中...";
      try {
        const q = targetIp ? "?ip=" + encodeURIComponent(targetIp.trim()) : "";
        const res = await fetch("/api/ip" + q);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "查询失败");

        $("ipText").textContent = data.ip || "未知";
        $("country").textContent = data.geo?.country || "-";
        $("city").textContent = [data.geo?.region, data.geo?.city].filter(Boolean).join(" / ") || "-";
        $("isp").textContent = data.geo?.isp || "-";
        $("asn").textContent = data.geo?.as || "-";
        $("tz").textContent = data.geo?.timezone || "-";
        $("host").textContent = data.host || "-";
        $("timeText").textContent = "更新时间：" + new Date(data.time).toLocaleString();
      } catch (e) {
        $("ipText").textContent = "获取失败";
        $("errText").textContent = e.message;
      }
    }

    async function loadHealth() {
      try {
        const res = await fetch("/health");
        const data = await res.json();
        $("uptime").textContent = "在线 · 已运行 " + data.uptimeSec + "s";
      } catch {
        $("uptime").textContent = "健康检查异常";
      }
    }

    $("searchForm").addEventListener("submit", (e) => {
      e.preventDefault();
      queryIp($("ipInput").value);
    });

    $("copyBtn").addEventListener("click", async () => {
      const ip = $("ipText").textContent.trim();
      if (!ip || ip.includes("中") || ip.includes("失败")) return;
      await navigator.clipboard.writeText(ip);
      const old = $("copyBtn").textContent;
      $("copyBtn").textContent = "已复制 ✓";
      setTimeout(() => ($("copyBtn").textContent = old), 1500);
    });

    queryIp();
    loadHealth();
    setInterval(loadHealth, 10000);
  </script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (urlObj.pathname === "/health") {
    return sendJson(res, 200, { ok: true, uptimeSec: Math.floor(process.uptime()) });
  }

  if (urlObj.pathname === "/api/ip") {
    const queryIp = (urlObj.searchParams.get("ip") || "").trim();
    const targetIp = queryIp || getClientIp(req);

    if (queryIp && !/^[a-fA-F0-9.:]+$/.test(queryIp)) {
      return sendJson(res, 400, { error: "请输入有效的 IPv4 或 IPv6 地址" });
    }

    let geo = null;
    if (targetIp && !isPrivateIp(targetIp)) {
      try {
        const info = await fetchJson(
          `http://ip-api.com/json/${encodeURIComponent(targetIp)}?lang=zh-CN&fields=status,message,country,regionName,city,isp,as,timezone,query`
        );
        if (info.status === "success") {
          geo = {
            country: info.country,
            region: info.regionName,
            city: info.city,
            isp: info.isp,
            as: info.as,
            timezone: info.timezone
          };
        }
      } catch {
        geo = null;
      }
    }

    const displayHost = req.headers["x-forwarded-host"] || req.headers.host || "";

    return sendJson(res, 200, {
      app: appLabel,
      ip: targetIp || "unknown",
      geo,
      host: displayHost,
      time: new Date().toISOString()
    });
  }

  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(HTML);
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Listening on 0.0.0.0:${port}`);
});