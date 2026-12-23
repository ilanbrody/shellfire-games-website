// Points on the play pages: 1 a minute while someone is actually playing (the server caps it
// at 5 hours a day), plus milestones the game reports. Needs leaderboard.js first.
(function () {
  const board = window.ShellFireBoard;
  const me = document.currentScript;
  const GAME = me.dataset.game;
  if (!board || !board.ready || !GAME) return;

  const style = document.createElement("style");
  style.textContent = `
    .points { position: relative; display: flex; align-items: center; gap: 8px; font-size: 14px; color: #d6dce8; }
    .points button { padding: 6px 12px; border: 1px solid #3a4660; border-radius: 6px; background: transparent;
      color: #d6dce8; font: inherit; cursor: pointer; }
    .points button:hover { border-color: #ff7938; color: white; }
    .points .star { color: #ffbc67; }
    .points-menu { position: absolute; top: 38px; right: 0; z-index: 5; display: grid; gap: 8px; min-width: 210px;
      padding: 12px; border: 1px solid #293246; border-radius: 8px; background: #111827; }
    .points-menu[hidden] { display: none; }
    .points-menu p { margin: 0; color: #a4aab5; font-size: 13px; line-height: 1.5; }
    .points-toast { position: fixed; left: 50%; bottom: 24px; z-index: 10; transform: translateX(-50%);
      padding: 12px 20px; border-radius: 8px; background: #1e222d; border: 1px solid #ff7938; color: white;
      font-weight: bold; box-shadow: 0 10px 30px #000a; }
    @media (max-width: 600px) { .points .label { display: none; } }
  `;
  document.head.appendChild(style);

  const box = document.createElement("div");
  box.className = "points";
  box.innerHTML = `
    <span class="label" id="points-label"></span>
    <button type="button" id="points-button"></button>
    <div class="points-menu" id="points-menu" hidden>
      <p>Earn leaderboard points while you play. Top 5 each month win a prize.</p>
      <button type="button" data-provider="discord">Sign in with Discord</button>
      <button type="button" data-provider="google">Sign in with Google</button>
      <p><a href="/#leaderboard" style="color:#ffbc67">How points work</a></p>
    </div>`;
  const actions = document.querySelector(".topbar-actions");
  actions.insertBefore(box, actions.firstChild);

  const label = box.querySelector("#points-label");
  const button = box.querySelector("#points-button");
  const menu = box.querySelector("#points-menu");
  menu.querySelectorAll("[data-provider]").forEach((b) => { if (!board.providers.includes(b.dataset.provider)) b.remove(); });

  function toast(text) {
    const t = document.createElement("div");
    t.className = "points-toast";
    t.setAttribute("role", "status");
    t.textContent = text;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 4000);
  }

  async function refresh() {
    if (!board.session()) {
      label.textContent = "";
      button.textContent = "Sign in to earn points";
      return;
    }
    const s = await board.me();
    if (!s) return;
    label.innerHTML = `<span class="star">&#9733;</span> ${s.points} pts` + (s.rank ? ` · #${s.rank}` : "") +
      ` · ${s.today_minutes} of 300 min today`;
    button.textContent = "Leaderboard";
  }

  button.addEventListener("click", () => {
    if (board.session()) window.location.href = "/#leaderboard";
    else menu.hidden = !menu.hidden;
  });
  menu.addEventListener("click", (e) => {
    const p = e.target.dataset && e.target.dataset.provider;
    if (p) board.signIn(p);
  });

  // ACTIVITY: the Unity games share this page's origin, so their keys, mouse and pads can be
  // seen; Elementfall lives elsewhere, so there it counts while its frame has focus.
  const frame = document.getElementById("game");
  let lastActive = 0;
  const poke = () => { lastActive = Date.now(); };
  function watchFrame() {
    try {
      const w = frame.contentWindow;
      ["keydown", "mousedown", "mousemove", "wheel", "touchstart", "pointerdown"].forEach((ev) =>
        w.addEventListener(ev, poke, { passive: true, capture: true }));
      setInterval(() => {
        const pads = w.navigator.getGamepads ? w.navigator.getGamepads() : [];
        for (const pad of pads) {
          if (pad && (pad.buttons.some((b) => b.pressed) || pad.axes.some((a) => Math.abs(a) > 0.3))) poke();
        }
      }, 2000);
    } catch (e) {
      setInterval(() => { if (document.activeElement === frame) poke(); }, 5000);
    }
  }
  frame.addEventListener("load", watchFrame);
  if (frame.contentDocument && frame.contentDocument.readyState === "complete") watchFrame();

  setInterval(async () => {
    if (!board.session() || document.visibilityState !== "visible") return;
    if (Date.now() - lastActive > 60000) return;
    const r = await board.heartbeat(GAME);
    if (r && r.ok && r.minutes === 15 && r.streak > 0) toast(`Day ${r.streak + 1} streak! +${r.streak * 10} points`);
    if (r && r.reason === "daily cap" && !refresh.capped) { refresh.capped = true; toast("You've hit today's 5-hour cap. Come back tomorrow!"); }
    refresh();
  }, 60000);

  // MILESTONES the game reports through ShellFireSite.Milestone
  let titles = null;
  window.addEventListener("message", async (e) => {
    if (e.origin !== window.location.origin || !e.data || e.data.type !== "shellfire-milestone") return;
    const r = await board.milestone(GAME, e.data.key);
    if (r && r.points > 0) {
      if (!titles) titles = await board.milestones();
      const m = titles.find((x) => x.game === GAME && x.key === e.data.key);
      toast(`+${r.points} points` + (m ? `: ${m.title}` : ""));
      refresh();
    }
  });

  board.onChange(refresh);
  board.start().then(refresh);
})();
