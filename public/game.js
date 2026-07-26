// ══════════════════════════════════════════════════════════════
// STATE
// ══════════════════════════════════════════════════════════════
const S = {
  sock:null, myId:'', myName:'', roomCode:'', isHost:false,
  players:[], settings:{imposters:1,hint:true,categories:['food','places'],timer:3,customWords:[],gameType:'imposter',questionCategories:['hypothetical','random','travel']},
  role:null, revealed:false,
  hasVoted:false, selectedVote:null,
  timerEnd:null, timerIv:null,
  gsTimerIv:null, gsTimerEnd:null,
  lastResult:null, scores:{},
  // ── "Guess Who Answered?" state ──
  gwQuestion:'', gwRevealedAnswer:'',
  gwHasAnswered:false, gwHasVoted:false, gwSelectedSuspect:null,
  screen:'s-home',
};

const CATS = {
  food:'🍛 Food', places:'📍 Places', festivals:'🎉 Festivals',
  animals:'🐘 Animals', sports:'🏏 Sports', daily:'🏠 Daily Life',
  movies:'🎬 Movies', cricket:'🏏 Cricket', actors:'🎭 Kollywood', streetfood:'🌮 Street Food',
};

const QCATS = {
  hypothetical:'🦸 Hypotheticals', random:'🤪 Random & Silly', travel:'🌍 Travel & Dreams',
  food:'🍕 Food & Drink', anime:'⚔️ Anime', movies:'🎬 Movies & TV', gaming:'🎮 Gaming',
  music:'🎵 Music', relationships:'💕 Relationships & Dating', school:'🎓 School & College',
};

const GAME_LABELS = {
  imposter:'🕵️ The Imposter',
  guesswho:'🤔 Guess Who Answered?',
};

// ══════════════════════════════════════════════════════════════
// NAVIGATION
// ══════════════════════════════════════════════════════════════
function go(id) {
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  S.screen = id;
  if (id==='s-discuss'||id==='s-gw-discuss') setupDiscuss();
}

