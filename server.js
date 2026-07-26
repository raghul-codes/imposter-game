// ═══════════════════════════════════════════════════════════════════
//  THE IMPOSTER GAME — Server
//  Architecture note: rooms hold gameType in settings so future
//  mini-games can be added alongside imposter without restructuring.
// ═══════════════════════════════════════════════════════════════════
const express = require('express');
const http    = require('http');
const { Server } = require('socket.io');
const path    = require('path');
const os      = require('os');
const { CAT_LABELS, pickWord } = require('./words');
const { QUESTION_CAT_LABELS, pickQuestion } = require('./questions');

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, {
  cors:{ origin:'*' }, pingTimeout:60000, pingInterval:25000,
});
app.set('trust proxy', 1);
app.use(express.static(path.join(__dirname,'public')));

// ── WORD BANK ───────────────────────────────────────────────────────
// Hints are intentionally broad — imposter should NOT be able to
// deduce the exact word from the hint alone.
function makeCode() {
  const c='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({length:4},()=>c[Math.floor(Math.random()*c.length)]).join('');
}

// ── ROOM STORE ──────────────────────────────────────────────────────
const rooms = {};

function safe(r) {
  return {code:r.code, players:r.players, settings:r.settings,
          phase:r.phase, scores:r.scores};
}
function isHost(r,sid){ return r.players.find(p=>p.id===sid&&p.isHost); }

