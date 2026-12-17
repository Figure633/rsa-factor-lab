'use strict';

// Uses the same job ids as Single, including history and exports.
function createClassroom({$, esc, api, post, switchPage, openSource, archive = null}) {
  const examples = {fermat:'203', trial:'203', rho:'8051', pminus1:'299', pplus1:'299',
    ecm:'10403', qs:'24961', adaptive:'1000036000099', round_robin:'8051'};
  let lesson, cursor = 0, playing = false, busy = false, pair = [], active = false;
  const frames = () => lesson?.frames || [];
  const surface = $('scene').getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let raf=0, elapsed=0, lastTime=0, frozen=false;
  const stop = () => {
    playing=false;
    frozen=true;
    cancelAnimationFrame(raf);
    $('play').textContent = '▶ 播放';
  };
  const atEnd = () => cursor === frames().length - 1;
  const speak = text => { $('lesson-message').textContent = text; };

  async function guarded(work) {
    if (busy) return;
    stop();
    busy = true;
    $('learn-form').querySelectorAll('button,input,select').forEach(el => el.disabled = true);
    $('run-pair').disabled = true;
    $('source').disabled = true;
    $('learn-submit').textContent = '读取中…';
    speak('正在读取本地实验记录…');
    try {
      await work();
      speak('');
    } catch (err) {
      speak(err.message + '　未更新的推演仍对应上方已载入的样本。');
    } finally {
      busy = false;
      $('learn-form').querySelectorAll('button,input,select').forEach(el => el.disabled = false);
      $('source').disabled = !lesson;
      $('run-pair').disabled = false;
      $('learn-submit').textContent = archive ? '重新回放 →' : '运行推演 →';
    }
  }

  async function compute(algorithm, n) {
    if (archive) {
      const record = archive[algorithm+'-'+n];
      if (!record) throw Error('离线回放仅提供随附样本，请载入示例。');
      return record;
    }
    const job = await post('/api/jobs', {algorithm, n, params:{B1:30, brent:true, curves:12},
      time_limit:3, max_ops:50000, seed:42, trace_mode:'sampled'});
    for (let i=0; i<160; i++) {
      const done = await api('/api/jobs/' + job.id);
      if (done.status === 'completed') return done;
      if (['failed','cancelled'].includes(done.status)) throw Error(done.error || '实验已停止。');
      await new Promise(resolve => setTimeout(resolve, i<5 ? 100 : 350));
    }
    throw Error('任务仍在排队，可稍后从实验记录打开。');
  }
  function tab(compare) {
    stop();
    if(compare) cinema(false);
    else if(lesson) paint(1);
    $('walk').setAttribute('aria-pressed', String(!compare));
    $('compare').setAttribute('aria-pressed', String(compare));
    $('walk-panel').hidden = compare;
    $('compare-panel').hidden = !compare;
  }
  async function load(id) {
    const data = archive ? archive[id].lesson : await api('/api/jobs/' + id + '/lesson');
    if (data.frames.some(frame=>frame.kind && !frame.visual))
      throw Error('当前服务仍在使用旧版程序，请重新双击 start.bat 启动动画版，或打开离线教学回放。');
    cursor = 0;
    lesson = {...data, id};
    $('method').value = data.algorithm;
    $('learn-n').value = data.n;
    const labels = ['已载入  n = ' + data.n, '种子 ' + data.seed];
    if (['pminus1','pplus1','ecm','qs'].some(a=>data.methods[a])) labels.push('B₁ = '+data.params.B1);
    if (data.methods.rho) labels.push(data.params.brent ? 'ρ / Brent' : 'ρ / Floyd');
    if (data.methods.fermat || data.methods.trial) labels.push('二进制 '+BigInt(data.n).toString(2).length+' 位');
    $('lesson-meta').textContent = (archive ? '已录制 · ' : '') + labels.join('　·　');
    $('blackboard').hidden = $('transport').hidden = false;
    $('seek').max = data.frames.length-1;
    tab(false);
    show(0);
    if (active) window.scrollTo(0,0);
  }
  function run() {
    const n = $('learn-n').value.trim(), alg = $('method').value;
    return guarded(async () => load((await compute(alg, n)).id));
  }
  function fromJob(id) {
    if (busy) { switchPage('learn'); speak('正在读取另一项实验，请稍后再打开记录。'); return; }
    exampleMode = Boolean(archive);
    guarded(async () => { switchPage('learn'); await load(id); });
  }
  // One animation clock owns both the scene and the step transition.
  const duration = () => (frames()[cursor]?.kind==='factor' ? 3400 : 2800);
  function paint(t) {
    drawFactorScene(surface,lesson,cursor,t);
  }
  function tick(now) {
    if (frozen) return;
    if (!document.hidden) elapsed+=Math.min(100,now-lastTime)*Number($('rate').value);
    lastTime=now;
    const t=Math.min(1,elapsed/(duration()*.72));
    if (!reduce.matches) paint(t);
    if (playing && elapsed>=duration()) {
      if (!atEnd()) {show(cursor+1);return;}
      stop();
      return;
    }
    if (playing || t<1&&!reduce.matches) raf=requestAnimationFrame(tick);
  }
  function animate(reset=true) {
    cancelAnimationFrame(raf);
    frozen=false;
    if (reset) elapsed=0;
    lastTime=performance.now();
    paint(reduce.matches?1:Math.min(1,elapsed/(duration()*.72)));
    raf=requestAnimationFrame(tick);
  }
  function cinema(on) {
    document.body.classList.toggle('cinema',on);
    $('cinema').textContent=on?'退出放映':'▶ 动画放映';
    $('cinema').setAttribute('aria-pressed',String(on));
    if(on) window.scrollTo(0,0);
  }
  function replay() {stop();animate();}
  $('repeat-scene').onclick=replay;
  $('cinema').onclick=()=>{
    const on=!document.body.classList.contains('cinema');
    cinema(on);
    if (on) {
      stop();
      if(atEnd() && frames().length>1) show(0);
      if (frames().length>1) {playing=true;$('play').textContent='Ⅱ 暂停';}
      animate();
    } else {stop();paint(1);}
  };
  function historyRows() {
    if (!$('ledger').open) return;
    const base = Math.max(0,cursor-49);
    $('past').innerHTML = frames().slice(base,cursor+1).map((f,j)=>
      '<button data-go="'+(base+j)+'"><b>'+(base+j+1)+'</b><span>'+esc(f.math)+'</span><span>'+esc(f.action)+'</span></button>').reverse().join('');
  }
  function show(index) {
    if (!lesson) return;
    cursor = Math.max(0, Math.min(frames().length-1, index));
    const f = frames()[cursor], method = lesson.methods[f.algorithm];
    $('stage-count').textContent = String(cursor+1).padStart(2,'0') + ' / ' + frames().length;
    $('stage-name').textContent = method.name;
    $('stage-title').textContent = f.title;
    $('equation').textContent = f.math;
    $('equation').classList.toggle('wide', f.math.length>28);
    $('reason').textContent = f.why;
    $('derivation').open=false;
    $('derivation').hidden=!f.proof;
    $('derivation').querySelector('div').textContent=(f.proof || []).join('\n');
    $('decision').textContent = '→　' + f.action;
    $('predict').hidden = !f.quiz;
    $('quiz').hidden = true;
    $('reason').hidden = $('decision').hidden = false;
    $('idea').textContent = method.principle;
    $('link-op').textContent = f.op_id ? '关联运算 #' + f.op_id : '流程说明';
    $('lines').innerHTML = method.code.map((line,i) => '<li class="'+(i+1===f.line?'here':'')+'">'+esc(line)+'</li>').join('');
    $('seek').value = cursor;
    $('previous').disabled = !cursor;
    $('next').disabled = atEnd();
    $('play').disabled = frames().length<=1;
    $('scene').setAttribute('aria-label', f.title+'，'+f.math+'。'+f.why);
    animate();
    historyRows();
  }
  function move(i) { stop(); show(i); }
  function play() {
    if (playing) return stop();
    if (!lesson || frames().length<2) return;
    const resume=frozen && elapsed>0 && elapsed<duration();
    if (atEnd() && !resume) show(0);
    playing=true;
    $('play').textContent = 'Ⅱ 暂停';
    animate(!resume);
  }
  function compare() {
    guarded(async () => {
      const jobs = [];
      $('pair-out').textContent = '';
      for (const algorithm of ['fermat','trial']) {
        for (const n of ['203','221']) {
          speak('本地对照实验　' + (jobs.length+1) + ' / 4');
          jobs.push(await compute(algorithm,n));
        }
      }
      pair = jobs;
      const rows = jobs.map(({result:r,id}) => {
        const fermat = r.algorithm === 'fermat';
        const count = r.events.filter(e => e.kind === (fermat?'fermat_step':'trial_step')).length;
        if (!r.verified) throw Error('至少一项没有得到经验证的因子，请重新运行。');
        return '<tr><td>' + (fermat?'Fermat':'试除法')+'</td><td>'+esc(r.n)+' = '+r.factors.map(esc).join(' × ')+
          '</td><td><div class="checks"><b>'+count+' 次</b><i style="width:'+count*12+'%"></i></div></td><td>'+
          r.metrics.operations+'</td><td><button class="text-button" data-replay="'+id+'">逐步查看 ↗</button></td></tr>';
      });
      $('pair-out').innerHTML = '<div class="table-scroll"><table><thead><tr><th>方法</th><th>输入与验算</th><th>候选检查次数</th><th>算术调用</th><th>实验记录</th></tr></thead><tbody>'+
        rows.join('')+'</tbody></table></div><div class="findings-pair"><p><b>Fermat 看因子间距</b>两次都从 15 出发。203 的因子中点是 18，221 的因子中点恰好是 15。</p>'+
        '<p><b>试除法看最小因子</b>从 3 起只试奇数。203 试到 7 就停，221 还要继续试到 13。</p></div>'+
        '<p>每次上限 3 秒或 50,000 次调用，种子 42，采样记录。试除次数不含偶数预检。两种方法每轮成本不同，次数不能直接换算成耗时。</p><button class="text-button" id="pair-export">导出四次实验数据 ↓</button>';
    });
  }
  function save(name, data) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type:'application/json'}));
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  $('pair-out').onclick = e => {
    if (e.target.dataset.replay) fromJob(e.target.dataset.replay);
    if (e.target.id==='pair-export') save('FactorLab-203-221.json',pair);
  };
  $('predict').onclick = () => {
    stop();
    const f=frames()[cursor];
    paint(1);
    $('reason').hidden = $('decision').hidden = $('predict').hidden = true;
    $('quiz').hidden = false;
    $('quiz').innerHTML = '<b>'+esc(f.quiz.ask)+'</b><div>'+f.quiz.options.map((t,i)=>'<button data-index="'+i+'">'+esc(t)+'</button>').join('')+'</div><span></span>';
  };
  $('quiz').onclick = e => {
    if(!e.target.matches('button')) return;
    const f=frames()[cursor];
    const correct=Number(e.target.dataset.index)===f.quiz.correct;
    $('quiz').querySelector('span').textContent=correct?'答对了。'+f.quiz.tip:'再想一下。'+f.quiz.tip;
    e.target.className=correct?'correct':'wrong';
    if(correct) {
      $('quiz').querySelectorAll('button').forEach(b=>b.disabled=true);
      $('decision').hidden=false;
    }
  };
  $('walk').onclick = () => tab(false);
  $('compare').onclick = () => tab(true);
  $('run-pair').onclick = compare;
  $('source').onclick = () => { if (lesson) openSource(lesson.id,frames()[cursor].op_id); };
  $('save-lesson').onclick = () => { if(lesson) save('FactorLab-'+lesson.id.slice(0,8)+'.json',lesson); };
  $('learn-form').onsubmit = e => { e.preventDefault(); run(); };
  let exampleMode = true;
  $('learn-n').oninput = () => { exampleMode = false; };
  $('use-example').onclick = () => { exampleMode = true; $('learn-n').value=examples[$('method').value]; run(); };
  $('method').onchange = () => {
    if (exampleMode) $('learn-n').value=examples[$('method').value];
    run();
  };
  $('previous').onclick = () => move(cursor-1);
  $('next').onclick = () => move(cursor+1);
  $('play').onclick = play;
  $('rate').onchange = () => { lastTime = performance.now(); };
  $('restart').onclick = () => move(0);
  $('last').onclick = () => move(frames().length-1);
  $('seek').oninput = e => move(Number(e.target.value));
  $('derivation').ontoggle = () => { if ($('derivation').open) {stop();paint(1);} };
  $('ledger').ontoggle = historyRows;
  $('past').onclick = e => { const b=e.target.closest('button'); if (b) move(Number(b.dataset.go)); };
  function project(enabled) {
    document.body.classList.toggle('projecting',enabled);
    $('project').textContent = enabled?'退出投影　Esc':'⛶　投影模式';
    window.scrollTo(0,0);
  }
  $('project').onclick = () => project(!document.body.classList.contains('projecting'));
  document.addEventListener('keydown', e => {
    if (!active || document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key==='Escape') {
      if(document.body.classList.contains('cinema')) {stop();cinema(false);paint(1);return;}
      return project(false);
    }
    if ($('walk-panel').hidden || !lesson || e.target.matches('input,select,textarea')) return;
    if (e.key==='ArrowLeft') move(cursor-1);
    else if (e.key==='ArrowRight') move(cursor+1);
    else if (e.code==='KeyR') replay();
    else if (e.code==='Space' && (!e.target.matches('button,summary,a') || document.body.classList.contains('cinema'))) play();
    else return;
    e.preventDefault();
  });
  return { fromJob, onPage(page) {
    active = page==='learn';
    if (!active) {
      stop(); cinema(false); if (document.body.classList.contains('projecting')) project(false);
    } else if (!lesson && !busy) run();
    else if (lesson) paint(1);
  }};
}