// ══════════════════════════════════════════════════════════════
// SOCKET
// ══════════════════════════════════════════════════════════════
function initSock() {
  if (S.sock) return;
  S.sock = io();
  S.sock.on('connect', ()=>{ S.myId=S.sock.id; });

  S.sock.on('room-update', room=>{
    S.players=room.players; S.settings=room.settings; S.scores=room.scores||{};
    if (room.phase==='lobby') { updateLobby(); renderScores(); syncLobbySettingsUI(); go('s-lobby'); }
  });

  S.sock.on('settings-update', settings=>{
    S.settings=settings;
    updateGameModeBadge();
  });

  S.sock.on('game-started', data=>{
    S.players=data.players; S.revealed=false;
    resetCover();
    go('s-reveal');
    document.getElementById('rv-host-btn').style.display = S.isHost?'block':'none';
    document.getElementById('rv-wait').style.display     = S.isHost?'none':'block';
  });

  S.sock.on('your-role', role=>{
    S.role=role; renderRevealCard();
  });

  S.sock.on('phase-change', data=>{
    if (data.phase==='discuss'){
      if (data.timerEnd) S.timerEnd=data.timerEnd;
      go('s-discuss');
    }
    if (data.phase==='voting'){
      S.players=data.players; S.hasVoted=false; S.selectedVote=null;
      renderVoting(); go('s-voting');
    }
    if (data.phase==='gw-discuss'){
      if (data.timerEnd) S.timerEnd=data.timerEnd;
      document.getElementById('gwd-question').textContent=S.gwQuestion;
      document.getElementById('gwd-answer').textContent=S.gwRevealedAnswer;
      go('s-gw-discuss');
    }
    if (data.phase==='gw-voting'){
      S.players=data.players;
      renderGWVoting(); go('s-gw-voting');
    }
  });

  S.sock.on('vote-update',({count,total})=>{
    const pct=total?(count/total)*100:0;
    if (S.settings.gameType==='guesswho'){
      document.getElementById('gwv-prog-fill').style.width=pct+'%';
      document.getElementById('gwv-prog-txt').textContent=`${count} / ${total} locked in`;
    } else {
      document.getElementById('v-prog-fill').style.width=pct+'%';
      document.getElementById('v-prog-txt').textContent=`${count} / ${total} voted`;
    }
  });

  S.sock.on('game-result', result=>{
    S.lastResult=result;
    if (result.wasImposter){
      renderGuessingScreen(result); go('s-guessing');
      startGuessingCountdown();
    } else {
      renderResult(result); go('s-result');
    }
  });

  S.sock.on('guess-result',({correct,actual,guesserName})=>{
    clearInterval(S.gsTimerIv);
    const resEl=document.getElementById('g2-res');
    if (resEl){
      resEl.style.display='block';
      resEl.className=correct?'guess-res guess-ok':'guess-res guess-fail';
      resEl.textContent=correct?'✅ Correct! You win!':`❌ Wrong! The word was "${actual}"`;
    }
    const inp=document.getElementById('g2-inp');
    if (inp) inp.disabled=true;
    if (correct){
      document.getElementById('pt-word').textContent=actual;
      document.getElementById('pt-name').textContent=guesserName||'The Imposter';
      document.getElementById('pt-overlay').classList.add('show');
      confetti();
    } else {
      if (S.lastResult){ renderResult(S.lastResult,false); go('s-result'); confetti(); }
    }
  });

  S.sock.on('guess-skip',()=>{
    clearInterval(S.gsTimerIv);
    if (S.lastResult){ renderResult(S.lastResult,false); go('s-result'); confetti(); }
  });

  S.sock.on('scores-update', scores=>{
    S.scores=scores; renderScores();
  });

  // ══════════════════════════════════════════════════════════════
  // "GUESS WHO ANSWERED?" — socket handlers
  // ══════════════════════════════════════════════════════════════

  S.sock.on('gw-game-started', data=>{
    S.players=data.players;
    renderGWAnswerScreen(data);
    go('s-gw-answer');
  });

  S.sock.on('gw-answer-update', ({count,total})=>{
    const pct=total?(count/total)*100:0;
    document.getElementById('gwa-prog-fill').style.width=pct+'%';
    document.getElementById('gwa-prog-txt').textContent=`${count} / ${total} answered`;
  });

  S.sock.on('gw-question-revealed', ({question,revealedAnswer})=>{
    S.gwQuestion=question; S.gwRevealedAnswer=revealedAnswer;
    document.getElementById('gwr-question').textContent=question;
    document.getElementById('gwr-answer').textContent=revealedAnswer;
    document.getElementById('gwr-host-btn').style.display=S.isHost?'block':'none';
    document.getElementById('gwr-wait').style.display    =S.isHost?'none':'block';
    go('s-gw-reveal');
  });

  S.sock.on('gw-result', result=>{
    renderGWResult(result);
    go('s-gw-result');
    if (result.crewWins) confetti();
  });

  S.sock.on('player-left',({name})=>toast(`${name||'A player'} left the game`));
  S.sock.on('you-are-host',()=>{
    S.isHost=true; toast('You are now the host 👑');
    updateLobby(); syncLobbySettingsUI();
  });
  S.sock.on('err', msg=>toast(msg,true));
  S.sock.on('disconnect',()=>{
    if (!['s-home','s-create','s-join'].includes(S.screen))
      toast('Lost connection to server',true);
  });
}

// ══════════════════════════════════════════════════════════════
// ACTIONS
// ══════════════════════════════════════════════════════════════
function createRoom(){
  const name=document.getElementById('c-name').value.trim();
  if (!name||name.length<2) return toast('Enter your name!',true);
  initSock(); S.myName=name;
  S.sock.emit('create-room',{name},res=>{
    if (!res.ok) return toast(res.err,true);
    S.roomCode=res.code; S.isHost=true;
    S.players=res.room.players; S.settings=res.room.settings;
    S.scores=res.room.scores||{}; S.myId=S.sock.id;
    syncLobbySettingsUI(); go('s-lobby'); updateLobby(); renderScores();
  });
}

function joinRoom(){
  const code=document.getElementById('j-code').value.trim().toUpperCase();
  const name=document.getElementById('j-name').value.trim();
  if (code.length!==4)        return toast('Enter a valid 4-letter code!',true);
  if (!name||name.length<2)   return toast('Enter your name!',true);
  initSock(); S.myName=name;
  S.sock.emit('join-room',{code,name},res=>{
    if (!res.ok) return toast(res.err,true);
    S.roomCode=code; S.isHost=false;
    S.players=res.room.players; S.settings=res.room.settings;
    S.scores=res.room.scores||{}; S.myId=S.sock.id;
    go('s-lobby'); updateLobby(); renderScores(); syncLobbySettingsUI();
  });
}

function setSetting(key,val,el,grpId){
  S.settings[key]=val;
  document.getElementById(grpId).querySelectorAll('.tog').forEach(b=>b.classList.remove('on'));
  el.classList.add('on');
  S.sock.emit('settings',S.settings);
}