// ── SOCKET HANDLERS ─────────────────────────────────────────────────
io.on('connection', socket => {

  socket.on('create-room',({name},cb)=>{
    let code; do{code=makeCode();}while(rooms[code]);
    rooms[code]={
      code, phase:'lobby', word:null, hint:null, cat:null,
      imposterIds:[], votes:{}, timerEnd:null,
      guessingTimeout:null, guessCompleted:false,
      // ── "Guess Who Answered?" state ──
      question:null, qcat:null, answers:{}, revealedAnswer:null,
      actualAnswererIds:[], gwVotes:{},
      players:[{id:socket.id,name:name.trim().slice(0,16),isHost:true}],
      settings:{
        imposters:1, hint:true, categories:['food','places'],
        timer:3, customWords:[], gameType:'imposter',
        questionCategories:['hypothetical','random','travel'],
      },
      scores:{},
    };
    socket.join(code); socket.roomCode=code;
    cb({ok:true,code,room:safe(rooms[code])});
  });

  socket.on('join-room',({code,name},cb)=>{
    const r=rooms[code.toUpperCase()];
    if(!r)                     return cb({ok:false,err:'Room not found! Check the code.'});
    if(r.phase!=='lobby')      return cb({ok:false,err:'Game already started!'});
    if(r.players.length>=12)   return cb({ok:false,err:'Room is full (max 12)!'});
    const n=name.trim().slice(0,16);
    if(r.players.find(p=>p.name.toLowerCase()===n.toLowerCase()))
      return cb({ok:false,err:'Name already taken!'});
    r.players.push({id:socket.id,name:n,isHost:false});
    socket.join(code.toUpperCase()); socket.roomCode=code.toUpperCase();
    cb({ok:true,room:safe(r)});
    socket.to(code.toUpperCase()).emit('room-update',safe(r));
  });

  socket.on('settings',data=>{
    const r=rooms[socket.roomCode];
    if(!r||!isHost(r,socket.id)) return;
    r.settings={...r.settings,...data};
    io.to(socket.roomCode).emit('settings-update',r.settings);
  });

  socket.on('start-game',()=>{
    const r=rooms[socket.roomCode];
    if(!r||!isHost(r,socket.id)) return;
    if(r.players.length<3) return socket.emit('err','Need at least 3 players!');

    // ── "Guess Who Answered?" ──────────────────────────────────────
    if(r.settings.gameType==='guesswho'){
      if(!(r.settings.questionCategories||[]).length)
        return socket.emit('err','Select at least 1 question category!');

      const picked=pickQuestion(r.settings.questionCategories);
      r.question=picked.q; r.qcat=picked.cat;
      r.answers={}; r.revealedAnswer=null; r.actualAnswererIds=[]; r.gwVotes={};
      r.phase='gw-answer'; r.timerEnd=null;

      io.to(socket.roomCode).emit('gw-game-started',{
        question:r.question,
        category:QUESTION_CAT_LABELS[r.qcat]||r.qcat,
        players:r.players,
      });
      return;
    }

    // ── "The Imposter" ──────────────────────────────────────────────
    const hasCats=r.settings.categories.length>0;
    const hasCustom=(r.settings.customWords||[]).filter(w=>w.trim()).length>0;
    if(!hasCats&&!hasCustom) return socket.emit('err','Select at least 1 category!');

    const picked=pickWord(r.settings.categories,r.settings.customWords);
    r.word=picked.w; r.hint=picked.h; r.cat=picked.cat;
    r.votes={}; r.phase='reveal'; r.guessCompleted=false;
    r.timerEnd=null; // ← Timer is set on start-discussion, NOT here

    const shuffled=[...r.players].sort(()=>Math.random()-.5);
    r.imposterIds=shuffled
      .slice(0,Math.min(r.settings.imposters,r.players.length-1))
      .map(p=>p.id);

    io.to(socket.roomCode).emit('game-started',{players:r.players});
    r.players.forEach(p=>{
      const imp=r.imposterIds.includes(p.id);
      io.to(p.id).emit('your-role',{
        isImposter:imp,
        word:      imp?null:r.word,
        hint:      (imp&&r.settings.hint)?r.hint:null,
        category:  CAT_LABELS[r.cat]||r.cat,
      });
    });
  });

  // ── Timer starts HERE when discussion actually begins ──
  socket.on('start-discussion',()=>{
    const r=rooms[socket.roomCode];
    if(!r||!isHost(r,socket.id)) return;

    if(r.settings.gameType==='guesswho'){
      if(r.phase!=='gw-reveal') return;
      r.phase='gw-discuss';
      r.timerEnd=r.settings.timer>0?Date.now()+r.settings.timer*60000:null;
      io.to(socket.roomCode).emit('phase-change',{phase:'gw-discuss',timerEnd:r.timerEnd});
      return;
    }

    r.phase='discuss';
    r.timerEnd=r.settings.timer>0?Date.now()+r.settings.timer*60000:null;
    io.to(socket.roomCode).emit('phase-change',{phase:'discuss',timerEnd:r.timerEnd});
  });

  socket.on('start-voting',()=>{
    const r=rooms[socket.roomCode];
    if(!r||!isHost(r,socket.id)) return;

    if(r.settings.gameType==='guesswho'){
      if(r.phase!=='gw-discuss') return;
      r.phase='gw-voting'; r.gwVotes={};
      io.to(socket.roomCode).emit('phase-change',{phase:'gw-voting',players:r.players});
      return;
    }

    r.phase='voting';
    io.to(socket.roomCode).emit('phase-change',{phase:'voting',players:r.players});
  });

  // ══════════════════════════════════════════════════════════════
  // "GUESS WHO ANSWERED?" — answer + vote handlers
  // ══════════════════════════════════════════════════════════════

  socket.on('gw-submit-answer',({answer},cb)=>{
    const r=rooms[socket.roomCode];
    if(!r||r.phase!=='gw-answer') return;
    if(r.answers[socket.id]!==undefined) return; // already locked in
    const a=(answer||'').trim().slice(0,150);
    if(!a) return socket.emit('err','Answer cannot be empty!');

    r.answers[socket.id]=a;
    const count=Object.keys(r.answers).length;
    io.to(socket.roomCode).emit('gw-answer-update',{count,total:r.players.length});
    if(cb) cb({ok:true});

    checkAllAnswered(r,socket.roomCode);
  });

  // One vote per person — each voter picks exactly ONE suspect (same
  // single-vote pattern as the Imposter game). If multiple players wrote
  // the same revealed answer, accusing ANY ONE of them still counts as
  // a correct catch — see checkAllVoted below.
  socket.on('gw-vote',({suspectId})=>{
    const r=rooms[socket.roomCode];
    if(!r||r.phase!=='gw-voting'||r.gwVotes[socket.id]) return;
    if(!suspectId||suspectId===socket.id) return socket.emit('err','Select a suspect!');

    r.gwVotes[socket.id]=suspectId;
    const count=Object.keys(r.gwVotes).length;
    io.to(socket.roomCode).emit('vote-update',{count,total:r.players.length});

    checkAllVoted(r,socket.roomCode);
  });

  socket.on('vote',({targetId})=>{
    const r=rooms[socket.roomCode];
    if(!r||r.phase!=='voting'||r.votes[socket.id]) return;
    r.votes[socket.id]=targetId;
    const count=Object.keys(r.votes).length;
    io.to(socket.roomCode).emit('vote-update',{count,total:r.players.length});

    if(count===r.players.length){
      const tally={};
      Object.values(r.votes).forEach(id=>{tally[id]=(tally[id]||0)+1;});
      const max=Math.max(...Object.values(tally));
      const tied=Object.keys(tally).filter(id=>tally[id]===max);
      const elimId=tied[Math.floor(Math.random()*tied.length)];
      const elimP=r.players.find(p=>p.id===elimId);
      const wasImp=r.imposterIds.includes(elimId);
      r.phase='result';
      const tallyNames={};
      Object.entries(tally).forEach(([id,v])=>{
        tallyNames[r.players.find(p=>p.id===id)?.name||'?']=v;
      });
      const result={
        eliminated:elimP?.name||'?', wasImposter:wasImp, word:r.word,
        imposters:r.imposterIds.map(id=>r.players.find(p=>p.id===id)?.name).filter(Boolean),
        tally:tallyNames,
      };

      if(!wasImp){
        // Imposter escaped — award imposter points
        r.imposterIds.forEach(id=>{
          const nm=r.players.find(p=>p.id===id)?.name;
          if(nm) r.scores[nm]=(r.scores[nm]||0)+2;
        });
        io.to(socket.roomCode).emit('scores-update',r.scores);
      } else {
        // Imposter caught — start 65s guessing window
        clearTimeout(r.guessingTimeout);
        r.guessingTimeout=setTimeout(()=>{
          const cur=rooms[socket.roomCode];
          if(cur&&!cur.guessCompleted){
            cur.guessCompleted=true;
            io.to(socket.roomCode).emit('guess-skip',{reason:'timeout'});
            awardCrewPoints(cur,socket.roomCode);
          }
        },65000);
      }
      io.to(socket.roomCode).emit('game-result',result);
    }
  });

  // Host can skip guessing phase early
  socket.on('skip-guess',()=>{
    const r=rooms[socket.roomCode];
    if(!r||!isHost(r,socket.id)||r.guessCompleted) return;
    clearTimeout(r.guessingTimeout);
    r.guessCompleted=true;
    io.to(socket.roomCode).emit('guess-skip',{reason:'host'});
    awardCrewPoints(r,socket.roomCode);
  });

  socket.on('guess',({word},cb)=>{
    const r=rooms[socket.roomCode];
    if(!r||r.guessCompleted) return;
    const correct=word.trim().toLowerCase()===r.word.toLowerCase();
    r.guessCompleted=true;
    clearTimeout(r.guessingTimeout);
    const guesser=r.players.find(p=>p.id===socket.id);
    io.to(socket.roomCode).emit('guess-result',{
      word,correct,actual:r.word,guesserName:guesser?.name
    });
    if(correct){
      r.imposterIds.forEach(id=>{
        const nm=r.players.find(p=>p.id===id)?.name;
        if(nm) r.scores[nm]=(r.scores[nm]||0)+2;
      });
    } else {
      awardCrewPoints(r,socket.roomCode);
    }
    io.to(socket.roomCode).emit('scores-update',r.scores);
    if(cb) cb({correct,actual:r.word});
  });

  socket.on('play-again',()=>{
    const r=rooms[socket.roomCode];
    if(!r||!isHost(r,socket.id)) return;
    clearTimeout(r.guessingTimeout);
    r.phase='lobby';
    // Imposter state
    r.word=null; r.votes={}; r.imposterIds=[]; r.guessCompleted=false;
    // GuessWho state
    r.question=null; r.qcat=null; r.answers={}; r.revealedAnswer=null;
    r.actualAnswererIds=[]; r.gwVotes={};
    io.to(socket.roomCode).emit('room-update',safe(r));
  });

  socket.on('reset-scores',()=>{
    const r=rooms[socket.roomCode];
    if(!r||!isHost(r,socket.id)) return;
    r.scores={};
    io.to(socket.roomCode).emit('scores-update',r.scores);
  });

  socket.on('disconnect',()=>{
    const code=socket.roomCode;
    const r=rooms[code];
    if(!r) return;
    const left=r.players.find(p=>p.id===socket.id);
    r.players=r.players.filter(p=>p.id!==socket.id);
    r.imposterIds=r.imposterIds.filter(id=>id!==socket.id);
    delete r.answers[socket.id];
    delete r.gwVotes[socket.id];
    if(r.players.length===0){clearTimeout(r.guessingTimeout);delete rooms[code];return;}
    if(left?.isHost){r.players[0].isHost=true;io.to(r.players[0].id).emit('you-are-host');}
    io.to(code).emit('player-left',{name:left?.name});
    io.to(code).emit('room-update',safe(r));
    // If someone leaves mid-answer/mid-vote, the remaining players might
    // now be "everyone" — recheck so the game doesn't get stuck.
    if(r.phase==='gw-answer') checkAllAnswered(r,code);
    if(r.phase==='gw-voting') checkAllVoted(r,code);
  });
});

