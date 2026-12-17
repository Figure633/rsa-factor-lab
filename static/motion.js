'use strict';

// A scene is a pure function of a recorded frame and normalized time.
// Keep arithmetic in BigInt. Only screen coordinates use floating point.
function drawFactorScene(ctx, lesson, index, progress) {
  const f=lesson.frames[index], v=f.visual||{}, kind=f.kind, n=BigInt(lesson.n);
  const prior=lesson.frames[index-1], t=progress;
  const white='#f3f9ff', sky='#80c3ff', mint='#65e9c0', amber='#ffc16a',
    muted='#a3bcd0', thin='#31566b', dark='#092333', coral='#ff9485';
  const sat=x=>Math.max(0,Math.min(1,x));
  const step=(start=0,end=1)=>{const h=sat((t-start)/(end-start));return h*h*(3-2*h);};
  const mix=(a,b,h)=>a+(b-a)*h;
  const ratio=(a,b)=>b===0n?0:Number(a*100000n/b)/100000;
  const val=(x,max=11)=>{const s=String(x);return s.length<=max?s:s.slice(0,max-5)+'…'+s.slice(-4);};
  const root=x=>{ if(x<2n)return x; let a=1n<<BigInt(Math.ceil(x.toString(2).length/2)); for(;;){const b=(a+x/a)/2n;if(b>=a)return a;a=b;} };
  function text(s,x,y,size=20,color=white,limit=590,weight=600) {
    ctx.font=weight+' '+size+'px "Microsoft YaHei", "Segoe UI", sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;
    ctx.fillText(String(s),x,y,limit);
  }
  function rect(x,y,w,h,c,r=0) {
    if(w<=0||h<=0)return;
    ctx.fillStyle=c;
    if(r && ctx.roundRect){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
    else ctx.fillRect(x,y,w,h);
  }
  function line(x,y,X,Y,c=thin,w=2) {
    ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();
  }
  function dot(x,y,r,c) {
    if(r<=0)return;
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();
  }
  function pulse(x,y,c,h) {
    dot(x,y,18-7*h,c+'2a');dot(x,y,9,c);dot(x,y,3.5,dark);
  }
  function appear(h,fn) {ctx.save();ctx.globalAlpha*=h;fn();ctx.restore();}
  function cell(x,y,u,c) {const g=Math.min(u*.15,1.4);rect(x+g/2,y+g/2,u-g,u-g,c,Math.min(1.6,u*.13));}
  function grid(x,y,u,w,h,c) {
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)cell(x+i*u,y+j*u,u,c);
  }
  function arrow(x,y,X,Y,h,color=mint) {
    line(x,y,X,Y,thin,2);
    const xx=mix(x,X,h),yy=mix(y,Y,h);
    line(x,y,xx,yy,color,3);
    ctx.save();ctx.translate(xx,yy);ctx.rotate(Math.atan2(Y-y,X-x));
    line(-8,-6,0,0,color,3);line(-8,6,0,0,color,3);ctx.restore();
  }
  function node(x,y,s,sub,c=white,h=1,width=146){
    appear(h,()=>{const yy=y+10*(1-h);rect(x-width/2,yy-29,width,58,'#173c50',12);
      text(s,x,yy,27,c,width-14);if(sub)text(sub,x,yy+55,18,muted,width+20,500);});
  }
  function flow(label,a,b,c,labels) {
    text(label,320,34,22,mint);
    node(108,112,a,labels[0],white);
    arrow(188,112,240,112,step(.03,.36));
    node(320,112,b,labels[1],amber,step(.23,.47));
    arrow(400,112,452,112,step(.46,.76));
    node(532,112,c,labels[2],mint,step(.67,.93));
  }
  function split(a,b) {
    const h=step(0,.68);
    text(val(n),320,41,35,white,480);
    for(const [k,value] of [[-1,a],[1,b]]){
      const x=320+141*k;
      arrow(320,70,x,125,h, k<0?mint:sky);
      node(x,162,val(value),'',k<0?mint:sky,step(.38,.8),195);
    }
    appear(step(.63,.96),()=>{ text('×',320,162,28,white);text('乘积核对通过',320,220,19,mint); });
  }
  function introSquare() {
    const a=root(n-1n)+1n, b=a-1n;
    const h=step(.08,.8);
    if(a<=34n) {
      const m=Number(a), u=174/m, x=52,y=34;
      grid(x,y+u,u,m-1,m-1,sky);
      for(let i=0;i<m;i++){
        const k=step(.1+i/m*.31,.47+i/m*.31);
        appear(k,()=>cell(x+u*i,y-(1-k)*28,u,mint));
        if(i)appear(k,()=>cell(x+u*(m-1)+(1-k)*30,y+u*i,u,mint));
      }
      text(m+' × '+m,x+87,228,18,mint);
    } else {
      const u=158;
      rect(55,51,u,u,sky,3);rect(55,51-14*h,u+14*h,14*h,mint);rect(55+u,51,14*h,u,mint);
      text('边长示意',140,228,16,muted);
    }
    text('最小的可用边长',442,37,21,muted);
    text(val(b)+'² = '+val(b*b),442,83,26,sky,330);
    arrow(442,108,442,139,h);
    appear(step(.38,.84),()=>text(val(a)+'² = '+val(a*a),442,168,29,mint,340));
    text('要让平方数至少达到 '+val(n),442,216,19,white,345);
  }
  // Rotate the left strip (a-b by a) and attach the bottom strip beside it.
  function rearrange(a,b,finished) {
    const w=a-b,H=a+b,u=Math.min(170/a,454/H,142/w,22);
    const left=320-a*u/2;
    if(!finished){
      const x=left, y=124-a*u/2;
      grid(x,y,u,w,a,mint);grid(x+w*u,y+b*u,u,b,w,sky);
      appear(1-step(.08,.6),()=>grid(x+w*u,y,u,b,b,amber));
      text('去掉 '+b+'²',119,80,23,amber,188);
      text('还剩 '+(a*a-b*b)+' 格',119,132,21,white,187);
      text('短边',522,75,19,muted);
      text(a+' − '+b+' = '+w,522,123,24,mint,176);
      appear(step(.55,.88),()=>{text('两块有一边相等',522,178,19,sky,178);
        line(x,y-9,x+w*u,y-9,mint,3);line(x+a*u+9,y+b*u,x+a*u+9,y+a*u,sky,3);});
      return;
    }
    // Start from the L, rotate the tall mint section into the final rectangle.
    const oldX=320-a*u/2, oldY=124-a*u/2;
    const endX=320-H*u/2, endY=124-w*u/2;
    const k=step(.03,.77), ease=step(.17,.86);
    ctx.save();
    ctx.translate(mix(oldX+w*u/2,endX+a*u/2,k)-45*Math.sin(k*Math.PI),
                  mix(oldY+a*u/2,endY+w*u/2,k)-26*Math.sin(k*Math.PI));
    ctx.rotate(-Math.PI/2*k);grid(-w*u/2,-a*u/2,u,w,a,mint);ctx.restore();
    grid(mix(oldX+w*u,endX+a*u,ease)+30*Math.sin(ease*Math.PI),mix(oldY+b*u,endY,ease),u,b,w,sky);
    appear(step(.68,.98),()=>{
      const top=endY-15;
      line(endX,top,endX+H*u,top,white);
      for(const xx of [endX,endX+a*u,endX+H*u])line(xx,top-4,xx,top+4,white);
      text(a+' + '+b+' = '+H,320,top-24,24,white);
      text(w,endX-25,124,24,mint);
      text(w+' × '+H+' = '+(w*H),320,endY+w*u+38,26,mint);
    });
  }
  function squares() {
    const a=BigInt(v.a), b=BigInt(v.b), d=BigInt(v.delta);
    if(f.line===4 && a<=36n && b>0n)return rearrange(Number(a),Number(b),false);
    if(f.line===4)return flow('平方差分解',val(a-b),'×',val(a+b),['a − b','相乘','a + b']);
    if(f.line===5){
      const h=step(.14,.77);
      text('排除当前候选值',320,35,21,muted);
      line(58,129,582,129,thin,4);
      for(let i=0;i<4;i++){
        const x=88+i*155;
        line(x,117,x,141,white,2);
        text(val(a+BigInt(i)),x,170,i===1?28:23,i===1?mint:muted,133);
      }
      line(88,129,88+155*h,129,mint,5);pulse(88+155*h,129-50*Math.sin(h*Math.PI),mint,h);
      appear(step(.5,.96),()=>{text('a + 1',243,85,20,mint);text('用新的 a 再求一次差',320,218,19,white);});return;
    }
    if(a>34n || d>550n || !d) {
      const lo=b*b,hi=(b+1n)**2n;
      const h=step(.05,.85), pos=116+408*h*ratio(d-lo,hi-lo);
      text('相邻平方数之间的位置',320,32,20,muted);
      line(116,125,524,125,thin,6);
      for(const [x,s] of [[116,lo],[524,hi]]){line(x,107,x,143,mint,3);text(val(s),x,174,22,mint,205);}
      line(116,125,pos,125,amber,5);pulse(pos,125,amber,h);text(val(d),pos,83,24,amber,218);
      if(f.line===3)text(d===lo?'与左端点重合':'差值落在两点之间',320,218,20,white);
      return;
    }
    const A=Number(a),B=Number(b),D=Number(d), u=174/A;
    const left=52,top=35, right=497;
    const check=f.line===3, hit=v.square;
    const side=Math.max(1,B), z=Math.min(144/(side+1),23);
    const ox=right-side*z/2,oy=114-side*z/2;
    const blanks=[], kept=[];
    for(let y=0;y<A;y++)for(let x=0;x<A;x++){
      const excess=hit ? y<B && x>=A-B : y*A+x>=Number(n);
      (excess?blanks:kept).push([x,y]);
    }
    const rise=step(0,.45);
    for(const [x,y] of kept)cell(left+x*u,top+y*u,u,mint);
    for(let j=0;j<D;j++){
      const [x,y]=blanks[j], offset=j/Math.max(D,1);
      const move=check?step(offset*.48,.45+offset*.48):0;
      const spare=Math.min(12,z,230/Math.max(1,D-B*B));
      const tx=j<B*B?ox+j%side*z:right-(D-B*B)*spare/2+(j-B*B)*spare;
      const ty=j<B*B?oy+Math.floor(j/side)*z:191;
      const size=j<B*B?z:spare;
      cell(left+x*u,top+y*u,u,thin);
      const add=check?1:step(offset*.54,.38+offset*.54);
      appear(add,()=>cell(mix(left+x*u,tx,move),mix(top+y*u,ty,move)-Math.sin(move*Math.PI)*31-(1-add)*22,
         mix(u,size,move),check&&j>=B*B?coral:amber));
    }
    text(A+' × '+A,left+87,17,17,muted);
    text(n+' 格',left+87,227,19,mint);
    if(!check){
      arrow(265,124,345,124,rise,amber);
      text('多出的面积',right,61,22,muted);
      appear(step(.23,.85),()=>text(D+' 格',right,121,45,amber));
      text('能拼成正方形吗？',right,192,19,white,242);
    }else{
      text(B+' × '+B,right,23,20,amber);
      arrow(268,124,342,124,step(.02,.56),amber);
      appear(step(.72,.99),()=>text(hit?'正好拼成正方形':'还多 '+(D-B*B)+' 格',right,225,20,hit?mint:coral,248));
    }
  }
  function trial(){
    const d=BigInt(v.divisor), r=BigInt(v.remainder), q=n/d;
    if(n>600n||d>35n||q>88n)
      return flow('按每组 '+val(d)+' 个分组',val(n),val(q),val(r),['总数','完整组数','余数']);
    const count=Number(q), per=Number(d), cols=Math.min(count,Math.max(1,Math.round(Math.sqrt(count*2.6*per))));
    const rows=Math.ceil(count/cols), gap=4, u=Math.min((397-gap*cols)/cols, (181-gap*rows)/(rows*per),26);
    const x0=225-(u+gap)*cols/2, y0=125-(u*per+gap)*rows/2;
    text('每列 '+per+' 个',225,19,18,muted);
    for(let i=0;i<count;i++){
      let h=step(.58*i/count,.3+.58*i/count);
      for(let j=0;j<per;j++) {
        const id=i*per+j;
        cell(mix(35+id%24*14,x0+i%cols*(u+gap),h),mix(35+Math.floor(id/24)*6,y0+Math.floor(i/cols)*(u*per+gap)+j*u,h),mix(6,u,h),i%2?sky:mint);
      }
    }
    text(count+' 个完整组',225,227,19,mint);
    line(447,29,447,218,thin);
    text('余数',535,53,21,muted);
    appear(step(.53,.93),()=>{
      text(r,535,116,46,r?amber:mint);
      for(let j=0;j<Number(r);j++)cell(535-8*Math.min(8,Number(r))+j%8*16,157+Math.floor(j/8)*15,14,amber);
      if(!r)text('刚好分完',535,178,20,mint);
    });
  }
  function gcdScene(a,b){
    let x=BigInt(a), y=BigInt(b);
    if(x<0n)x=-x;
    if(y<0n)y=-y;
    if(x<y)[x,y]=[y,x];
    const terms=[x,y];
    while(y){[x,y]=[y,x%y];terms.push(y);}
    const chain=terms.length>6?[terms[0],null,...terms.slice(-4)]:terms;
    const m=chain.length, space=528/(m-1);
    text('辗转相除'+(terms.length>6?'　·　省略中间若干轮':''),320,32,21,muted);
    for(let i=0;i<m;i++){
      const xx=56+i*space, u=i/(m-1),h=step(u*.68,u*.68+.23),last=i===m-2;
      if(i)arrow(xx-space+15,116,xx-16,116,h,sky);
      appear(h,()=>{
        pulse(xx,116,last?mint:i<2?sky:amber,h);
        text(chain[i]===null?'…':val(chain[i],8),xx,i%2?159:72,last?25:22,last?mint:white,Math.min(space*1.6,107));
      });
    }
    appear(step(.67,1),()=>text('最大公约数  =  '+val(x),320,214,23,mint));
  }
  function rho(){
    if(kind==='rho_start'){
      const c=BigInt(v.c), a=BigInt(v.seed_point), b=(a*a+c)%n;
      flow('迭代规则演示',val(a),'t² + '+val(c,7),val(b),['起点','取模前','模 n 后的下一项']);return;
    }
    if(v.phase==='batch' && !v.product) {
      flow('已保留的批次记录',val(v.x),v.batch+' 项',val(v.y),['固定值','本批项数','末值']);return;
    }
    const dist=BigInt(v.x)-BigInt(v.y);
    const D=BigInt(v.product??(dist<0n?-dist:dist));
    if(f.line===3)return gcdScene(D,n);
    if(f.line>3)return flow('根据最大公约数分支',val(D),val(v.g),f.line===4?'继续':f.line===5?'重查':'取因子',['待检查的值','gcd','本次判断']);
    const items=v.details?.length?v.details:[[v.y,String(D),String(D)]];
    const idx=Math.min(items.length-1,Math.round(step(0,.89)*(items.length-1)));
    const [y,d,p]=items[idx], count=items.length;
    text('固定 x = '+val(v.x)+'　·　'+(v.phase==='batch'?'按批计算差积':'计算一个差值'),320,25,20,mint);
    const dx=522/Math.max(count,2), start=320-dx*(count-1)/2;
    if(count>1)line(start,101,start+dx*(count-1),101,thin,4);
    items.forEach(([value],i)=>{
      const px=start+dx*i;
      dot(px,101,7,i<=idx?sky:thin);
      text(val(value,7),px,67,17,i<=idx?white:muted,dx-4);
    });
    pulse(start+dx*step(0,.89)*(count-1),101,amber,1);
    text('|'+val(v.x)+' − '+val(y)+'| = '+val(d),320,147,23,white);
    text((v.phase==='batch'?'当前差积 mod n = ':'差值 = ')+val(p),320,188,22,amber);
    text(v.batch>count?'仅展开前 '+count+' 项，整批结果为 '+val(v.product):'第 '+(idx+1)+' 项  /  '+count,320,226,17,muted);
  }
  function powers(){
    const plus=f.algorithm==='pplus1', a=plus?2n:1n;
    if(kind==='base_start'||kind==='lucas_start'){
      const k=BigInt(v.base||v.P);
      return gcdScene(plus?k*k-4n:k,n);
    }
    if(f.line===4)return gcdScene(BigInt(v.value)-a,n);
    const op=plus?'Lucas V':'模幂';
    flow('用素数幂更新当前值',val(v.before),op,val(v.value),['原值','指数 '+v.multiplier,'模 '+val(n,8)+' 后']);
    appear(step(.7,1),()=>text('下一步检查它与 '+a+' 的差',320,218,19,sky));
  }
  function curve(){
    if(kind==='curve_end'){
      if(v.operand && /^-?\d+$/.test(v.operand))return gcdScene(v.operand,n);
      return flow('本条曲线的结果','曲线 '+v.curve,'检查',v.factor?val(v.factor):'结束',['本轮','公因子',v.factor?'找到因子':'未命中']);
    }
    if(v.x==null)return flow('点乘结束','P','× '+v.multiplier,'∞',['当前点','倍数','无穷远点']);
    const pts=[];
    for(let j=index;j>=0&&pts.length<8;j--){
      const p=lesson.frames[j].visual;
      if(!p||p.curve!==v.curve||p.x==null)break;
      pts.unshift([35+294*ratio(BigInt(p.x),n),210-172*ratio(BigInt(p.y),n)]);
    }
    for(let j=0;j<=4;j++){
      line(35,210-43*j,329,210-43*j,thin,1);line(35+73.5*j,38,35+73.5*j,210,thin,1);
    }
    text('y',22,31,16,muted);text('x',346,211,16,muted);
    text('模 n 的点坐标',182,229,16,muted);
    pts.forEach(([x,y],i)=>{
      if(i){
        const [px,py]=pts[i-1],h=i===pts.length-1?step(.03,.82):1;
        ctx.setLineDash([5,5]);line(px,py,mix(px,x,h),mix(py,y,h),sky);ctx.setLineDash([]);
      }
      if(i<pts.length-1)dot(x,y,6,sky);
      else appear(step(.35,.88),()=>pulse(x,y,mint,step(.36,.95)));
    });
    text(kind==='curve_start'?'选定起点':'点乘  × '+v.multiplier,483,49,22,mint);
    appear(step(.18,.8),()=>{
      text('x = '+val(v.x),483,100,23,white,245);text('y = '+val(v.y),483,140,23,white,245);
    });
    text('虚线仅表示更新顺序',483,200,17,muted,256);
  }
  function sieve() {
    if(kind==='dependency'){
      text('两个平方除以 n，余数相同',320,31,21,mint);
      node(103,108,val(v.X)+'²','左边',white);
      node(537,108,val(v.Y)+'²','右边',white);
      arrow(189,108,239,108,step(.03,.6));arrow(451,108,401,108,step(.03,.6));
      node(320,108,val(BigInt(v.X)**2n%n),'共同余数',amber,step(.54,.89));return;
    }
    if(kind==='qs_gcd'){
      text('分别取最大公约数',320,26,21,mint);
      for (const [i,sym,g] of [[0,'−',v.minus],[1,'+',v.plus]]) {
        const y=88+i*90;
        text('gcd('+(i?'':'|')+val(v.X,7)+' '+sym+' '+val(v.Y,7)+(i?'':'|')+', '+val(n,8)+')',174,y,21,white,305);
        arrow(341,y,402,y,step(i*.33,.38+i*.33));
        appear(step(.22+i*.33,.6+i*.33),()=>text(val(g),501,y,30,BigInt(g)>1n&&BigInt(g)<n?mint:amber,165));
      }return;
    }
    if(kind==='sieve_block')return flow('筛选进度',val(v.relations),'消元',val(v.rank),['关系数','按位异或','秩']);
    if(kind==='factor_base'){
      const arr=v.bases;
      text('因子基  ·  共 '+v.size+' 个素数',320,50,23,white);
      arr.forEach((x,i)=>{const dx=550/arr.length;appear(step(i*.06,i*.06+.34),()=>{
        dot(320+(i-(arr.length-1)/2)*dx,124,Math.min(dx*.42,34),'#225369');
        text(x,320+(i-(arr.length-1)/2)*dx,124,23,mint,dx*.8);});});
      text(v.size>10?'展示前 10 个素数':'只用这些素数试着分解 Q(x)',320,203,19,muted);return;
    }
    const a=BigInt(v.parity), piv=v.pivot_row!=null?BigInt(v.pivot_row):null;
    const relation=kind==='relation',m=relation?v.bases.length:Math.min(10,Math.max(4,a.toString(2).length));
    text(relation?'按素数查看指数的奇偶性':piv===null?'保存主元，等待后续消元':'同一列的两个 1 相消',320,23,21,white);
    for(let j=0;j<m;j++){
      const bit=relation?j:Math.max(m,a.toString(2).length)-1-j;
      const dx=Math.min(79,448/m), xx=388+(j-(m-1)/2)*dx;
      const high=Number(a>>BigInt(bit)&1n),other=piv===null?0:Number(piv>>BigInt(bit)&1n);
      const h=step(.48*j/m,.48*j/m+.45);
      const draw=(y,s,c)=>{rect(xx-dx*.42,y-18,dx*.84,36,c,5);text(s,xx,y,19,white,dx*.73);};
      draw(68,relation?v.bases[j]:high,relation?'#245268':high?'#176f63':'#234358');
      if(relation||piv!==null)draw(124,relation?v.powers[j]:other,other?'#93521c':'#234358');
      else text(bit===v.pivot?'↑':'·',xx,122,22,amber);
      appear(h,()=>draw(184-20*(1-h),high^other,(high^other)?'#117969':'#234358'));
    }
    line(158,153,615,153,muted,1);
    text(relation?'素数':'当前行',82,68,19,sky);
    text(relation?'指数':piv===null?'主元列':'异或行',82,124,19,amber);
    text(relation?'奇偶位':'结果',82,184,19,mint);
    text(relation?'按因子基顺序，1 表示奇数，0 表示偶数':a.toString(2).length>10?'仅展示最高 10 位':'按二进制高位到低位排列',320,228,16,muted);
  }

  ctx.save();
  ctx.scale(ctx.canvas.width/640,ctx.canvas.height/248);
  const bg=ctx.createLinearGradient(0,0,640,248);
  bg.addColorStop(0,'#102e42');bg.addColorStop(1,'#071e30');rect(0,0,640,248,bg);
  for(let x=10;x<640;x+=20)for(let y=10;y<248;y+=20)dot(x,y,.9,'#264459');
  if(kind==='factor'){
    const p=prior?.visual;
    if(prior?.kind==='fermat_step'&&p.square&&Number(p.a)<=36&&Number(p.b)>0)
      rearrange(Number(p.a),Number(p.b),true);
    else split(v.factor,v.cofactor);
  }else if(kind==='fermat_step' && v.a!=null)squares();
  else if(kind==='trial_step')trial();
  else if(kind==='rho_step'||kind==='rho_start')rho();
  else if(kind && ['pminus1','pplus1'].includes(f.algorithm))powers();
  else if(kind && f.algorithm==='ecm')curve();
  else if(kind && f.algorithm==='qs')sieve();
  else if(!kind&&f.line===1&&f.algorithm==='fermat'&&n%2n && lesson.methods.fermat.code.length>1)introSquare();
  else if(!kind&&f.line===1&&f.algorithm==='trial'&&n%2n && lesson.methods.trial.code.length>1)
    flow('确定奇数候选区间','3','…',val(root(n)),['从 3 出发','每次加 2','上界']);
  else {
    const s=lesson.methods[f.algorithm];
    text(s.name,320,35,21,mint);
    const h=step(0,.77);
    text('n = '+val(n,17),320,108,37,white);
    line(90,153,550,153,thin,3);line(90,153,90+460*h,153,mint,3);pulse(90+460*h,153,mint,h);
    appear(step(.3,.86),()=>text(f.line===1&&s.code.length>1?s.code[0]:f.title,320,207,21,amber,565));
  }
  rect(0,245,640*sat(t),3,mint);
  ctx.restore();
}