function toggleCat(cat,el){
  const idx=S.settings.categories.indexOf(cat);
  if (idx===-1){ S.settings.categories.push(cat); el.classList.add('on'); }
  else {
    if (S.settings.categories.length<=1) return toast('Keep at least 1 category!',true);
    S.settings.categories.splice(idx,1); el.classList.remove('on');
  }
  S.sock.emit('settings',S.settings);
}

function saveCustomWords(){
  const raw=document.getElementById('l-custom').value;
  S.settings.customWords=raw.split(',').map(w=>w.trim()).filter(Boolean);
  S.sock.emit('settings',{customWords:S.settings.customWords});
}

function startGame(){
  if (S.players.length<3) return toast('Need at least 3 players!',true);
  if (S.settings.gameType==='guesswho'){
    if (!(S.settings.questionCategories||[]).length)
      return toast('Select at least 1 question category!',true);
  } else {
    const hasCat=S.settings.categories.length>0;
    const hasCust=(S.settings.customWords||[]).length>0;
    if (!hasCat&&!hasCust) return toast('Select at least 1 category!',true);
  }
  S.sock.emit('start-game');
}

function startDiscussion(){ S.sock.emit('start-discussion'); }
function startVoting(){     S.sock.emit('start-voting'); }
function skipGuess(){       S.sock.emit('skip-guess'); }
function resetScores(){     S.sock.emit('reset-scores'); }

function selectVote(targetId,targetName){
  if (S.hasVoted) return;
  S.selectedVote=targetId;
  document.querySelectorAll('.vote-card').forEach(c=>{
    if (!c.classList.contains('me-card'))
      c.classList.toggle('sel',c.dataset.id===targetId);
  });
  document.getElementById('v-confirm-area').style.display='block';
  document.getElementById('v-confirm-name').textContent=targetName;
}

function confirmVote(){
  if (!S.selectedVote||S.hasVoted) return;
  S.hasVoted=true;
  S.sock.emit('vote',{targetId:S.selectedVote});
  document.querySelectorAll('.vote-card').forEach(c=>{
    c.classList.add('done');
    if (c.dataset.id===S.selectedVote) c.classList.add('target');
    c.onclick=null;
  });
  document.getElementById('v-confirm-area').style.display='none';
  document.getElementById('v-voted-msg').style.display='block';
}

function submitGuess(){
  const w=document.getElementById('g2-inp').value.trim();
  if (!w) return;
  document.getElementById('g2-inp').disabled=true;
  S.sock.emit('guess',{word:w});
}

function playAgain(){ S.sock.emit('play-again'); }

// ══════════════════════════════════════════════════════════════
// "GUESS WHO ANSWERED?" — actions
// ══════════════════════════════════════════════════════════════

function setGameMode(mode, el){
  S.settings.gameType=mode;
  document.getElementById('tg-gamemode').querySelectorAll('.tog').forEach(b=>b.classList.remove('on'));
  el.classList.add('on');
  document.getElementById('gm-imposter-settings').style.display=mode==='guesswho'?'none':'block';
  document.getElementById('gm-guesswho-settings').style.display=mode==='guesswho'?'block':'none';
  updateGameModeBadge();
  initQCats(); // safe to call even if already built
  S.sock.emit('settings',{gameType:mode});
}

function toggleQCat(cat,el){
  const arr=S.settings.questionCategories=S.settings.questionCategories||[];
  const idx=arr.indexOf(cat);
  if (idx===-1){ arr.push(cat); el.classList.add('on'); }
  else {
    if (arr.length<=1) return toast('Keep at least 1 question category!',true);
    arr.splice(idx,1); el.classList.remove('on');
  }
  S.sock.emit('settings',{questionCategories:arr});
}

function submitGWAnswer(){
  if (S.gwHasAnswered) return;
  const inp=document.getElementById('gwa-inp');
  const val=inp.value.trim();
  if (!val) return toast('Type an answer first!',true);
  S.gwHasAnswered=true;
  inp.disabled=true;
  S.sock.emit('gw-submit-answer',{answer:val});
  document.getElementById('gwa-input-area').style.display='none';
  document.getElementById('gwa-waiting').style.display='block';
}

function selectGWVote(id, name){
  if (S.gwHasVoted) return;
  S.gwSelectedSuspect=id;
  document.querySelectorAll('#gwv-list .vote-card').forEach(c=>{
    if (!c.classList.contains('me-card'))
      c.classList.toggle('sel', c.dataset.id===id);
  });
  document.getElementById('gwv-confirm-area').style.display='block';
  document.getElementById('gwv-confirm-name').textContent=name;
}

