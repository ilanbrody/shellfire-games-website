// The homepage overview and detailed leaderboard share this read-only endpoint.
(() => {
 const endpoint='https://elementfall-game.tiny-feather-28ea.workers.dev/competition/standings';
 const rows=document.querySelector('#board-rows'),title=document.querySelector('#board-title'),summary=document.querySelector('#board-summary');
 if(!rows||!title||!summary)return;
 let version=0,loadedPeriod=null;
 function message(text) {
  const row=document.createElement('tr'),cell=document.createElement('td');
  cell.colSpan=3;cell.className='board-empty';cell.textContent=text;row.append(cell);rows.replaceChildren(row);
 }
 async function refresh() {
  const current=++version,now=new Date(),period=now.toISOString().slice(0,7);
  title.textContent=new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'}).format(now)+' · Top 10';
  if(loadedPeriod!==period)message('Loading this month’s standings…');
  try {
   const response=await fetch(endpoint+'?period='+encodeURIComponent(period),{cache:'no-store',signal:AbortSignal.timeout(12000)});
   if(!response.ok)throw Error('Standings unavailable');
   const data=await response.json();if(current!==version)return;
   if(data.period!==period||!Array.isArray(data.entries)||data.entries.length>15||data.entries.some(e=>typeof e.username!=='string'||!Number.isSafeInteger(e.points)||e.points<0||!Number.isInteger(e.rank)||e.rank<1))throw Error('Invalid standings');
   const items=data.entries.slice(0,10).map(entry=>{
    const row=document.createElement('tr');if(entry.rank<=3)row.className='prize';
    for(const value of [entry.rank,entry.username,entry.points.toLocaleString()]){const cell=document.createElement('td');cell.textContent=String(value);row.append(cell);}
    return row;
   });
   if(items.length)rows.replaceChildren(...items);else message('No points recorded this month yet.');
   loadedPeriod=period;
   const state={active:'Active',paused:'Paused',ended:'Ended'}[data.status]||'Active';
   summary.textContent='Competition: '+state+' · Resets monthly at 00:00 UTC. See more details for full standings, search and controls.';
  } catch {
   if(current!==version)return;
   if(loadedPeriod!==period)message('Standings are temporarily unavailable.');
   summary.textContent='Could not refresh standings. Please try again shortly.';
  }
 }
 setInterval(()=>{if(!document.hidden)refresh();},60000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
 refresh();
})();
