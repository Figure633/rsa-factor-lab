'use strict';

// Uses the same job ids as Single, including history and exports.
function createClassroom({$, esc, api, post, switchPage, openSource, archive = null}) {
  const examples = {fermat:'203', trial:'203', rho:'8051', pminus1:'299', pplus1:'299',
    ecm:'10403', qs:'24961', adaptive:'1000036000099', round_robin:'8051'};
  // These tiny examples illustrate the idea, independently of the selected input.
  const guides = {
    fermat: {
      title:'把一个数看成两个正方形的面积差',
      goal:'分解就是把一个数写成两个大于 1 的整数相乘。平方差法先找一个大正方形，再试着挖掉一个小正方形。',
      steps:['从能装下目标格数的最小正方形开始。','用总格数减去目标格数。多出的格子如果拼不成正方形，就把大正方形的边长加 1。','如果恰好拼成正方形，把两条边长相减、相加，就得到两个乘数。检查它们都大于 1。'],
      math:'25 − 4 = 21\n(5 − 2) × (5 + 2) = 21',
      note:'5 行 5 列有 25 格。去掉 2 行 2 列，还剩 21 格。把剩下的两块拼起来，正好是 3 行 7 列。'
    },
    trial: {
      title:'从小到大，找能刚好分完的组数',
      goal:'如果一堆物品能平均分成几组，一件都不剩，那么组数和每组的数量就是一对因子。',
      steps:['先试能否平均分成两组。如果不能，后面只需要试奇数。','从 3 开始，每次增加 2。只要除完还有余数，就继续。','余数是 0 时，用组数乘每组的数量验算。成对的因子中至少有一个不超过原数的平方根。'],
      math:'35 ÷ 3 = 11 余 2\n35 ÷ 5 = 7',
      note:'分成 3 组还多 2 个，分成 5 组刚好每组 7 个。所以 35 = 5 × 7。'
    },
    rho: {
      title:'利用相同的余数找出公因子',
      goal:'两个数除以同一个数时，如果余数相同，做减法就能把余数消掉。我们利用这条规律寻找隐藏的因子。',
      steps:['按固定规则产生一串数，选出其中两个做减法，也可以把几组差相乘再检查。','找出能同时整除差值和原数的最大正整数，叫作最大公约数，记作 gcd。','得到 1 就继续。得到原数就回查或重试。得到两者之间的数，就找到了因子。'],
      math:'17 − 7 = 10\ngcd(10, 15) = 5',
      note:'17 和 7 除以 5 都余 2。相减得到 10，10 和 15 都能被 5 整除，即使事先不知道 5，也能用最大公约数找出它。'
    },
    pminus1: {
      title:'利用幂的余数回到 1 的时刻',
      goal:'把同一个数连续相乘，每次只看余数。对某个隐藏的素因子 p，余数可能回到 1。',
      steps:['依次用小素数的幂来扩大指数，希望它包含 p − 1 所需的因子。','当余数回到 1，减去 1 就得到 p 的倍数。','用它与原数求最大公约数。结果大于 1 且小于原数才有用，否则继续或换底数。'],
      math:'2⁴ − 1 = 15\ngcd(15, 35) = 5',
      note:'2 的四次方是 16，除以 5 余 1。减 1 后，15 和 35 的最大公约数就是 5。'
    },
    pplus1: {
      title:'用递推数列寻找回到 2 的位置',
      goal:'递推就是用前面的数算出下一个数。这里用一类叫 Lucas 的数列，检查数列里的值是否留下了因子的线索。',
      steps:['选择初始参数，按规则更新数列。在适当条件下，序号是隐藏素因子 p 加 1 的倍数时，数列值除以 p 余 2。','把当前值减去 2，再和原数求最大公约数。','如果得到的数介于 1 和原数之间，就拿它验算。否则继续或换参数。'],
      math:'2，3，7，18，47\ngcd(47 − 2, 21) = 3',
      note:'从 2 和 3 出发，每次用后一个数乘 3 再减前一个数。47 减去 2 得到 45，45 和 21 的最大公约数是 3。'
    },
    ecm: {
      title:'从一次做不下去的除法中找到因子',
      goal:'在椭圆曲线上组合两个点时，有时需要做一种只看余数的除法。分母与原数有公共因子时，这一步就可能做不下去。',
      steps:['选一条曲线和一个起点，按规则反复组合点。','需要做除法时，检查分母和原数的最大公约数。','结果为 1 就可以继续。若它在 1 和原数之间，就找到了因子。如果是原数本身，就需要重试。'],
      math:'gcd(6, 15) = 3\n15 = 3 × 5',
      note:'只看除以 15 的余数，6 乘任何整数都不可能余 1，因为 6 和 15 都是 3 的倍数。这个障碍反而指出了因子 3。'
    },
    qs: {
      title:'把分散的数配成一个完全平方数',
      goal:'一个整数的平方，分解成素数后，每种素数都会成对出现。二次筛利用这个特点，把几条线索拼在一起。',
      steps:['收集一些能用小素数分解的差值，记录每种素数出现了奇数次还是偶数次。','挑出一组差值，让乘积里每种素数都出现偶数次，这样乘积就能开出整数平方根。','由此得到两个平方除以原数余数相同的关系。用两数的和或差找公因子，只得到 1 或原数就换一组。'],
      math:'12 × 3 = 36\n2² × 3² = 6²',
      note:'12 里面有两个 2 和一个 3。再乘一个 3，两种素数都配成了对。动画里标出的奇偶性就是为了找这样的组合。'
    },
    adaptive: {
      title:'按整数的大小分配尝试机会',
      goal:'不同方法擅长处理不同结构。调度器决定先尝试哪一种方法，以及每种方法可以用多少时间和运算次数。',
      steps:['先看整数写成二进制需要多少位，据此确定各方法的预算比例。','按顺序尝试，保留每一轮的状态与开销，没找到就把剩余预算交给后面的方法。','找到因子就验算。总预算用完就停止，不能因此断定原数是素数。'],
      math:'同一份总预算\n不同的分配比例',
      note:'就像把一节课分给几种解法。某种方法先试一小段时间，没得到答案就留出时间试别的方法。'
    },
    round_robin: {
      title:'给七种方法相同的预算比例',
      goal:'轮转调度按固定顺序尝试各种方法。把它和自适应调度放在一起，可以观察预算分配方式的影响。',
      steps:['先确定总时长和允许的算术调用次数。','七种方法按相同权重依次尝试。看完当前方法的停止原因，再转到下一种。','一旦找到有效因子就停止。全部尝试未命中时，保留每轮记录。'],
      math:'7 种方法\n每种权重为 1/7',
      note:'权重相同不代表实际用时相同。某种方法提前找到答案，后面的方法就不必运行。'
    }
  };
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
    else if(lesson && $('method-guide').hidden) paint(1);
    $('walk').setAttribute('aria-pressed', String(!compare));
    $('compare').setAttribute('aria-pressed', String(compare));
    $('walk-panel').hidden = compare;
    $('compare-panel').hidden = !compare;
  }
  function showGuide(open) {
    if (!lesson) return;
    stop();
    cinema(false);
    $('method-guide').hidden = !open;
    $('replay-panel').hidden = $('source').hidden = $('review-guide').hidden = open;
    if (open) {
      const intro = guides[lesson.algorithm];
      $('guide-method').textContent = '算法思路　/　' + $('method').selectedOptions[0].textContent;
      $('guide-title').textContent = intro.title;
      $('guide-goal').textContent = intro.goal;
      $('guide-steps').innerHTML = intro.steps.map(t => '<li>'+esc(t)+'</li>').join('');
      $('guide-math').textContent = intro.math;
      $('guide-note').textContent = intro.note;
      $('begin-steps').textContent = cursor ? '继续第 ' + (cursor+1) + ' 步 →' : '开始逐步演示 →';
    } else {
      show(cursor);
      $('stage-title').setAttribute('tabindex', '-1');
      $('stage-title').focus({preventScroll:true});
    }
    if (active) window.scrollTo(0,0);
  }
  $('begin-steps').onclick = () => showGuide(false);
  $('review-guide').onclick = () => showGuide(true);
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
    showGuide(true);
    tab(false);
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
    if (!$('method-guide').hidden) {
      if (e.key==='ArrowRight' || (e.code==='Space' && !e.target.matches('button,summary,a'))) {
        e.preventDefault();
        showGuide(false);
      }
      return;
    }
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
    else if (lesson && $('method-guide').hidden) paint(1);
  }};
}