function confirmGWVote(){
  if (S.gwHasVoted||!S.gwSelectedSuspect) return;
  S.gwHasVoted=true;
  S.sock.emit('gw-vote',{suspectId:S.gwSelectedSuspect});
  document.querySelectorAll('#gwv-list .vote-card').forEach(c=>{
    c.classList.add('done');
    if (c.dataset.id===S.gwSelectedSuspect) c.classList.add('target');
    c.onclick=null;
  });
  document.getElementById('gwv-confirm-area').style.display='none';
  document.getElementById('gwv-voted-msg').style.display='block';
}

// ══════════════════════════════════════════════════════════════
// SHARE
// ══════════════════════════════════════════════════════════════
function getShareURL(){
  return `${location.origin}${location.pathname}?code=${S.roomCode}`;
}
function getShareText(){
  return `🕵️ Join my Imposter Game!\nRoom code: ${S.roomCode}\nOpen: ${getShareURL()}`;
}
function shareRoom(){
  if (navigator.share){
    navigator.share({title:'The Imposter Game',text:getShareText(),url:getShareURL()})
      .catch(()=>{});
  } else {
    navigator.clipboard.writeText(getShareURL())
      .then(()=>toast('Link copied to clipboard! 📋'))
      .catch(()=>toast('Copy this: '+getShareURL()));
  }
}
function shareWhatsApp(){
  const url='https://wa.me/?text='+encodeURIComponent(getShareText());
  window.open(url,'_blank');
}
function copyCode(){
  navigator.clipboard.writeText(S.roomCode)
    .then(()=>toast(`Code copied: ${S.roomCode} 📋`))
    .catch(()=>toast('Code: '+S.roomCode));
}

// ══════════════════════════════════════════════════════════════
// LOBBY
// ══════════════════════════════════════════════════════════════
function updateLobby(){
  document.getElementById('l-code').textContent=S.roomCode;
  document.getElementById('l-count').textContent=`${S.players.length} / 12`;
  const list=document.getElementById('l-players');
  list.innerHTML='';
  S.players.forEach((p,i)=>{
    const isMe=p.id===S.myId;
    const row=document.createElement('div');
    row.className='pl-row';
    row.innerHTML=`
      <div class="av av${i%12}">${esc(p.name[0].toUpperCase())}</div>
      <span class="pl-name">${esc(p.name)}
        ${isMe?'<span style="color:var(--t4);font-size:13px"> (you)</span>':''}
      </span>
      ${p.isHost?'<span style="font-size:13px;color:var(--acc)">👑 Host</span>':''}`;
    list.appendChild(row);
  });
  document.getElementById('l-settings').style.display=S.isHost?'block':'none';
  document.getElementById('l-wait').style.display    =S.isHost?'none':'block';
  document.getElementById('l-start').style.display   =S.isHost?'block':'none';
  document.getElementById('l-reset-btn').style.display=S.isHost?'inline-flex':'none';
}

function initCats(){
  const el=document.getElementById('l-cats');
  el.innerHTML='';
  Object.entries(CATS).forEach(([key,label])=>{
    const c=document.createElement('button');
    c.className='chip'+(S.settings.categories.includes(key)?' on':'');
    c.textContent=label;
    c.onclick=()=>toggleCat(key,c);
    el.appendChild(c);
  });
}

function initQCats(){
  const el=document.getElementById('l-qcats');
  if (!el) return;
  el.innerHTML='';
  const sel=S.settings.questionCategories||[];
  Object.entries(QCATS).forEach(([key,label])=>{
    const c=document.createElement('button');
    c.className='chip'+(sel.includes(key)?' on':'');
    c.textContent=label;
    c.onclick=()=>toggleQCat(key,c);
    el.appendChild(c);
  });
}

function updateGameModeBadge(){
  const badge=document.getElementById('l-gamemode-badge');
  if (badge) badge.textContent=GAME_LABELS[S.settings.gameType]||GAME_LABELS.imposter;
}