function awardCrewPoints(r,code){
  r.players.filter(p=>!r.imposterIds.includes(p.id))
    .forEach(p=>{r.scores[p.name]=(r.scores[p.name]||0)+1;});
  io.to(code).emit('scores-update',r.scores);
}

// ══════════════════════════════════════════════════════════════
// "GUESS WHO ANSWERED?" — phase resolution helpers
// ══════════════════════════════════════════════════════════════

// Once every player has answered, pick ONE random answer and reveal it
// (anonymously) to everyone. Also pre-compute who actually wrote it —
// if multiple players gave the same answer (case/whitespace-insensitive),
// ALL of them count as "answerers" for this round.
function checkAllAnswered(r,code){
  if(r.phase!=='gw-answer') return;
  if(Object.keys(r.answers).length < r.players.length) return;

  const entries=Object.entries(r.answers); // [[socketId, answerText], ...]
  const [, revealText]=entries[Math.floor(Math.random()*entries.length)];

  const norm=s=>s.trim().toLowerCase();
  r.revealedAnswer=revealText;
  r.actualAnswererIds=entries
    .filter(([,a])=>norm(a)===norm(revealText))
    .map(([id])=>id);

  r.phase='gw-reveal'; r.timerEnd=null;
  io.to(code).emit('gw-question-revealed',{
    question:r.question, revealedAnswer:r.revealedAnswer,
  });
}

