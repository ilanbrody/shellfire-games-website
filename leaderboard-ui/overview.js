// The homepage's Elementfall leaderboard: a podium for the top 3 (the gift-card places),
// places 4-10, a countdown to the monthly reset, and how busy the month is. It reads the
// same read-only standings endpoint as the full leaderboard page (/leaderboard/).
(() => {
  const endpoint = "https://elementfall-game.tiny-feather-28ea.workers.dev/competition/standings";
  const $ = (id) => document.getElementById(id);
  const podium = $("board-podium"), ranks = $("board-ranks"), summary = $("board-summary");
  if (!podium || !ranks || !summary) return;

  const num = (n) => Number(n).toLocaleString();
  let version = 0, loadedPeriod = null;

  // COUNTDOWN to the next midnight UTC on the 1st
  const tick = () => {
    const now = new Date();
    const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
    const left = Math.max(0, end - now);
    const pad = (n) => String(n).padStart(2, "0");
    $("cd-d").textContent = Math.floor(left / 86400000);
    $("cd-h").textContent = pad(Math.floor(left / 3600000) % 24);
    $("cd-m").textContent = pad(Math.floor(left / 60000) % 60);
    $("cd-s").textContent = pad(Math.floor(left / 1000) % 60);
  };
  tick();
  setInterval(tick, 1000);

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function avatar(name) {
    return el("span", "avatar", name ? name.trim().charAt(0).toUpperCase() || "?" : "?");
  }

  function drawPodium(entries) {
    const spots = [["first", "\u{1F451}"], ["second", ""], ["third", ""]];
    podium.replaceChildren(...spots.map(([cls, crown], i) => {
      const e = entries[i];
      const li = el("li", "spot " + cls + (e ? "" : " empty"));
      li.append(el("span", "crown", crown), avatar(e && e.username));
      li.append(el("span", "spot-name", e ? e.username : "Your name here"));
      li.append(el("span", "spot-points", e ? num(e.points) + " pts" : " "));
      li.append(el("span", "gift", "\u{1F381} Gift card"));
      const pedestal = el("span", "pedestal", String(e ? e.rank : i + 1));
      pedestal.setAttribute("aria-label", "Place " + (e ? e.rank : i + 1));
      li.append(pedestal);
      return li;
    }));
  }

  function drawRanks(entries) {
    const rows = [];
    for (let i = 3; i < 10; i++) {
      const e = entries[i];
      const li = el("li", "rank-row");
      li.append(el("span", "rank-num", String(e ? e.rank : i + 1)), avatar(e && e.username));
      const name = el("span", "rank-name", e ? e.username : "Open spot");
      if (!e) name.style.color = "var(--muted)";
      li.append(name, el("span", "rank-points", e ? num(e.points) : ""));
      rows.push(li);
    }
    ranks.replaceChildren(...rows);
  }

  function drawClimb(entries, data) {
    $("board-players").textContent = num(data.total || entries.length || 0);
    $("board-matches").textContent = num(data.matchCount || 0);
    const climb = $("board-climb");
    if (!entries.length) {
      climb.innerHTML = "Nobody has scored yet this month. <b>Your first match puts you in 1st place.</b>";
    } else if (entries.length < 3) {
      climb.innerHTML = "There's still an <b>empty spot on the podium</b>. Play now and take a gift-card place.";
    } else {
      climb.innerHTML = `<b>${num(entries[2].points + 1)} points</b> takes 3rd place and a gift card. Every match counts.`;
    }
  }

  async function refresh() {
    const current = ++version, now = new Date(), period = now.toISOString().slice(0, 7);
    $("board-title").textContent = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(now) + " · Top 10";
    if (loadedPeriod !== period) { drawPodium([]); drawRanks([]); }
    try {
      const response = await fetch(endpoint + "?period=" + encodeURIComponent(period), { cache: "no-store", signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw Error("Standings unavailable");
      const data = await response.json();
      if (current !== version) return;
      if (data.period !== period || !Array.isArray(data.entries) || data.entries.length > 15 ||
          data.entries.some((e) => typeof e.username !== "string" || !Number.isSafeInteger(e.points) || e.points < 0 || !Number.isInteger(e.rank) || e.rank < 1)) {
        throw Error("Invalid standings");
      }
      const entries = data.entries.slice(0, 10);
      drawPodium(entries);
      drawRanks(entries);
      drawClimb(entries, data);
      loadedPeriod = period;

      const state = { active: "Live", paused: "Paused", ended: "Ended" }[data.status] || "Live";
      $("board-state").textContent = state;
      $("board-state-dot").className = "status-dot" + (state === "Live" ? " active" : "");
      summary.textContent = (data.provisional ? "Standings are provisional until winners are reviewed. " : "") +
        "Resets monthly at 00:00 UTC. Updates every minute.";
    } catch {
      if (current !== version) return;
      summary.textContent = loadedPeriod === period
        ? "Could not refresh standings. Please try again shortly."
        : "Standings are temporarily unavailable.";
    }
  }

  setInterval(() => { if (!document.hidden) refresh(); }, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  refresh();
})();