// Re-sync every lobby toggle to match S.settings — needed because
// settings persist across "Play Again" even when switching game modes,
// but the HTML has fixed default 'on' states.
function syncLobbySettingsUI(){
  const mode=S.settings.gameType||'imposter';
  updateGameModeBadge();

  const syncToggle=(groupId,label)=>{
    const grp=document.getElementById(groupId);
    if (!grp) return;
    grp.querySelectorAll('.tog').forEach(b=>b.classList.toggle('on',b.textContent.trim()===label));
  };
  syncToggle('tg-gamemode', GAME_LABELS[mode]);
  syncToggle('tg-imp', String(S.settings.imposters));
  syncToggle('tg-hint', S.settings.hint?'Yes 💡':'No 🚫');
  syncToggle('tg-timer', {0:'Off',2:'2 min',3:'3 min',5:'5 min'}[S.settings.timer]||'3 min');

  document.getElementById('gm-imposter-settings').style.display=mode==='guesswho'?'none':'block';
  document.getElementById('gm-guesswho-settings').style.display=mode==='guesswho'?'block':'none';

  const customEl=document.getElementById('l-custom');
  if (customEl) customEl.value=(S.settings.customWords||[]).join(', ');

  initCats();
  initQCats();
}

function renderScores(){
  const scores=S.scores||{};
  const entries=Object.entries(scores).sort((a,b)=>b[1]-a[1]);
  const section=document.getElementById('l-scores');
  section.style.display=entries.length>0?'block':'none';
  const rows=document.getElementById('l-score-rows');
  rows.innerHTML='';
  const medals=['🥇','🥈','🥉'];
  entries.forEach(([name,pts],i)=>{
    const row=document.createElement('div');
    row.className='score-row';
    row.innerHTML=`
      <span class="score-rank">${medals[i]||'  '}</span>
      <span class="score-name">${esc(name)}</span>
      <span class="score-pts">${pts}</span>
      <span class="score-pts-lbl">&nbsp;pts</span>`;
    rows.appendChild(row);
  });
}

// ══════════════════════════════════════════════════════════════
// REVEAL CARD
// ══════════════════════════════════════════════════════════════
function resetCover(){
  document.getElementById('rv-cover').classList.remove('hidden');
  document.getElementById('rv-card').classList.remove('imp');
  S.revealed=false;
}

function renderRevealCard(){
  const role=S.role; if (!role) return;
  document.getElementById('rv-myname').textContent=S.myName;
  if (role.isImposter){
    document.getElementById('rv-emoji').textContent='🕵️';
    document.getElementById('rv-lbl').textContent='Your Role';
    document.getElementById('rv-main').innerHTML=`<div class="rv-imp-txt">YOU ARE THE<br>IMPOSTER</div>`;
    const hintEl=document.getElementById('rv-hint');
    if (role.hint){ hintEl.style.display='block'; hintEl.innerHTML=`<div class="rv-hint">💡 Hint: "<em>${esc(role.hint)}</em>"</div>`; }
    else hintEl.style.display='none';
  } else {
    document.getElementById('rv-emoji').textContent='🎯';
    document.getElementById('rv-lbl').textContent='Your Secret Word';
    document.getElementById('rv-main').innerHTML=`<div class="rv-word">${esc(role.word)}</div>`;
    document.getElementById('rv-hint').style.display='none';
  }
  const catEl=document.getElementById('rv-cat');
  if (role.category){ catEl.style.display='block'; catEl.innerHTML=`<div class="rv-cat">📂 ${esc(role.category)}</div>`; }
  else catEl.style.display='none';
  resetCover();
}

function toggleReveal(){
  S.revealed=!S.revealed;
  const card=document.getElementById('rv-card');
  document.getElementById('rv-cover').classList.toggle('hidden',S.revealed);
  if (S.revealed&&S.role?.isImposter) card.classList.add('imp');
  else card.classList.remove('imp');
}

// ══════════════════════════════════════════════════════════════
// DISCUSS
// ══════════════════════════════════════════════════════════════
function setupDiscuss(){
  const isGW=S.settings.gameType==='guesswho';
  const hostBtnId =isGW?'gwd-host-btn':'dc-host-btn';
  const waitId    =isGW?'gwd-wait-vote':'dc-wait-vote';
  const timerWrapId=isGW?'gwd-timer':'dc-timer';
  const timeId    =isGW?'gwd-time':'dc-time';
  const progId    =isGW?'gwd-prog':'dc-prog';

  document.getElementById(hostBtnId).style.display =S.isHost?'block':'none';
  document.getElementById(waitId).style.display    =S.isHost?'none':'block';
  clearInterval(S.timerIv);
  if (S.settings.timer>0&&S.timerEnd){
    document.getElementById(timerWrapId).style.display='block';
    startDiscussTimer(timeId,progId);
  } else {
    document.getElementById(timerWrapId).style.display='none';
  }
}