// Tally multi-select votes, determine the "accused" (highest-voted
// player(s) — ties produce multiple accused), and decide the outcome:
// Tally single votes (one suspect per voter — same pattern as Imposter
// voting), determine the "accused" (highest-voted player(s) — ties
// produce multiple accused), and decide the outcome:
//   - If ANY accused player is among the actual answerers → CREW WINS
//   - Otherwise → the answerer(s) escape and win the round
function checkAllVoted(r,code){
  if(r.phase!=='gw-voting') return;
  if(Object.keys(r.gwVotes).length < r.players.length) return;

  const tally={};
  Object.values(r.gwVotes).forEach(id=>{ tally[id]=(tally[id]||0)+1; });
  const maxV=Object.values(tally).length?Math.max(...Object.values(tally)):0;
  const accusedIds=Object.keys(tally).filter(id=>tally[id]===maxV && maxV>0);
  const crewWins=accusedIds.some(id=>r.actualAnswererIds.includes(id));

  r.phase='gw-result';

  const nameOf=id=>r.players.find(p=>p.id===id)?.name||'?';
  const tallyNames={};
  Object.entries(tally).forEach(([id,v])=>{ tallyNames[nameOf(id)]=v; });

  const allAnswers={};
  r.players.forEach(p=>{ allAnswers[p.name]=r.answers[p.id]||'—'; });

  const result={
    question:r.question,
    revealedAnswer:r.revealedAnswer,
    answerers:r.actualAnswererIds.map(nameOf),
    accused:accusedIds.map(nameOf),
    crewWins,
    tally:tallyNames,
    allAnswers,
  };

  if(crewWins){
    // Crew correctly narrowed it down — everyone except the answerer(s) scores
    r.players.filter(p=>!r.actualAnswererIds.includes(p.id))
      .forEach(p=>{ r.scores[p.name]=(r.scores[p.name]||0)+1; });
  } else {
    // Answerer(s) escaped — bigger reward for staying hidden
    r.actualAnswererIds.forEach(id=>{
      const nm=nameOf(id);
      r.scores[nm]=(r.scores[nm]||0)+2;
    });
  }

  io.to(code).emit('gw-result',result);
  io.to(code).emit('scores-update',r.scores);
}

// ── START ───────────────────────────────────────────────────────────
const PORT=process.env.PORT||3000;
server.listen(PORT,'0.0.0.0',()=>{
  let ip='YOUR_LOCAL_IP';
  for(const ifaces of Object.values(os.networkInterfaces()))
    for(const i of ifaces)
      if(i.family==='IPv4'&&!i.internal){ip=i.address;break;}
  console.log(`\n🕵️  The Imposter Game`);
  console.log(`${'─'.repeat(42)}`);
  console.log(`  📱 This device : http://localhost:${PORT}`);
  console.log(`  🌐 Share WiFi  : http://${ip}:${PORT}`);
  console.log(`${'─'.repeat(42)}\n`);
});
