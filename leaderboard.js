// ShellFire leaderboard: sign-in, points while playing, and the monthly table.
// The server (Supabase) does all the counting; this file only asks it.
(function () {
  const SUPABASE_URL = "https://srcqdxbalkgpurquzwsv.supabase.co";
  const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNyY3FkeGJhbGtncHVycXV6d3N2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5OTUyNzEsImV4cCI6MjExMzU3MTI3MX0.NhuHIdh5ZOpEGFmI9qM-_gnss711BGPJ586MYD8O9P4"; // public "anon" key: safe to publish, the database only allows what setup.sql grants
  // sign-in options that are switched on in Supabase (add "google" once it is set up)
  const PROVIDERS = ["discord"];
  const LIB = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js";

  const ready = !!SUPABASE_KEY;
  const listeners = [];
  let client = null;
  let session = null;

  function load() {
    return new Promise((resolve, reject) => {
      if (window.supabase) return resolve();
      const s = document.createElement("script");
      s.src = LIB;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function start() {
    if (!ready) return null;
    if (client) return client;
    await load();
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    const { data } = await client.auth.getSession();
    session = data.session;
    if (session) await join();
    client.auth.onAuthStateChange(async (_event, s) => {
      const changed = (s && s.user.id) !== (session && session.user.id);
      session = s;
      if (s && changed) await join();
      if (changed) listeners.forEach((f) => f(session));
    });
    listeners.forEach((f) => f(session));
    return client;
  }

  // the first sign-in makes the player's public name from their Discord/Google name
  async function join() {
    const meta = session.user.user_metadata || {};
    const name = meta.custom_claims && meta.custom_claims.global_name || meta.full_name || meta.name || meta.user_name || "Player";
    await client.rpc("join_leaderboard", { name: String(name).slice(0, 24) });
  }

  function signIn(provider) {
    return client.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.href.split("#")[0] }
    });
  }

  window.ShellFireBoard = {
    ready,
    providers: PROVIDERS,
    start,
    onChange: (f) => listeners.push(f),
    session: () => session,
    signIn,
    signOut: () => client.auth.signOut(),
    top: async (n) => (await client.rpc("monthly_leaderboard", { top: n || 10 })).data || [],
    me: async () => session ? (await client.rpc("my_standing")).data : null,
    rename: (name) => client.rpc("rename_player", { name }),
    heartbeat: async (game) => session ? (await client.rpc("heartbeat", { game })).data : null,
    milestone: async (game, key) => session ? (await client.rpc("reach_milestone", { game, milestone: key })).data : null,
    milestones: async () => (await client.from("milestones").select("game,key,title,points")).data || [],
    challenges: async () => (await client.from("challenges").select("*").order("starts_on", { ascending: false }).limit(5)).data || []
  };
})();