function startDiscussTimer(timeId='dc-time',progId='dc-prog'){
  const dEl=document.getElementById(timeId);
  const pEl=document.getElementById(progId);
  const total=S.settings.timer*60000;
  function tick(){
    const rem=Math.max(0,S.timerEnd-Date.now());
    const m=Math.floor(rem/60000), s=Math.floor((rem%60000)/1000);
    dEl.textContent=`${m}:${s.toString().padStart(2,'0')}`;
    pEl.style.width=((rem/total)*100)+'%';
    dEl.classList.toggle('danger',rem<30000);
    if (rem===0){ clearInterval(S.timerIv); if(S.isHost) toast("⏰ Time's up! Open voting now"); }
  }
  tick(); S.timerIv=setInterval(tick,500);
}

// ══════════════════════════════════════════════════════════════
// VOTING
// ══════════════════════════════════════════════════════════════
function renderVoting(){
  S.hasVoted=false; S.selectedVote=null;
  document.getElementById('v-voted-msg').style.display   ='none';
  document.getElementById('v-confirm-area').style.display='none';
  document.getElementById('v-prog-fill').style.width='0%';
  document.getElementById('v-prog-txt').textContent='0 voted';
  const list=document.getElementById('v-list');
  list.innerHTML='';
  S.players.forEach((p,i)=>{
    const isMe=p.id===S.myId;
    const card=document.createElement('div');
    card.className='vote-card'+(isMe?' me-card':'');
    card.dataset.id=p.id;
    card.innerHTML=`
      <div class="av av-sm av${i%12}">${esc(p.name[0].toUpperCase())}</div>
      <span class="pl-name">${esc(p.name)}
        ${isMe?'<span style="color:var(--t4);font-size:13px"> (you)</span>':''}
      </span>
      ${!isMe?'<span style="font-size:22px;color:var(--t4)">→</span>':''}`;
    if (!isMe) card.onclick=()=>selectVote(p.id,p.name);
    list.appendChild(card);
  });
}

// ══════════════════════════════════════════════════════════════
// GUESSING SCREEN
// ══════════════════════════════════════════════════════════════
function renderGuessingScreen(result){
  const amIImp=result.imposters?.some(n=>n.toLowerCase()===S.myName.toLowerCase());
  document.getElementById('gs-imp').style.display  =amIImp?'block':'none';
  document.getElementById('gs-crew').style.display =amIImp?'none':'block';
  document.getElementById('gs-imp-name').textContent=result.imposters?.join(' & ')||'The Imposter';
  document.getElementById('gs-skip-btn').style.display=S.isHost?'block':'none';
  const inp=document.getElementById('g2-inp');
  const res=document.getElementById('g2-res');
  if(inp){inp.value='';inp.disabled=false;}
  if(res) res.style.display='none';
}

function startGuessingCountdown(){
  clearInterval(S.gsTimerIv);
  S.gsTimerEnd=Date.now()+65000;
  const impCd=document.getElementById('gs-imp-cd');
  const crewCd=document.getElementById('gs-crew-cd');
  function tick(){
    const rem=Math.max(0,S.gsTimerEnd-Date.now());
    const m=Math.floor(rem/60000), s=Math.floor((rem%60000)/1000);
    const str=`${m}:${s.toString().padStart(2,'0')}`;
    if(impCd)  { impCd.textContent=str;  impCd.classList.toggle('danger',rem<15000); }
    if(crewCd) { crewCd.textContent=str; crewCd.classList.toggle('danger',rem<15000); }
    if(rem===0) clearInterval(S.gsTimerIv);
  }
  tick(); S.gsTimerIv=setInterval(tick,500);
}

// ══════════════════════════════════════════════════════════════
// RESULT
// ══════════════════════════════════════════════════════════════
function renderResult(r, guessCorrect=null){
  const banner=document.getElementById('res-banner');
  let cls,emoji,title,subtitle;
  if (!r.wasImposter){
    cls='res-escaped'; emoji='😈'; title='IMPOSTER ESCAPED!';
    subtitle=`${r.eliminated} was innocent! The Imposter gets away…`;
  } else if (guessCorrect===true){
    cls='res-twist'; emoji='🎯'; title='CAUGHT — BUT ESCAPED!';
    subtitle=`${r.eliminated} guessed the word and steals the win!`;
  } else {
    cls='res-caught'; emoji='🚨'; title='IMPOSTER CAUGHT!';
    subtitle=guessCorrect===false
      ?`${r.eliminated} was caught and couldn't guess the word!`
      :`${r.eliminated} was the Imposter`;
  }
  banner.className='res-banner '+cls;
  document.getElementById('res-emoji').textContent=emoji;
  document.getElementById('res-title').textContent=title;
  document.getElementById('res-sub').textContent=subtitle;
  document.getElementById('res-word').textContent=r.word;
  document.getElementById('res-imps').textContent=r.imposters?.join(', ')||'—';
  const tallyEl=document.getElementById('res-tally');
  tallyEl.innerHTML='';
  const maxV=Math.max(...Object.values(r.tally||{}),1);
  Object.entries(r.tally||{}).sort((a,b)=>b[1]-a[1]).forEach(([nm,v])=>{
    const row=document.createElement('div'); row.className='tally-row';
    row.innerHTML=`
      <span class="tally-nm">${esc(nm)}</span>
      <div style="flex:1;display:flex;align-items:center;gap:8px">
        <div class="prog-track" style="flex:1">
          <div class="tally-bar" style="width:${(v/maxV)*100}%"></div>
        </div>
        <span class="tally-n">${v}</span>
      </div>`;
    tallyEl.appendChild(row);
  });
  document.getElementById('res-again-host').style.display=S.isHost?'block':'none';
  document.getElementById('res-again-wait').style.display=S.isHost?'none':'block';
}

// ══════════════════════════════════════════════════════════════
// "GUESS WHO ANSWERED?" — render functions
// ══════════════════════════════════════════════════════════════

function renderGWAnswerScreen(data){
  S.players=data.players;
  S.gwHasAnswered=false; S.gwHasVoted=false; S.gwSelectedSuspect=null;

  document.getElementById('gwa-cat').innerHTML=`📂 ${esc(data.category)}`;
  document.getElementById('gwa-question').textContent=data.question;

  const inp=document.getElementById('gwa-inp');
  inp.value=''; inp.disabled=false;
  document.getElementById('gwa-charcount').textContent='0 / 150';
  document.getElementById('gwa-charcount').classList.remove('limit');

  document.getElementById('gwa-input-area').style.display='block';
  document.getElementById('gwa-waiting').style.display='none';
  document.getElementById('gwa-prog-fill').style.width='0%';
  document.getElementById('gwa-prog-txt').textContent=`0 / ${S.players.length} answered`;
}

function renderGWVoting(){
  S.gwHasVoted=false; S.gwSelectedSuspect=null;
  document.getElementById('gwv-voted-msg').style.display   ='none';
  document.getElementById('gwv-confirm-area').style.display='none';
  document.getElementById('gwv-prog-fill').style.width='0%';
  document.getElementById('gwv-prog-txt').textContent='0 voted';

  const list=document.getElementById('gwv-list');
  list.innerHTML='';
  S.players.forEach((p,i)=>{
    const isMe=p.id===S.myId;
    const card=document.createElement('div');
    card.className='vote-card'+(isMe?' me-card':'');
    card.dataset.id=p.id;
    card.innerHTML=`
      <div class="av av-sm av${i%12}">${esc(p.name[0].toUpperCase())}</div>
      <span class="pl-name">${esc(p.name)}
        ${isMe?'<span style="color:var(--t4);font-size:13px"> (you)</span>':''}
      </span>
      ${!isMe?'<span style="font-size:22px;color:var(--t4)">→</span>':''}`;
    if (!isMe) card.onclick=()=>selectGWVote(p.id,p.name);
    list.appendChild(card);
  });
}

function renderGWResult(r){
  const banner=document.getElementById('gwres-banner');
  const answerersLower=r.answerers.map(n=>n.toLowerCase());

  if (r.crewWins){
    banner.className='res-banner res-free';
    document.getElementById('gwres-emoji').textContent='🎯';
    document.getElementById('gwres-title').textContent='BUSTED!';
    document.getElementById('gwres-sub').textContent=
      r.answerers.length>1
        ? `${r.answerers.join(' & ')} were correctly caught!`
        : `${r.answerers[0]} was correctly caught!`;
  } else {
    banner.className='res-banner res-escaped';
    document.getElementById('gwres-emoji').textContent='😏';
    document.getElementById('gwres-title').textContent='THEY GOT AWAY!';
    document.getElementById('gwres-sub').textContent=
      r.accused.length
        ? `Nobody guessed right — ${r.answerers.join(' & ')} stayed hidden!`
        : `No one was accused — ${r.answerers.join(' & ')} stayed hidden!`;
  }

  document.getElementById('gwres-question').textContent=r.question;
  document.getElementById('gwres-answer').textContent=r.revealedAnswer;
  document.getElementById('gwres-answerers').textContent=r.answerers.join(', ')||'—';

  // Suspect tally
  const tallyEl=document.getElementById('gwres-tally');
  tallyEl.innerHTML='';
  const tallyEntries=Object.entries(r.tally||{});
  if (!tallyEntries.length){
    tallyEl.innerHTML=`<p style="font-size:13px;color:var(--t4);text-align:center">No one was suspected by anyone!</p>`;
  } else {
    const maxV=Math.max(...tallyEntries.map(([,v])=>v),1);
    tallyEntries.sort((a,b)=>b[1]-a[1]).forEach(([nm,v])=>{
      const row=document.createElement('div'); row.className='tally-row';
      const wasAnswerer=answerersLower.includes(nm.toLowerCase());
      row.innerHTML=`
        <span class="tally-nm">${esc(nm)}${wasAnswerer?' 🎯':''}</span>
        <div style="flex:1;display:flex;align-items:center;gap:8px">
          <div class="prog-track" style="flex:1">
            <div class="tally-bar" style="width:${(v/maxV)*100}%${wasAnswerer?';background:var(--acc)':''}"></div>
          </div>
          <span class="tally-n">${v}</span>
        </div>`;
      tallyEl.appendChild(row);
    });
  }

  // Everyone's answers
  const allEl=document.getElementById('gwres-allanswers');
  allEl.innerHTML='';
  Object.entries(r.allAnswers||{}).forEach(([name,answer])=>{
    const isAnswerer=answerersLower.includes(name.toLowerCase());
    const row=document.createElement('div');
    row.className='answer-row'+(isAnswerer?' is-answerer':'');
    row.innerHTML=`
      <span class="ans-name">${esc(name)}</span>
      <span class="ans-text">"${esc(answer)}"</span>`;
    allEl.appendChild(row);
  });

  document.getElementById('gwres-again-host').style.display=S.isHost?'block':'none';
  document.getElementById('gwres-again-wait').style.display=S.isHost?'none':'block';
}

function dismissPlotTwist(){
  document.getElementById('pt-overlay').classList.remove('show');
  if (S.lastResult){ renderResult(S.lastResult,true); go('s-result'); }
}

// ══════════════════════════════════════════════════════════════
// UTILS
// ══════════════════════════════════════════════════════════════
function toast(msg,isErr=false){
  const el=document.getElementById('toast');
  el.textContent=msg; el.className=(isErr?'err ':'')+' show';
  clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove('show','err'),3200);
}
function esc(s){
  return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function confetti(){
  const cols=['#7c3aed','#f5c842','#22c55e','#ef4444','#a855f7','#f59e0b','#3b82f6'];
  for(let i=0;i<70;i++){
    setTimeout(()=>{
      const p=document.createElement('div'); p.className='cf';
      const sz=Math.random()*8+5;
      p.style.cssText=`left:${Math.random()*100}vw;width:${sz}px;height:${sz}px;
        background:${cols[Math.floor(Math.random()*cols.length)]};
        border-radius:${Math.random()>.5?'50%':'3px'};
        animation-duration:${Math.random()*2.5+2}s;
        animation-delay:${Math.random()*.5}s`;
      document.body.appendChild(p); setTimeout(()=>p.remove(),4500);
    },i*28);
  }
}

// ══════════════════════════════════════════════════════════════
// KEYBOARD + AUTO-FILL FROM URL
// ══════════════════════════════════════════════════════════════
document.getElementById('c-name').addEventListener('keydown',e=>{if(e.key==='Enter')createRoom()});
document.getElementById('j-code').addEventListener('keydown',e=>{if(e.key==='Enter')document.getElementById('j-name').focus()});
document.getElementById('j-name').addEventListener('keydown',e=>{if(e.key==='Enter')joinRoom()});
document.getElementById('g2-inp').addEventListener('keydown', e=>{if(e.key==='Enter')submitGuess()});

// GW answer textarea: live char counter + Enter submits (Shift+Enter = newline)
const gwaInp=document.getElementById('gwa-inp');
gwaInp.addEventListener('input',function(){
  const len=this.value.length;
  const cc=document.getElementById('gwa-charcount');
  cc.textContent=`${len} / 150`;
  cc.classList.toggle('limit',len>=150);
});
gwaInp.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); submitGWAnswer(); }
});
document.getElementById('j-code').addEventListener('input',function(){
  this.value=this.value.toUpperCase().replace(/[^A-Z0-9]/g,'');
});

// Auto-fill room code if URL has ?code=XXXX
(function(){
  const code=new URLSearchParams(location.search).get('code');
  if (code&&code.length===4){
    go('s-join');
    document.getElementById('j-code').value=code.toUpperCase();
    document.getElementById('j-name').focus();
  }
})();

document.body.addEventListener('touchmove',e=>{
  if(!e.target.closest('.screen')) e.preventDefault();
},{passive:false});
