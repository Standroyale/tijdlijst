/* Tijdlijst - animatie 026 "Het melkmeisje" (Vermeer, 1660)
   Beat 1: de melk stroomt echt, licht en stofjes dansen in de straal uit het raam. Het blauw van de schort
   loopt weg; een lapis-lazulisteen valt in een koperen vijzel, wordt fijngestampt, en het blauwe poeder
   stroomt terug in de schort, die ultramarijn oplicht. Gouden munten vallen rinkelend op stapels (peperduur).
   Beat 2: we zoomen uit: het schilderij hangt aan Vermeers eigen muur en wordt één klein lijstje tussen
   34 andere; een teller loopt naar 35. Het melkmeisje licht op en we zoomen er weer in.
   render(t) is een pure functie van t. */
(function () {
  'use strict';
  var PA = 730 / 820;            // beeldverhouding schilderij (breed / hoog)

  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lin(t, a, b) { return cl((t - a) / (b - a), 0, 1); }
  function sm(x) { return x * x * (3 - 2 * x); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function eout(x) { return 1 - (1 - x) * (1 - x) * (1 - x); }
  function bump(x) { return x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x); }
  function backOut(x) { var c = 1.9; x -= 1; return 1 + (c + 1) * x * x * x + c * x * x; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- wereld: X = u*PA, Y = v (schilderij-hoogtes) ---------- */
  var SHELF_Y = .548;                                          // bovenkant van de eikenhouten plank
  var SHELF_X0 = .748 * PA, SHELF_X1 = 1.06 * PA, SHELF_T = .018;
  var MORT = { x: .853 * PA, y: SHELF_Y, w: .116, h: .084 };   // vijzel (onderkant midden)
  var RIMY = MORT.y - MORT.h;                                  // midden van de rand
  var COIN_R = .020, COIN_T = .0056, COIN_RY = .13;
  var STACKS = [{ x: .768 * PA, y: SHELF_Y + .002 }, { x: .944 * PA, y: SHELF_Y + .002 }];
  // hier landt het poeder: vier plekken langs de bovenrand van de schort
  var SEEDS = [[.655 * PA, .585], [.705 * PA, .645], [.600 * PA, .556], [.690 * PA, .735]];
  var FO = SEEDS[0];
  var PW0 = [MORT.x, RIMY - .012], PWC = [.72 * PA, .25], PW1 = FO;

  // 35 schilderijen (7 x 5) dicht op elkaar, met veel lege muur eromheen: zo weinig zijn het
  var GX = 1.20, GY = 1.30, GC = [PA / 2, .5];
  var GRID_CY = .95, GRID_HS = 10.4;
  var POP0 = 9050, POPD = 30;
  var HITS = [3870, 4110, 4350, 4590], STONE_SC = [1, .74, .52, .30, 0], HEAP_SC = [0, .3, .55, .8, 1];
  var HI0 = 10500, HI1 = 10900;                                // het melkmeisje licht op

  /* ---------- camera: [t, X, Y, Hs (schermhoogte in wereld), glad?] ---------- */
  var CAM = [
    [0,     .300 * PA, .500, .440, 0],
    [1350,  .335 * PA, .540, .360, 1],
    [2750,  .566 * PA, .500, .580, 0],
    [7900,  .564 * PA, .507, .560, 0],
    [9450,  GC[0],     GRID_CY, GRID_HS, 0],
    [11150, GC[0],     GRID_CY + .10, GRID_HS * 1.05, 0],
    [12850, GC[0],     .600, 1.42, 0]
  ];
  var CAMT = (function () {
    var n = CAM.length, T = [];
    for (var i = 0; i < n; i++) {
      if (!CAM[i][4] || i === 0 || i === n - 1) { T.push([0, 0, 0]); continue; }
      var a = CAM[i - 1], b = CAM[i + 1], dt = b[0] - a[0];
      T.push([(b[1] - a[1]) / dt, (b[2] - a[2]) / dt, (Math.log(b[3]) - Math.log(a[3])) / dt]);
    }
    return T;
  })();
  function camRaw(t) {
    var n = CAM.length;
    if (t <= CAM[0][0]) return [CAM[0][1], CAM[0][2], CAM[0][3]];
    if (t >= CAM[n - 1][0]) {
      var L = CAM[n - 1], e = (t - L[0]) / 1000;
      return [L[1], L[2] + .004 * Math.sin(e * 1.1), L[3] * (1 - .012 * sm(Math.min(1, e / 1.2)) + .004 * Math.sin(e * 1.4))];
    }
    for (var i = 0; i < n - 1; i++) {
      var a = CAM[i], b = CAM[i + 1];
      if (t <= b[0]) {
        var dt = b[0] - a[0], k = (t - a[0]) / dt, k2 = k * k, k3 = k2 * k;
        var h00 = 2 * k3 - 3 * k2 + 1, h10 = k3 - 2 * k2 + k, h01 = -2 * k3 + 3 * k2, h11 = k3 - k2;
        var ta = CAMT[i], tb = CAMT[i + 1];
        var x = h00 * a[1] + h10 * dt * ta[0] + h01 * b[1] + h11 * dt * tb[0];
        var y = h00 * a[2] + h10 * dt * ta[1] + h01 * b[2] + h11 * dt * tb[1];
        var lz = h00 * Math.log(a[3]) + h10 * dt * ta[2] + h01 * Math.log(b[3]) + h11 * dt * tb[2];
        return [x, y, Math.exp(lz)];
      }
    }
  }
  function camAt(t, A) {
    var c = camRaw(t), Hs = c[2], vw = A * Hs, m = .006;
    var cover = PA / A;
    var w = 1 - sm(lin(Hs / cover, .94, 1.12));         // zolang we "in" het schilderij zitten: binnen de randen blijven
    var cx = vw < PA - 2 * m ? cl(c[0], vw / 2 + m, PA - vw / 2 - m) : PA / 2;
    var cy = Hs < 1 - 2 * m ? cl(c[1], Hs / 2 + m, 1 - Hs / 2 - m) : .5;
    return [lerp(PA / 2, cx, w), lerp(c[1], cy, w), Hs];   // buiten het doek: altijd mooi gecentreerd
  }

  /* ---------- tijdlijn beat 1 ---------- */
  function drainK(t) { return t > 7000 ? 0 : sm(lin(t, 2450, 3150)); }
  function fillK(t) { var x = lin(t, 5000, 6850); return t > 7000 ? 0 : x * (1.25 - .25 * x); }
  function glowK(t) {
    var a = sm(lin(t, 1650, 2050)) * (1 - sm(lin(t, 2350, 2650)));
    var b = sm(lin(t, 5000, 5900)) * (1 - .72 * sm(lin(t, 6500, 8000))) * (1 - sm(lin(t, 8000, 9200)));
    return Math.max(a, b);
  }
  function sheen(t) {   // [positie, sterkte]
    if (t < 2700) return [lerp(.45, 1.55, lin(t, 1650, 2500)), bump(lin(t, 1650, 2500))];
    if (t < 7600) return [lerp(.45, 1.55, lin(t, 6050, 7000)), bump(lin(t, 6050, 7000)) * .8];
    return [lerp(.45, 1.55, lin(t, 12900, 13900)), bump(lin(t, 12900, 13900)) * .35];
  }
  function objA(t) { return 1 - sm(lin(t, 7650, 8050)); }     // vijzel, munten verdwijnen voor de uitzoom

  /* ---------- shaders ---------- */
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform sampler2D uTex,uMask;',
    'uniform vec2 uRes,uFO,uSh;uniform vec4 uCam;uniform float uT,uDrain,uFill,uGlow,uHi,uLive;',
    'const float PA=' + PA.toFixed(5) + ';',
    SEEDS.map(function (s, i) { return 'const vec2 uS' + i + '=vec2(' + s[0].toFixed(5) + ',' + s[1].toFixed(5) + ');'; }).join(''),
    'float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
    'float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}',
    'float boxd(vec2 p,vec2 c,vec2 h){vec2 q=abs(p-c)-h;return length(max(q,0.))+min(max(q.x,q.y),0.);}',
    'vec3 painting(vec2 P,float T){',
    ' vec2 uv=clamp(vec2(P.x/PA,P.y),0.,1.);',
    ' vec3 c=texture2D(uTex,uv).rgb;',
    ' vec4 mk=texture2D(uMask,uv);',
    // licht uit het raam: wolkjes trekken voorbij -> het licht ademt en flakkert zacht
    ' float fl=.55*vn(vec2(T*1.6,.5))+.30*vn(vec2(T*4.3,3.1))+.15*vn(vec2(T*9.,7.7));',
    ' float cld=.6*vn(vec2(T*.9,11.3))+.4*vn(vec2(T*2.1,5.9));',   // wolken die voorbij het raam trekken
    ' c*=1.+mk.g*(fl-.5)*.45*uLive;',
    ' float wl=exp(-dot((P-vec2(.60,.30))/vec2(.42,.40),(P-vec2(.60,.30))/vec2(.42,.40)));',
    ' c*=1.+(cld-.5)*.20*wl*uLive;',
    ' vec2 wq=P-vec2(.02,.17);vec2 dir=normalize(vec2(1.,.62));',
    ' float al=dot(wq,dir),pe=dot(wq,vec2(-dir.y,dir.x));',
    ' float shaft=exp(-pow(pe/(.05+.20*al),2.))*smoothstep(0.,.10,al)*exp(-al*1.9)*(1.-mk.g);',
    ' shaft*=.75+.5*vn(vec2(pe*14.-T*.25,al*2.));',
    ' c=1.-(1.-c)*(1.-vec3(1.,.90,.70)*shaft*(.13+.08*fl+.10*cld)*uLive);',
    // stofjes in de lichtstraal
    ' vec2 dq=P/.026+vec2(-T*.35,T*.22);vec2 ci=floor(dq),fq=fract(dq);float hh=h21(ci);',
    ' vec2 mp=vec2(h21(ci+1.7),h21(ci+5.3))*.6+.2+.16*vec2(sin(T*.8+hh*20.),cos(T*.6+hh*13.));',
    ' float md=length(fq-mp)*.026;',
    ' float mote=smoothstep(.0018,.0004,md)*step(.78,hh)*(.35+.65*sin(T*2.3+hh*40.));',
    ' c+=vec3(1.,.94,.78)*mote*smoothstep(.12,.6,shaft)*.55*uLive;',
    // melkstraal
    ' if(uv.x>.318&&uv.x<.356&&uv.y>.566&&uv.y<.632){',
    '  float sv=clamp((uv.y-.586)/.036,0.,1.);',
    '  float wob=.00045*sin(T*13.+uv.y*300.)+.0003*sin(T*21.7+uv.y*520.);',
    '  float sx=.3368+.0012*sv+wob*sv;',
    '  float hw=mix(.0031,.0022,sv)*(1.+.14*sin(uv.y*900.-T*30.));',
    '  float dx=uv.x-sx;',
    '  float m=smoothstep(hw,hw*.30,abs(dx))*smoothstep(.580,.588,uv.y)*smoothstep(.6245,.6195,uv.y);',
    '  float f1=vn(vec2(uv.x*1600.,uv.y*240.-T*16.)),f2=vn(vec2(uv.x*700.+3.,uv.y*90.-T*9.));',
    '  vec3 milk=vec3(.92,.89,.80)*(.78+.20*f1+.12*f2);',
    '  milk+=vec3(.12,.12,.10)*smoothstep(hw*.7,0.,abs(dx+hw*.35));',
    // heldere klontjes die zichtbaar naar beneden reizen
    '  float stk=pow(.5+.5*sin(uv.y*260.-T*21.),6.)+.6*pow(.5+.5*sin(uv.y*170.-T*15.+1.7),8.);',
    '  milk+=vec3(.16,.15,.12)*stk*smoothstep(hw,0.,abs(dx));',
    '  milk*=1.-.25*smoothstep(0.,hw,dx);',
    '  c=mix(c,milk,m*uLive);',
    // glans in het melkvlies over de tuit
    '  vec2 lq=(uv-vec2(.3355,.5795))*vec2(PA,1.);',
    '  float sheet=exp(-dot(lq,lq)/.000035);',
    '  float rip=.5+.5*sin(lq.x*900.+lq.y*500.-T*11.);',
    '  c+=vec3(.16,.15,.12)*sheet*rip*uLive;',
    // spetters waar de straal de kom raakt
    '  for(int j=0;j<4;j++){float fj=float(j);float ph=fract(T*1.9+fj*.27);float cyc=floor(T*1.9+fj*.27);',
    '   float hr=h21(vec2(cyc,fj));vec2 dp=vec2(.3376+(hr-.5)*.014,.6205-sin(ph*3.14159)*(.005+.006*h21(vec2(fj,cyc+3.))));',
    '   vec2 dd=(uv-dp)*vec2(PA,1.);',
    '   c=mix(c,vec3(.95,.93,.85),smoothstep(.0017,.0006,length(dd))*(1.-ph)*.9*uLive);}',
    ' }',
    // de schort: blauw loopt weg (grijs linnen), poeder vult het weer met ultramarijn
    // ook elk blauw randje net buiten het masker (b = verbreed masker) doet mee, zodat er geen blauwe rand blijft
    ' float bx=smoothstep(.0,.07,c.b-max(c.r,c.g))*mk.b;',
    ' float am=max(mk.r,bx);',
    ' if(am>.003){',
    '  float l=lum(c);',
    '  vec3 rich=clamp(mix(vec3(l),c,1.38)*1.16+vec3(-.01,.0,.035),0.,1.);',
    '  float sp=uv.x*.65+uv.y*.75;',
    '  float sh=exp(-pow((sp-uSh.x)/.055,2.))*uSh.y;',
    '  vec3 ca=mix(c,rich,uGlow)+vec3(.10,.24,.80)*sh*(.25+l)*.9;',
    '  vec3 grey=mix(vec3(l)*vec3(1.04,1.,.90),vec3(l*1.30+.055)*vec3(1.06,1.,.86),smoothstep(.05,.6,mk.r));',
    '  float nd=(vn(uv*vec2(28.,50.))-.5)*.05+(vn(uv*vec2(7.,4.)+3.)-.5)*.05;',
    '  float drained=smoothstep(uv.y-.02,uv.y+.02,.43+uDrain*.53+nd);',
    // de kleur trekt vanaf vier landingsplekken in de stof, sneller door de lichte plooien
    '  float lw=1.30-.60*smoothstep(.10,.42,l);',
    '  float gfx=1e3;',
    '  for(int j=0;j<4;j++){float fj=float(j);',
    '   vec2 sd=j==0?uS0:j==1?uS1:j==2?uS2:uS3;',
    '   float wn=(vn(uv*vec2(30.,22.)+fj*5.3)-.5)*.06+(vn(uv*8.+fj*2.1)-.5)*.08;',
    '   float rj=max(uFill-fj*.07,0.)*.50;',
    '   gfx=min(gfx,length(P-sd)*lw+wn-rj);}',
    '  float filled=(1.-smoothstep(-.025,.004,gfx))*smoothstep(0.,.02,uFill);',
    '  float front=filled*(1.-smoothstep(0.,.11,-gfx))*step(.001,uFill)*(1.-uFill*uFill);',
    '  float empt=drained*(1.-filled);',
    '  vec3 res=mix(ca,grey,empt);',
    '  res=mix(res,rich*1.12+vec3(.02,.06,.22),front*.85);',
    '  c=mix(c,res,am);',
    ' }',
    ' return c;}',
    'void main(){',
    ' vec2 s=vec2(gl_FragCoord.x/uRes.x,1.-gl_FragCoord.y/uRes.y);',
    ' float A=uCam.w,Hs=uCam.z;',
    ' vec2 P=uCam.xy+(s-.5)*vec2(A*Hs,Hs);',
    ' float T=uT;float px=Hs/uRes.y;',
    ' vec2 C=vec2(PA*.5,.5),HB=vec2(PA*.5,.5);',
    ' vec2 qO=abs(P-C)-HB;float dO=max(qO.x,qO.y);',   // vierkante lijst (Chebyshev), geen ronde hoeken
    ' vec3 col=vec3(0.);',
    ' if(dO<px*1.5) col=painting(P,T);',
    ' if(dO>-px*1.5){',
    '  float FB=.056;vec3 fc;',
    // muur (Vermeers eigen kalkmuur), licht van linksboven
    '  float m1=vn(P*2.1),m2=vn(P*8.3+4.),m3=vn(P*34.+9.),m4=vn(P*vec2(90.,30.));',
    '  vec3 wall=vec3(.60,.575,.505)*(.88+.12*m1+.06*m2+.035*m3+.02*m4);',
    '  wall=mix(wall,wall*vec3(.96,1.,1.04),smoothstep(.55,.8,vn(P*1.3+7.)));',
    '  wall*=clamp(1.13-.034*length(P-vec2(-6.,-4.5)),.55,1.1);',
    '  float sd=boxd(P,C+vec2(.032,.045),HB+FB-.012);',
    '  wall*=1.-.48*(1.-smoothstep(-.02,.09,sd));',
    '  float gd=max(boxd(P,C,HB+FB),0.);',
    '  wall+=vec3(1.,.76,.34)*(exp(-gd/.09)*.55+exp(-gd/.35)*.25)*uHi;',
    '  fc=wall;',
    '  if(dO<FB+px*1.5){',
    // ebbenhouten lijst met een smal goudrandje binnen; profiel belicht van linksboven
    '   float k=clamp(dO/FB,0.,1.);',
    '   vec2 q=abs(P-C)-HB;vec2 sg=sign(P-C);',
    '   vec2 n=q.x>q.y?vec2(sg.x,0.):vec2(0.,sg.y);',
    '   vec2 L=normalize(vec2(-1.,-1.25));',
    '   float kk=clamp((k-.16)/.84,0.,1.);',
    '   vec2 f=n*(-cos(3.14159*kk));',
    '   float lit=.30+.70*max(0.,dot(f,L))+.25*(1.-abs(cos(3.14159*kk)));',
    '   float gr=vn(vec2(dot(P,n.yx)*60.,dot(P,n)*600.));',
    '   vec3 eb=vec3(.050,.040,.034)*(.55+1.9*lit)*(.85+.3*gr);',
    '   eb+=vec3(.20,.17,.13)*pow(max(0.,dot(f,L)),12.)*.6;',
    '   vec3 gold=vec3(.66,.50,.24)*(.55+.75*max(0.,dot(-n,L)+.4))*(.9+.2*gr);',
    '   vec3 frm=k<.16?gold:eb;',
    '   frm*=1.-.45*smoothstep(px*1.3,0.,abs(q.x-q.y))*step(0.,min(q.x,q.y)+FB*.02);',   // verstekvoeg in de hoek
    '   frm=mix(frm,frm+vec3(.30,.22,.08),uHi*(.4+.6*(k<.16?1.:.3)));',
    '   fc=mix(frm,wall,smoothstep(FB-px,FB+px,dO));',
    '  }',
    '  col=mix(col,fc,smoothstep(-px,px,dO));',
    ' }',
    ' float vg=length((s-.5)*vec2(1.,.9));col*=1.-.18*smoothstep(.45,.85,vg);',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');

  /* ---------- maskers: schort (kleur x vorm), raam ---------- */
  var APRON = [[.40, .50], [.45, .475], [.55, .495], [.60, .485], [.665, .50], [.70, .55], [.725, .62], [.745, .70], [.752, .78], [.742, .86], [.70, .897], [.62, .87], [.55, .83], [.50, .78], [.465, .72], [.45, .66], [.43, .60], [.40, .55]];
  function boxBlur(a, MW, MH, r, passes) {
    var b = new Float32Array(a.length), x, y, s, n = 2 * r + 1;
    for (var p = 0; p < passes; p++) {
      for (y = 0; y < MH; y++) { s = 0; var row = y * MW;
        for (x = -r; x <= r; x++) s += a[row + cl(x, 0, MW - 1)];
        for (x = 0; x < MW; x++) { b[row + x] = s / n; s += a[row + cl(x + r + 1, 0, MW - 1)] - a[row + cl(x - r, 0, MW - 1)]; } }
      for (x = 0; x < MW; x++) { s = 0;
        for (y = -r; y <= r; y++) s += b[cl(y, 0, MH - 1) * MW + x];
        for (y = 0; y < MH; y++) { a[y * MW + x] = s / n; s += b[cl(y + r + 1, 0, MH - 1) * MW + x] - b[cl(y - r, 0, MH - 1) * MW + x]; } }
    }
    return a;
  }
  function buildMask(img) {
    var MW = 512, MH = Math.round(512 / PA);
    var cv = document.createElement('canvas'); cv.width = MW; cv.height = MH;
    var cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, MW, MH);
    var px = cx.getImageData(0, 0, MW, MH).data;
    cx.fillStyle = '#000'; cx.fillRect(0, 0, MW, MH); cx.fillStyle = '#fff';
    cx.beginPath(); APRON.forEach(function (q, i) { cx[i ? 'lineTo' : 'moveTo'](q[0] * MW, q[1] * MH); }); cx.closePath(); cx.fill();
    var pm = cx.getImageData(0, 0, MW, MH).data;
    // verbreed masker (alleen rechterrand en onderarm; links ligt het blauwe tafelkleed)
    cx.fillStyle = '#000'; cx.fillRect(0, 0, MW, MH); cx.fillStyle = '#fff'; cx.strokeStyle = '#fff'; cx.lineWidth = MW * .045; cx.lineJoin = 'round';
    cx.beginPath(); APRON.forEach(function (q, i) { cx[i ? 'lineTo' : 'moveTo'](q[0] * MW, q[1] * MH); }); cx.closePath(); cx.fill(); cx.stroke();
    var dm = cx.getImageData(0, 0, MW, MH).data;
    var col = new Float32Array(MW * MH), poly = new Float32Array(MW * MH), win = new Float32Array(MW * MH), dil = new Float32Array(MW * MH);
    for (var i = 0; i < MW * MH; i++) {
      var r = px[i * 4] / 255, g = px[i * 4 + 1] / 255, b = px[i * 4 + 2] / 255;
      col[i] = cl(((b - Math.max(r, g)) / (b + .06) - .10) / .18, 0, 1);
      poly[i] = pm[i * 4] / 255;
      var x = i % MW, y = (i / MW) | 0;
      win[i] = (x < .064 * MW && y < .345 * MH) ? 1 : 0;
      dil[i] = (dm[i * 4] / 255) * cl((x / MW - .50) / .05, 0, 1);
    }
    boxBlur(col, MW, MH, 1, 2); boxBlur(poly, MW, MH, 3, 2); boxBlur(win, MW, MH, 2, 2); boxBlur(dil, MW, MH, 3, 2);
    var A = new Uint8Array(MW * MH * 4);
    for (i = 0; i < MW * MH; i++) {
      A[i * 4] = cl(col[i] * 1.25, 0, 1) * poly[i] * 255; A[i * 4 + 1] = win[i] * 255; A[i * 4 + 2] = cl(dil[i] * 1.4, 0, 1) * 255; A[i * 4 + 3] = 255;
    }
    return { w: MW, h: MH, a: A };
  }

  /* ---------- sprites (eenmalig gebakken, geschilderd met streekjes) ---------- */
  function dab(c, x, y, len, ang, w, col) {
    var dx = Math.cos(ang) * len / 2, dy = Math.sin(ang) * len / 2;
    c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x - dx, y - dy); c.lineTo(x + dx, y + dy); c.stroke();
  }
  function mk(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  // het warme licht van het schilderij over een sprite leggen (multiply), alfa blijft gelijk
  function warm(cv, a) {
    var c = cv.getContext('2d'), keep = mk(cv.width, cv.height);
    keep.getContext('2d').drawImage(cv, 0, 0);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgba(232,205,150,' + (a || .35) + ')'; c.fillRect(0, 0, cv.width, cv.height);
    c.globalCompositeOperation = 'destination-in'; c.drawImage(keep, 0, 0); c.restore();
    return cv;
  }
  // zachte vervaging zonder ctx.filter: klein tekenen en weer opschalen
  function soften(cv, f) {
    var s = mk(cv.width * f, cv.height * f), sc = s.getContext('2d');
    sc.imageSmoothingEnabled = true; sc.drawImage(cv, 0, 0, s.width, s.height);
    var c = cv.getContext('2d'); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, cv.width, cv.height); c.imageSmoothingEnabled = true;
    c.drawImage(s, 0, 0, cv.width, cv.height); c.restore();
    return cv;
  }
  // zachte rand: vage silhouet als alfa, scherpe binnenkant erover (source-atop)
  function softEdge(cv, f) {
    var sharp = mk(cv.width, cv.height); sharp.getContext('2d').drawImage(cv, 0, 0);
    soften(cv, f);
    var c = cv.getContext('2d'); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-atop'; c.drawImage(sharp, 0, 0); c.restore();
    return cv;
  }
  function silhouette(cv, col, f) {   // donkere, vage schaduwvorm van een sprite
    var s = mk(cv.width, cv.height), c = s.getContext('2d');
    c.drawImage(cv, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, s.width, s.height); c.globalCompositeOperation = 'source-over';
    return soften(s, f);
  }
  function bakeBlob() {      // zachte elliptische schaduw, eenmalig
    var W = 128, H = 64, cv = mk(W, H), c = cv.getContext('2d');
    c.translate(W / 2, H / 2); c.scale(1, H / W);
    var g = c.createRadialGradient(0, 0, 0, 0, 0, W / 2);
    g.addColorStop(0, 'rgba(28,20,9,.75)'); g.addColorStop(.45, 'rgba(28,20,9,.38)'); g.addColorStop(1, 'rgba(28,20,9,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, W / 2, 0, 7); c.fill();
    return cv;
  }
  // donkere eikenhouten plank met twee steuntjes en een zachte slagschaduw op de muur
  var SH_PPU = 2000;   // pixels per wereld-eenheid
  function bakeShelf() {
    var L = SHELF_X1 - SHELF_X0, P = SH_PPU, pad = .05 * P;
    var cv = mk(L * P + pad * 2, (SHELF_T + .06) * P + pad), c = cv.getContext('2d'), r = rng(4242);
    var x0 = pad, y0 = pad, w = L * P, th = SHELF_T * P;
    var brk = [.17, .73];
    function shapes(cc) {
      cc.beginPath(); cc.rect(x0, y0, w, th);
      brk.forEach(function (b) {
        var bx = x0 + w * b, bh = .032 * P, bw = .010 * P;
        cc.moveTo(bx - bw / 2, y0 + th); cc.lineTo(bx + bw / 2, y0 + th); cc.lineTo(bx + bw / 2, y0 + th + bh * .25);
        cc.quadraticCurveTo(bx + bw * .1, y0 + th + bh * .55, bx - bw * .1, y0 + th + bh); cc.lineTo(bx - bw / 2, y0 + th + bh); cc.closePath();
      });
    }
    // slagschaduw (licht van linksboven): naar rechtsonder
    c.save(); c.shadowColor = 'rgba(40,30,14,.55)'; c.shadowBlur = .012 * P; c.shadowOffsetX = .008 * P; c.shadowOffsetY = .012 * P;
    c.fillStyle = '#2a1f12'; shapes(c); c.fill(); c.restore();
    // hout
    c.save(); shapes(c); c.clip();
    var g = c.createLinearGradient(0, y0, 0, y0 + th);
    g.addColorStop(0, '#6a5236'); g.addColorStop(.18, '#4a3822'); g.addColorStop(.7, '#3a2b19'); g.addColorStop(1, '#2a1f12');
    c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
    c.lineCap = 'round';
    for (var i = 0; i < 260; i++) {
      c.globalAlpha = .16 + .16 * r();
      dab(c, x0 + r() * w, y0 + th * (.15 + .8 * r()), 18 + r() * 60, (r() - .5) * .03, 1 + r() * 2, ['#5e4a30', '#2c2014', '#73593a', '#3a2c1a'][(r() * 4) | 0]);
    }
    c.globalAlpha = 1;
    var lg = c.createLinearGradient(x0, 0, x0 + w, 0); lg.addColorStop(0, 'rgba(255,235,190,.16)'); lg.addColorStop(.5, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(10,6,2,.25)');
    c.fillStyle = lg; c.fillRect(0, 0, cv.width, cv.height);
    c.restore();
    c.fillStyle = 'rgba(205,180,135,.45)'; c.fillRect(x0, y0, w, Math.max(1.5, .0018 * P));   // licht randje bovenop
    c.fillStyle = 'rgba(120,96,64,.5)'; c.fillRect(x0, y0, Math.max(2, .0022 * P), th);         // kopse kant links
    warm(cv, .3);
    return { cv: cv, pad: pad };
  }

  // lapis lazuli: diepblauw, facetten, witte calcietaders, gouden pyrietspikkels
  function bakeStone() {
    var S = 220, cv = mk(S, S), c = cv.getContext('2d'), r = rng(2601);
    var cx0 = S / 2, cy0 = S / 2, pts = [], n = 15;
    for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2 - .3, rr = S * (.31 + .10 * r()) * (a > 0 && a < Math.PI ? .84 : 1) * (i % 3 === 1 ? .93 : 1); pts.push([cx0 + Math.cos(a) * rr * 1.08, cy0 + Math.sin(a) * rr * .86]); }
    c.save(); c.beginPath(); pts.forEach(function (p, k) { c[k ? 'lineTo' : 'moveTo'](p[0], p[1]); }); c.closePath();
    c.fillStyle = '#16297a'; c.fill(); c.clip();
    // facetten vanuit een punt linksboven
    var top = [cx0 - S * .08, cy0 - S * .10];
    for (i = 0; i < n; i++) {
      var p0 = pts[i], p1 = pts[(i + 1) % n];
      var mx = (p0[0] + p1[0]) / 2 - top[0], my = (p0[1] + p1[1]) / 2 - top[1];
      var lit = cl(.5 + .5 * (-(mx) * .7 - my * .8) / Math.sqrt(mx * mx + my * my), 0, 1);
      var R = Math.round(lerp(14, 50, lit)), G = Math.round(lerp(26, 78, lit)), B = Math.round(lerp(84, 176, lit));
      c.fillStyle = 'rgb(' + R + ',' + G + ',' + B + ')';
      c.beginPath(); c.moveTo(top[0], top[1]); c.lineTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.closePath(); c.fill();
    }
    c.lineCap = 'round';
    // ruwe, gevlekte steen: blauw met grijze en witte vlekken, geen sterrenhemel
    var blues = ['#1d3388', '#27409e', '#162a70', '#3150ae', '#13235a', '#2a46a4', '#4a62b4', '#5a6a8e', '#3a4a7a'];
    for (i = 0; i < 700; i++) { c.globalAlpha = .25 + .35 * r(); dab(c, r() * S, r() * S, (4 + r() * 14), r() * 3.14, 2 + r() * 4, blues[(r() * blues.length) | 0]); }
    for (i = 0; i < 26; i++) { c.globalAlpha = .18 + .18 * r(); var bxx = S * (.2 + .6 * r()), byy = S * (.2 + .6 * r()); c.fillStyle = r() < .6 ? '#8c96ae' : '#c4c8d2'; c.beginPath(); c.ellipse(bxx, byy, 3 + r() * 9, 2 + r() * 5, r() * 3, 0, 7); c.fill(); }
    // calcietaders
    c.globalAlpha = .38; c.strokeStyle = '#c4cad8'; c.lineWidth = 2.6;
    for (i = 0; i < 2; i++) {
      c.beginPath(); var x = S * (.25 + .5 * r()), y = S * (.15 + .2 * r()); c.moveTo(x, y);
      for (var k = 0; k < 6; k++) { x += S * (.02 + .05 * r()) * (i % 2 ? -1 : 1) + S * .02; y += S * (.07 + .05 * r()); c.lineTo(x, y); }
      c.stroke();
    }
    // pyriet: een paar kleine goudspikkels
    for (i = 0; i < 15; i++) {
      var gx = S * (.22 + .56 * r()), gy = S * (.22 + .56 * r()), gr = .8 + r() * 1.4;
      c.globalAlpha = .75; c.fillStyle = r() < .5 ? '#c8a858' : '#a8883a'; c.beginPath(); c.arc(gx, gy, gr, 0, 7); c.fill();
    }
    // licht van linksboven, donker onder/rechts
    c.globalAlpha = 1;
    var g = c.createLinearGradient(S * .25, S * .2, S * .8, S * .85);
    g.addColorStop(0, 'rgba(190,200,230,.20)'); g.addColorStop(.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(8,6,20,.50)');
    c.fillStyle = g; c.fillRect(0, 0, S, S);
    c.restore();
    softEdge(cv, .35);
    warm(cv, .35);
    return cv;
  }

  // koperen vijzel: achterkant (opening) en voorkant (lijf) apart, zodat de steen erin kan zakken
  var RY = .23;   // hoe ver we in de opening kijken (ellips-hoogte / breedte)
  function mortarPath(c, H, W) {   // lijf onder de randlijn; x in -W/2..W/2, y vanaf de randlijn omlaag
    var hw = W / 2;
    c.beginPath();
    c.moveTo(-hw, 0);
    c.ellipse(0, 0, hw, hw * RY, 0, Math.PI, 0, true);
    c.bezierCurveTo(hw * 1.0, H * .10, hw * .80, H * .10, hw * .80, H * .20);
    c.bezierCurveTo(hw * .86, H * .45, hw * .80, H * .66, hw * .64, H * .80);
    c.bezierCurveTo(hw * .66, H * .86, hw * .80, H * .88, hw * .82, H * .97);
    c.quadraticCurveTo(0, H * 1.04, -hw * .82, H * .97);
    c.bezierCurveTo(-hw * .80, H * .88, -hw * .66, H * .86, -hw * .64, H * .80);
    c.bezierCurveTo(-hw * .80, H * .66, -hw * .86, H * .45, -hw * .80, H * .20);
    c.bezierCurveTo(-hw * .80, H * .10, -hw * 1.0, H * .10, -hw, 0);
    c.closePath();
  }
  function brassGrad(c, hw) {      // gedempt brons, zoals de koperen emmer aan Vermeers muur
    var g = c.createLinearGradient(-hw, 0, hw, 0);
    g.addColorStop(0, '#2e2416'); g.addColorStop(.14, '#5e4c30'); g.addColorStop(.28, '#8e7650'); g.addColorStop(.36, '#a89070');
    g.addColorStop(.46, '#806a46'); g.addColorStop(.7, '#4e3e26'); g.addColorStop(.9, '#2e2414'); g.addColorStop(1, '#1e170c');
    return g;
  }
  function bakeMortar() {
    var SW = 300, hw = SW / 2 * .96, H = SW * MORT.h / MORT.w, PADY = hw * RY + 6;
    var front = mk(SW, H * 1.06 + PADY), back = mk(SW, PADY * 2), r = rng(1660);
    // achter: rand + donkere opening
    var b = back.getContext('2d'); b.translate(SW / 2, PADY);
    b.fillStyle = brassGrad(b, hw); b.beginPath(); b.ellipse(0, 0, hw, hw * RY, 0, 0, 7); b.fill();
    var gi = b.createLinearGradient(0, -hw * RY, 0, hw * RY); gi.addColorStop(0, '#0e0904'); gi.addColorStop(.6, '#2a1d0c'); gi.addColorStop(1, '#5a4320');
    b.fillStyle = gi; b.beginPath(); b.ellipse(0, hw * .01, hw * .83, hw * RY * .80, 0, 0, 7); b.fill();
    b.strokeStyle = 'rgba(220,205,170,.22)'; b.lineWidth = 2; b.beginPath(); b.ellipse(0, 0, hw * .97, hw * RY * .95, 0, Math.PI * 1.05, Math.PI * 1.6); b.stroke();
    // voor: lijf
    var f = front.getContext('2d'); f.translate(SW / 2, PADY);
    f.save(); mortarPath(f, H, hw * 2); f.fillStyle = brassGrad(f, hw); f.fill(); f.clip();
    f.lineCap = 'round';
    var cols = ['#9a8460', '#6a5638', '#b09a74', '#3e3220', '#806a48', '#54442c'];
    for (var i = 0; i < 900; i++) {
      var x = (r() * 2 - 1) * hw, y = r() * H * 1.04, lx = (x / hw + 1) / 2;
      var shade = lx < .3 ? (r() < .5 ? cols[2] : cols[0]) : lx < .55 ? cols[(r() * 3) | 0] : (r() < .6 ? cols[3] : cols[5]);
      f.globalAlpha = .14 + .22 * r(); dab(f, x, y, 5 + r() * 12, Math.PI / 2 + (r() - .5) * .3, 1.5 + r() * 2.5, shade);
    }
    f.globalAlpha = 1;
    // schaduw onder de rand + ribbel om het lijf
    var sg = f.createLinearGradient(0, 0, 0, H * .3); sg.addColorStop(0, 'rgba(20,12,4,.0)'); sg.addColorStop(.45, 'rgba(20,12,4,.35)'); sg.addColorStop(1, 'rgba(20,12,4,0)');
    f.fillStyle = sg; f.fillRect(-hw, H * .06, hw * 2, H * .2);
    f.strokeStyle = 'rgba(30,20,6,.5)'; f.lineWidth = 3; f.beginPath(); f.ellipse(0, H * .52, hw * .84, hw * .08, 0, 0, Math.PI); f.stroke();
    f.strokeStyle = 'rgba(225,210,175,.25)'; f.lineWidth = 2; f.beginPath(); f.ellipse(0, H * .52 - 3, hw * .84, hw * .08, 0, .25, Math.PI * .6); f.stroke();
    // reflectie van het raamlicht (links) en zachte schaduwkant
    var rg = f.createLinearGradient(-hw, 0, hw, 0); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(.26, 'rgba(255,240,205,.14)'); rg.addColorStop(.40, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    f.fillStyle = rg; f.fillRect(-hw, H * .14, hw * 2, H * .62);
    var bg = f.createLinearGradient(0, H * .6, 0, H * 1.04); bg.addColorStop(0, 'rgba(15,10,4,0)'); bg.addColorStop(1, 'rgba(15,10,4,.45)');
    f.fillStyle = bg; f.fillRect(-hw, H * .6, hw * 2, H * .5);
    f.restore();
    // voorrand (lip) over de opening
    f.lineWidth = hw * .09; f.strokeStyle = brassGrad(f, hw);
    f.beginPath(); f.ellipse(0, 0, hw * .925, hw * RY * .9, 0, 0, Math.PI); f.stroke();
    f.strokeStyle = 'rgba(230,215,180,.28)'; f.lineWidth = 2; f.beginPath(); f.ellipse(0, hw * .015, hw * .96, hw * RY * .97, 0, .45, Math.PI * .8); f.stroke();
    f.strokeStyle = 'rgba(25,16,4,.45)'; f.lineWidth = 2; mortarPath(f, H, hw * 2); f.stroke();
    warm(front); warm(back);
    return { front: front, back: back, padY: PADY, sw: SW, H: H, hw: hw };
  }
  function bakePestle() {   // bronzen stamper: knop boven, dikke kop onder
    var L = 300, Wd = 72, cv = mk(Wd, L), c = cv.getContext('2d');
    c.translate(Wd / 2, 0);
    c.beginPath();
    c.moveTo(-Wd * .20, Wd * .30); c.quadraticCurveTo(-Wd * .26, Wd * .02, 0, 0); c.quadraticCurveTo(Wd * .26, Wd * .02, Wd * .20, Wd * .30);
    c.quadraticCurveTo(Wd * .10, Wd * .40, Wd * .11, Wd * .55);
    c.lineTo(Wd * .13, L * .62); c.bezierCurveTo(Wd * .46, L * .74, Wd * .48, L * .92, Wd * .34, L * .97); c.quadraticCurveTo(0, L * 1.005, -Wd * .34, L * .97);
    c.bezierCurveTo(-Wd * .48, L * .92, -Wd * .46, L * .74, -Wd * .13, L * .62);
    c.lineTo(-Wd * .11, Wd * .55); c.quadraticCurveTo(-Wd * .10, Wd * .40, -Wd * .20, Wd * .30); c.closePath();
    var g = c.createLinearGradient(-Wd / 2, 0, Wd / 2, 0);
    g.addColorStop(0, '#2e2416'); g.addColorStop(.22, '#6e5a3a'); g.addColorStop(.36, '#a89070'); g.addColorStop(.5, '#7e6846'); g.addColorStop(.78, '#4a3c26'); g.addColorStop(1, '#221a0e');
    c.fillStyle = g; c.fill();
    c.save(); c.clip(); var r = rng(9);
    for (var i = 0; i < 160; i++) { c.globalAlpha = .2; dab(c, (r() - .5) * Wd * .8, r() * L, 6 + r() * 14, Math.PI / 2, 1.5 + r() * 2, ['#9a8460', '#54442c', '#b09a74'][(r() * 3) | 0]); }
    c.restore(); c.globalAlpha = 1;
    c.strokeStyle = 'rgba(25,16,4,.5)'; c.lineWidth = 2; c.stroke();
    return warm(cv);
  }
  // gouden munt: liggend (stapel) en plat (vallend)
  function bakeCoin() {
    var S = 120, T = S * (COIN_T / (COIN_R * 2)) * 2.2, ry = S * COIN_RY;
    var cv = mk(S + 8, ry * 2 + T + 8), c = cv.getContext('2d');
    c.translate(cv.width / 2, ry + 4); cv.oy = ry + 4;
    var g = c.createLinearGradient(-S / 2, 0, S / 2, 0);
    g.addColorStop(0, '#4a3a1c'); g.addColorStop(.3, '#a88c50'); g.addColorStop(.42, '#c8b07a'); g.addColorStop(.7, '#7e6532'); g.addColorStop(1, '#3a2c14');
    c.fillStyle = g; c.fillRect(-S / 2, 0, S, T); c.beginPath(); c.ellipse(0, T, S / 2, ry, 0, 0, Math.PI); c.fill();
    c.strokeStyle = 'rgba(70,45,8,.6)'; c.lineWidth = 1;
    for (var i = -S / 2 + 3; i < S / 2; i += 4) { c.beginPath(); c.moveTo(i, 1); c.lineTo(i, T + ry * Math.sqrt(Math.max(0, 1 - (2 * i / S) * (2 * i / S))) - 1); c.stroke(); }
    var gf = c.createLinearGradient(-S / 2, -ry, S / 2, ry);
    gf.addColorStop(0, '#d4c08a'); gf.addColorStop(.4, '#ad9054'); gf.addColorStop(1, '#6e5628');
    c.fillStyle = gf; c.beginPath(); c.ellipse(0, 0, S / 2, ry, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(120,80,15,.8)'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, S * .40, ry * .8, 0, 0, 7); c.stroke();
    c.strokeStyle = 'rgba(255,245,200,.7)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(0, -1, S * .40, ry * .8, 0, 3.4, 5.6); c.stroke();
    c.fillStyle = 'rgba(110,80,30,.45)'; c.beginPath(); c.ellipse(0, 0, S * .16, ry * .45, 0, 0, 7); c.fill();
    return warm(cv);
  }
  function bakeCoinFace() {
    var S = 120, cv = mk(S, S), c = cv.getContext('2d');
    c.translate(S / 2, S / 2);
    var g = c.createRadialGradient(-S * .15, -S * .2, 2, 0, 0, S / 2);
    g.addColorStop(0, '#dccb98'); g.addColorStop(.5, '#a88c52'); g.addColorStop(1, '#5e4822');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, S / 2 - 1, 0, 7); c.fill();
    c.strokeStyle = 'rgba(110,72,12,.85)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, S * .40, 0, 7); c.stroke();
    c.strokeStyle = 'rgba(255,245,200,.7)'; c.lineWidth = 2; c.beginPath(); c.arc(-1, -1, S * .40, 3.5, 5.6); c.stroke();
    c.fillStyle = 'rgba(110,80,30,.45)'; c.beginPath(); c.arc(0, 0, S * .16, 0, 7); c.fill();
    return warm(cv);
  }
  function bakeSpark() {
    var S = 96, cv = mk(S, S), c = cv.getContext('2d'); c.translate(S / 2, S / 2);
    var g = c.createRadialGradient(0, 0, 0, 0, 0, S / 2);
    g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(.15, 'rgba(255,230,150,.6)'); g.addColorStop(1, 'rgba(255,220,120,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, S / 2, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,252,230,.95)';
    [0, Math.PI / 2].forEach(function (a) { c.save(); c.rotate(a); c.beginPath(); c.moveTo(-S / 2, 0); c.quadraticCurveTo(0, -S * .035, S / 2, 0); c.quadraticCurveTo(0, S * .035, -S / 2, 0); c.fill(); c.restore(); });
    return cv;
  }
  function bakePuff() {      // zacht blauw poederwolkje
    var S = 64, cv = mk(S, S), c = cv.getContext('2d');
    var g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(70,105,230,.85)'); g.addColorStop(.45, 'rgba(45,80,210,.45)'); g.addColorStop(1, 'rgba(30,60,190,0)');
    c.fillStyle = g; c.fillRect(0, 0, S, S);
    return cv;
  }
  function bakeHeap() {      // hoopje ultramarijnpoeder
    var W = 200, H = 70, cv = mk(W, H), c = cv.getContext('2d'), r = rng(35);
    c.beginPath(); c.moveTo(0, H); c.bezierCurveTo(W * .2, H * .2, W * .42, 0, W * .5, 0); c.bezierCurveTo(W * .58, 0, W * .8, H * .2, W, H); c.closePath();
    var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#4f74ec'); g.addColorStop(.5, '#2546c0'); g.addColorStop(1, '#122a86');
    c.fillStyle = g; c.fill(); c.save(); c.clip();
    for (var i = 0; i < 260; i++) { c.globalAlpha = .4; c.fillStyle = ['#6a8cf5', '#2c4fd0', '#1a3398', '#3b62e0'][(r() * 4) | 0]; c.beginPath(); c.arc(r() * W, r() * H, 1 + r() * 2.5, 0, 7); c.fill(); }
    c.restore();
    return cv;
  }

  /* ---------- 34 andere schilderijen: geschilderde miniatuurtjes van stille binnenkamers ---------- */
  function bakeThumb(seed, aspect) {
    // geen nep-details: zachte, stille Delftse binnenkamers (muur, raamlicht, hooguit één figuur)
    var r = rng(seed * 7919 + 13), CH = 96, CW = Math.round(CH * aspect), fb = Math.round(CH * .062), mg = Math.round(CH * .16);
    var cv = mk(CW + 2 * fb + 2 * mg, CH + 2 * fb + 2 * mg), c = cv.getContext('2d');
    var pick = function (a) { return a[(r() * a.length) | 0]; };
    // schaduw op de muur
    c.save(); c.shadowColor = 'rgba(20,14,6,.5)'; c.shadowBlur = CH * .09; c.shadowOffsetX = CH * .03; c.shadowOffsetY = CH * .045;
    c.fillStyle = '#100c08'; c.fillRect(mg, mg, CW + 2 * fb, CH + 2 * fb); c.restore();
    var pc = mk(CW, CH), p = pc.getContext('2d');
    var WALL = [[168, 156, 126], [150, 140, 112], [176, 164, 134], [138, 130, 104], [160, 150, 122]];
    var wc = pick(WALL), dark = r() < .25;
    if (dark) wc = [74, 66, 52];
    var rgb = function (a, k, al) { return 'rgba(' + Math.round(a[0] * k) + ',' + Math.round(a[1] * k) + ',' + Math.round(a[2] * k) + ',' + (al == null ? 1 : al) + ')'; };
    var lg = p.createLinearGradient(0, 0, CW, CH * .6);
    lg.addColorStop(0, rgb(wc, 1.18)); lg.addColorStop(.55, rgb(wc, 1)); lg.addColorStop(1, rgb(wc, .72));
    p.fillStyle = lg; p.fillRect(0, 0, CW, CH);
    var winOn = !dark && r() < .7;
    if (winOn) {                                  // raam links, als een lichte vlek
      p.fillStyle = 'rgba(236,228,200,.75)'; p.fillRect(0, CH * (.08 + .05 * r()), CW * (.07 + .04 * r()), CH * (.36 + .1 * r()));
      var pool = p.createRadialGradient(CW * .3, CH * .35, 0, CW * .3, CH * .35, CH * .7);
      pool.addColorStop(0, 'rgba(255,240,205,.30)'); pool.addColorStop(1, 'rgba(255,240,205,0)');
      p.fillStyle = pool; p.fillRect(0, 0, CW, CH);
    }
    if (!dark && r() < .45) {                     // kaart of lijst aan de muur, alleen een donkerder vlak
      p.fillStyle = rgb(wc, .62, .7); p.fillRect(CW * (.38 + .25 * r()), CH * (.08 + .06 * r()), CW * (.28 + .16 * r()), CH * (.16 + .08 * r()));
    }
    var fl = CH * (.70 + .08 * r());              // vloer
    p.fillStyle = rgb(pick([[110, 90, 64], [128, 112, 88], [96, 84, 66]]), 1, .9); p.fillRect(0, fl, CW, CH - fl);
    if (r() < .8) {                               // één zachte figuurvorm
      var fx = CW * (.36 + .3 * r()), top = CH * (.26 + .1 * r()), fw = CW * (.13 + .06 * r());
      var cloth = pick([[176, 146, 80], [70, 86, 128], [120, 70, 54], [196, 186, 160], [66, 60, 50], [92, 104, 76]]);
      p.fillStyle = rgb(cloth, 1, .92); p.beginPath();
      p.moveTo(fx - fw * .45, top + CH * .08); p.quadraticCurveTo(fx, top - CH * .02, fx + fw * .45, top + CH * .08);
      p.lineTo(fx + fw, Math.min(CH, fl + CH * .1)); p.lineTo(fx - fw, Math.min(CH, fl + CH * .1)); p.closePath(); p.fill();
      p.fillStyle = 'rgba(214,184,150,.9)'; p.beginPath(); p.ellipse(fx, top, fw * .32, fw * .38, 0, 0, 7); p.fill();
    }
    if (r() < .5) {                               // tafel op de voorgrond, donkere massa
      var tx0 = r() < .5 ? 0 : CW * .55;
      p.fillStyle = rgb(pick([[90, 44, 34], [44, 56, 88], [76, 60, 40], [60, 70, 56]]), 1, .9);
      p.fillRect(tx0, CH * (.62 + .06 * r()), CW * .45, CH);
    }
    soften(pc, .22); soften(pc, .5);                // zacht, geen harde vormen
    // een paar streekjes in de eigen tinten, voor wat verf-textuur
    p.lineCap = 'round';
    var tones = [rgb(wc, 1.1), rgb(wc, .85), rgb(wc, .95), 'rgb(120,104,80)', 'rgb(206,194,164)'];
    for (var i = 0; i < 140; i++) { p.globalAlpha = .10 + .08 * r(); dab(p, r() * CW, r() * CH, 3 + r() * 6, r() * 3.14, 1.5 + r() * 2, pick(tones)); }
    p.globalAlpha = 1;
    p.fillStyle = 'rgba(140,126,98,.10)'; p.fillRect(0, 0, CW, CH);   // minder contrast
    var vg = p.createRadialGradient(CW * .45, CH * .45, CH * .2, CW / 2, CH / 2, CH * .8);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(25,15,5,.40)');
    p.fillStyle = vg; p.fillRect(0, 0, CW, CH);
    p.globalCompositeOperation = 'multiply'; p.fillStyle = 'rgba(232,205,150,.45)'; p.fillRect(0, 0, CW, CH); p.globalCompositeOperation = 'source-over';
    // lijst: zwart ebben met een goudrandje, zoals de grote
    var x0 = mg, y0 = mg, FW = CW + 2 * fb, FH = CH + 2 * fb;
    var lg2 = c.createLinearGradient(x0, y0, x0 + FW, y0 + FH); lg2.addColorStop(0, '#3a3128'); lg2.addColorStop(.5, '#14100c'); lg2.addColorStop(1, '#070503');
    c.fillStyle = lg2; c.fillRect(x0, y0, FW, FH);
    c.strokeStyle = 'rgba(255,240,210,.18)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0 + 1, y0 + FH - 1); c.lineTo(x0 + 1, y0 + 1); c.lineTo(x0 + FW - 1, y0 + 1); c.stroke();
    c.fillStyle = '#8e7040'; c.fillRect(x0 + fb - 1.5, y0 + fb - 1.5, CW + 3, CH + 3);
    c.drawImage(pc, x0 + fb, y0 + fb);
    return { cv: cv, scale: 1 / CH };   // wereld-eenheden per pixel = h * scale
  }

  (window.ANIMATIES = window.ANIMATIES || {})['026'] = window.TL_ANIM = {
    duur: 14000,
    ondertitels: [
      { van: 250, tot: 3000, c: 'Die blauwe schort? Ultramarijn.', zin: 0 },
      { van: 3000, tot: 5400, c: 'Gemalen uit een halfedelsteen' },
      { van: 5400, tot: 8150, c: 'Peperdure verf in die tijd' },
      { van: 8300, tot: 11850, c: "Vermeer maakte er maar zo'n 35", zin: 1 },
      { van: 11850, tot: 13950, c: 'En dit is er één' }
    ],
    maak: function (box, img) {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var cv = document.createElement('canvas'), ov = document.createElement('canvas');
      var hadPos = box.style.position;
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      box.appendChild(cv); box.appendChild(ov);
      var og = ov.getContext('2d');
      var W = 0, H = 0, A = 4 / 3;
      function sizeCanvases() {
        W = Math.max(1, box.clientWidth); H = Math.max(1, box.clientHeight); A = W / H;
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        cv.style.cssText = 'position:absolute;left:0;top:0;width:' + W + 'px;height:' + H + 'px;display:block';
        ov.width = cv.width; ov.height = cv.height;
        ov.style.cssText = cv.style.cssText + ';pointer-events:none';
      }
      sizeCanvases();
      var gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false }) ||
               cv.getContext('experimental-webgl', { preserveDrawingBuffer: false });
      if (!gl) {   // noodgeval: stilstaand schilderij, passend met wazige rand
        var g2 = cv.getContext('2d');
        return {
          render: function () {
            if (box.clientWidth !== W || box.clientHeight !== H) sizeCanvases();
            var s = Math.max(cv.width / img.width, cv.height / img.height);
            g2.filter = 'blur(16px)'; g2.drawImage(img, (cv.width - img.width * s) / 2, (cv.height - img.height * s) / 2, img.width * s, img.height * s); g2.filter = 'none';
            s = Math.min(cv.width / img.width, cv.height / img.height);
            g2.drawImage(img, (cv.width - img.width * s) / 2, (cv.height - img.height * s) / 2, img.width * s, img.height * s);
          },
          destroy: function () { cv.remove(); ov.remove(); box.style.position = hadPos; }
        };
      }
      function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
      var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
      var pr = gl.createProgram();
      gl.attachShader(pr, vs); gl.attachShader(pr, fs);
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(pr, 'p');
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      var tc = document.createElement('canvas'); tc.width = 1024; tc.height = 1024;
      tc.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, 1024, 1024);
      function tex(unit, src, w, h, mip) {
        var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
        else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        return t;
      }
      var M = buildMask(img);
      var t0 = tex(0, tc, 0, 0, true), t1 = tex(1, M.a, M.w, M.h, false);
      tc.width = tc.height = 1;
      var U = {};
      ['uTex', 'uMask', 'uRes', 'uFO', 'uSh', 'uCam', 'uT', 'uDrain', 'uFill', 'uGlow', 'uHi', 'uLive'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uMask, 1);
      gl.uniform2f(U.uFO, FO[0], FO[1]);

      /* ---- sprites en vaste willekeur ---- */
      var STONE = bakeStone(), MOR = bakeMortar(), PEST = bakePestle(), COIN = bakeCoin(), FACE = bakeCoinFace(), SPARK = bakeSpark(), PUFF = bakePuff(), HEAP = bakeHeap();
      var SHELF = bakeShelf(), BLOB = bakeBlob(), PESTSH = silhouette(PEST, 'rgba(40,30,14,1)', .3);
      var R = rng(26);
      var PART = [];   // poederkorrels, elk naar een van de vier landingsplekken
      for (var i = 0; i < 150; i++) PART.push({ l: 4620 + i * 7.5 + R() * 10, d: 520 + R() * 200, o: (R() - .5) * 1.3, o2: R() * 6.28, s: .0012 + R() * .0024, e: i % 4, c: ['#2c4fd6', '#3a62ea', '#1d3cb4', '#6d8ff5', '#1a2f98'][(R() * 5) | 0] });
      var RIB = [];    // de wolk zelf
      for (i = 0; i < 46; i++) RIB.push({ k: i / 45, s: .013 + R() * .014, o: R() - .5, ph: R() * 6 });
      var PUFFS = [];
      for (i = 0; i < 28; i++) PUFFS.push({ h: i % 4, ph: R() * 60, a: (R() - .5) * 2, v: .03 + R() * .05, s: .010 + R() * .014 });
      var CHIPS = [];
      for (i = 0; i < 20; i++) CHIPS.push({ h: i % 4, a: -Math.PI / 2 + (R() - .5) * 2.4, v: .05 + R() * .08, s: .004 + R() * .005, c: ['#2445b8', '#1a2f8a', '#3a5cd0', '#c9a24a'][(R() * 4) | 0] });
      var COINS = [];
      for (i = 0; i < 12; i++) COINS.push({ st: i % 2, k: (i / 2) | 0, t: 5420 + i * 165 + (R() - .5) * 40, sp: 6 + R() * 6, dx: (R() - .5) * .004 });
      var THUMBS = [];
      for (var row = 0; row < 5; row++) for (var col = 0; col < 7; col++) {
        if (row === 2 && col === 3) continue;
        var h = .80 + .20 * R(), asp = [.80, .86, .92, 1.0, 1.10, .76, .88, .84][(R() * 8) | 0];
        if (h * asp > .98) h = .98 / asp;
        var th = bakeThumb(row * 7 + col + 1, asp);
        var tx = GC[0] + (col - 3) * GX + (R() - .5) * .05, ty = GC[1] + (row - 2) * GY + (R() - .5) * .04;
        THUMBS.push({ x: tx, y: ty, h: h, b: th, d: Math.hypot(tx - GC[0], (ty - GC[1]) * 1.1) + R() * .3 });
      }
      // ze verschijnen vanuit het midden naar buiten: de verzameling groeit om het melkmeisje heen
      THUMBS.sort(function (a, b) { return a.d - b.d; });
      THUMBS.forEach(function (q, k) { q.p = POP0 + k * POPD; });
      var LAST_POP = POP0 + (THUMBS.length - 1) * POPD;

      function bez(a, b, c, k) { var m = 1 - k; return [m * m * a[0] + 2 * m * k * b[0] + k * k * c[0], m * m * a[1] + 2 * m * k * b[1] + k * k * c[1]]; }

      function render(tMs) {
        if (box.clientWidth !== W || box.clientHeight !== H) sizeCanvases();
        var t = Math.max(0, +tMs || 0);
        var cam = camAt(t, A), cX = cam[0], cY = cam[1], Hs = cam[2];
        // kleine schok in beeld bij elke slag van de stamper
        for (var hk = 0; hk < HITS.length; hk++) {
          var dh = t - HITS[hk];
          if (dh >= 0 && dh < 140) { var amp = 1.6 * (1 - dh / 140); cY += Math.sin(dh * .11) * amp * Hs / H; cX += Math.sin(dh * .083 + 1) * amp * .5 * Hs / H; }
        }
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform2f(U.uRes, cv.width, cv.height);
        gl.uniform4f(U.uCam, cX, cY, Hs, A);
        gl.uniform1f(U.uT, t / 1000);
        gl.uniform1f(U.uDrain, drainK(t));
        gl.uniform1f(U.uFill, fillK(t));
        gl.uniform1f(U.uGlow, glowK(t));
        var shn = sheen(t); gl.uniform2f(U.uSh, shn[0], shn[1]);
        gl.uniform1f(U.uHi, sm(lin(t, HI0, HI1)) * (1 - sm(lin(t, 11900, 12700))));
        gl.uniform1f(U.uLive, 1 - .7 * sm(lin(Hs, 1.5, 3.5)));
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        /* ---- overlay ---- */
        var OW = ov.width, OH = ov.height, S = OH / Hs;
        og.setTransform(1, 0, 0, 1, 0, 0);
        og.clearRect(0, 0, OW, OH);
        var X = function (x) { return (x - cX) * S + OW / 2; }, Y = function (y) { return (y - cY) * S + OH / 2; };
        var oa = objA(t);
        if (t > 2650 && oa > 0) {
          var ks = 1 - .4 * sm(lin(t, 7650, 8050)), ax = X(MORT.x), ay = Y(MORT.y - .04);
          og.save(); og.beginPath(); og.rect(X(0), Y(0), PA * S, S); og.clip();
          og.translate(ax, ay); og.scale(ks, ks); og.translate(-ax, -ay);
          drawBeat1(t, X, Y, S, oa);
          og.restore();
        }
        if (t > POP0 - 10 && t < 13000) drawGrid(t, X, Y, S, OW, OH);
      }

      function sprite(img2, x, y, w, h, alpha, rot) {
        og.save(); og.globalAlpha = alpha; og.translate(x, y); if (rot) og.rotate(rot); og.drawImage(img2, -w / 2, -h / 2, w, h); og.restore();
      }

      function drawBeat1(t, X, Y, S, oa) {
        var g = og, mx = X(MORT.x), rimY = Y(RIMY), mw = MORT.w * S;
        var morA = sm(lin(t, 2700, 3050)) * oa;
        var sc = mw / (MOR.hw * 2);
        // eikenhouten plank aan de muur, met slagschaduw
        var shelfA = sm(lin(t, 2650, 2950)) * oa;
        if (shelfA > 0) {
          var sk = S / SH_PPU, shY = SHELF_Y + .010 * (1 - eout(lin(t, 2650, 2950)));
          g.globalAlpha = shelfA;
          g.drawImage(SHELF.cv, X(SHELF_X0) - SHELF.pad * sk, Y(shY) - SHELF.pad * sk, SHELF.cv.width * sk, SHELF.cv.height * sk);
          g.globalAlpha = 1;
        }
        // hoeveel slagen van de stamper zijn er al geweest
        var nh = 0; for (var hi2 = 0; hi2 < HITS.length; hi2++) if (t >= HITS[hi2]) nh = hi2 + 1;
        // stand van de stamper (ook voor zijn schaduw op de muur)
        var pp = null, pIn = sm(lin(t, 3480, 3760)), pOut = sm(lin(t, HITS[3] + 120, HITS[3] + 420));
        if (pIn > 0 && pOut < 1) {
          var lift;
          if (nh === 0) lift = 1 - Math.pow(lin(t, HITS[0] - 90, HITS[0]), 3);
          else if (nh < HITS.length) { var u2 = t - HITS[nh - 1], gap = HITS[nh] - HITS[nh - 1]; lift = eout(lin(u2, 0, 120)) * (1 - Math.pow(lin(u2, gap - 85, gap), 3)); }
          else lift = eout(lin(t - HITS[3], 0, 160));
          var PL = mw * 1.15;
          pp = { x: mx + mw * .03, y: rimY + mw * .05 - lift * mw * .50 - (1 - pIn) * mw * .7 - pOut * mw * .8,
                 ang: .32 - .06 * lift + (1 - pIn) * .25, l: PL, w: PL * PEST.width / PEST.height,
                 a: oa * (1 - pOut) * sm(lin(t, 3480, 3620)) };
          // slagschaduw op de muur, rechtsonder; beweegt mee met elke slag
          g.save(); g.beginPath(); g.rect(0, 0, ov.width, Y(SHELF_Y)); g.clip();
          g.globalAlpha = pp.a * .32; g.translate(pp.x + mw * .22, pp.y + mw * .10); g.rotate(pp.ang + .12);
          g.drawImage(PESTSH, -pp.w / 2, -pp.l, pp.w, pp.l);
          g.restore();
        }
        // schaduw van de vijzel op de muur (licht van linksboven) + contactschaduw op de plank
        if (morA > 0) {
          g.save(); g.beginPath(); g.rect(0, 0, ov.width, Y(SHELF_Y)); g.clip();
          g.globalAlpha = morA * .42;
          g.drawImage(BLOB, mx - mw * .34, Y(MORT.y - MORT.h * .95), mw * 1.22, MORT.h * S * 1.2);
          g.restore();
          g.globalAlpha = morA * .7;
          g.drawImage(BLOB, mx - mw * .52, Y(SHELF_Y) - mw * .07, mw * 1.14, mw * .16);
          g.globalAlpha = 1;
          var mS = 1 + .06 * (1 - backOut(lin(t, 2700, 3100)));
          g.save(); g.globalAlpha = morA; g.translate(mx, rimY); g.scale(sc * mS, sc * mS);
          g.drawImage(MOR.back, -MOR.sw / 2, -MOR.padY);
          g.restore();
        }
        // steen: zweeft, schittert, valt in de vijzel, wordt bij elke slag kleiner
        var stA = sm(lin(t, 2750, 3000)) * oa;
        var stoneS = .084 * S;
        if (stA > 0 && t < HITS[3] + 80) {
          var sy, sx = mx, rot = .25 * Math.sin(t * .0021) - .1, ss = 1;
          if (t < 3400) { sy = Y(.325 + .006 * Math.sin(t * .006)); ss = backOut(lin(t, 2750, 3150)); }
          else if (t < 3640) { var k = lin(t, 3400, 3640); sy = Y(lerp(.331, RIMY - .006, k * k)); rot += k * .5; }
          else { var kb = lin(t, 3640, 3780); sy = Y(RIMY - .006 - .012 * bump(kb)); rot += .5; }
          if (nh > 0) { var hk = lin(t, HITS[nh - 1], HITS[nh - 1] + 70); ss = lerp(STONE_SC[nh - 1], STONE_SC[nh], hk) * (1 - .12 * bump(hk)); }
          var h2 = stoneS * ss, sinkY = sy + stoneS * (1 - ss) * .25;
          g.save(); g.globalAlpha = stA;
          if (t >= 3560) { g.beginPath(); g.rect(0, 0, ov.width, rimY + MOR.hw * sc * .1); g.clip(); }
          g.translate(sx, sinkY); g.rotate(rot); g.drawImage(STONE, -h2 / 2, -h2 / 2, h2, h2);
          g.restore();
        }
        // poederhoopje in de vijzel: groeit per slag, stroomt daarna weg
        var heap = (nh > 0 ? lerp(HEAP_SC[nh - 1], HEAP_SC[nh], sm(lin(t, HITS[nh - 1], HITS[nh - 1] + 120))) : 0) * (1 - sm(lin(t, 4800, 5700)));
        if (heap > 0) {
          var hw2 = mw * .80, hh2 = mw * .30 * heap;
          g.save(); g.globalAlpha = oa; g.drawImage(HEAP, mx - hw2 / 2, rimY + mw * .03 - hh2, hw2, hh2 + mw * .02); g.restore();
        }
        // stamper: komt erin, stampt vier keer, gaat weer weg
        if (pp) {
          g.save(); g.globalAlpha = pp.a;
          g.translate(pp.x, pp.y); g.rotate(pp.ang); g.drawImage(PEST, -pp.w / 2, -pp.l, pp.w, pp.l);
          g.restore();
        }
        // voorkant vijzel (schudt even bij elke slag)
        if (morA > 0) {
          var mS2 = 1 + .06 * (1 - backOut(lin(t, 2700, 3100)));
          var jolt = nh > 0 ? bump(lin(t, HITS[nh - 1], HITS[nh - 1] + 90)) * .012 * mw : 0;
          g.save(); g.globalAlpha = morA; g.translate(mx, rimY + jolt); g.scale(sc * mS2, sc * mS2);
          g.drawImage(MOR.front, -MOR.sw / 2, -MOR.padY);
          g.restore();
        }
        // blauwe stofwolkjes en splinters bij elke slag
        if (nh > 0 && t < HITS[3] + 600) {
          for (var i = 0; i < PUFFS.length; i++) {
            var p = PUFFS[i], hT = HITS[p.h], age = (t - hT - p.ph) / 520;
            if (age <= 0 || age >= 1) continue;
            var ea = eout(age);
            var px2 = mx + p.a * mw * (.18 + .45 * ea), py2 = rimY - mw * .02 - ea * p.v * S;
            var rr = p.s * S * (.6 + .9 * ea);
            sprite(PUFF, px2, py2, rr * 2, rr * 2, (1 - age) * .6 * oa);
          }
          for (i = 0; i < CHIPS.length; i++) {
            var ch = CHIPS[i], ka = (t - HITS[ch.h]) / 420;
            if (ka <= 0 || ka >= 1) continue;
            var cxp = mx + Math.cos(ch.a) * ch.v * S * ka, cyp = rimY - mw * .03 + Math.sin(ch.a) * ch.v * S * ka + ka * ka * .10 * S;
            g.globalAlpha = oa * (1 - ka * ka); g.fillStyle = ch.c;
            g.save(); g.translate(cxp, cyp); g.rotate(ka * 8 + i); g.beginPath(); g.moveTo(-ch.s * S * .6, 0); g.lineTo(0, -ch.s * S * .5); g.lineTo(ch.s * S * .5, ch.s * S * .2); g.closePath(); g.fill(); g.restore();
          }
          g.globalAlpha = 1;
        }
        // poederstroom naar de schort: een wolk van poeder die over haar schouder waait
        if (t > 4600 && t < 6700) {
          var P0 = [X(PW0[0]), Y(PW0[1])], PC = [X(PWC[0]), Y(PWC[1])], P1 = [X(PW1[0]), Y(PW1[1])];
          var PE = SEEDS.map(function (q) { return [X(q[0]), Y(q[1])]; });
          var head = eout(lin(t, 4640, 5250)), tail = sm(lin(t, 5450, 6300));
          var nx = -(P1[1] - P0[1]), ny = P1[0] - P0[0], nl = Math.sqrt(nx * nx + ny * ny) || 1; nx /= nl; ny /= nl;
          if (head > tail + .005) {
            for (var j = 0; j < RIB.length; j++) {
              var rb = RIB[j], kk = lerp(tail, head, rb.k);
              var q = bez(P0, PC, P1, kk), wob = Math.sin(kk * 13 - t * .010 + rb.ph) * .010 * S;
              var rs = rb.s * S * (.75 + .5 * Math.sin(kk * Math.PI));
              sprite(PUFF, q[0] + nx * (wob + rb.o * .012 * S), q[1] + ny * (wob + rb.o * .012 * S), rs * 2, rs * 2, oa * .38 * Math.min(1, (head - kk) * 12 + .2));
            }
          }
          for (i = 0; i < PART.length; i++) {
            var pa = PART[i], kp = (t - pa.l) / pa.d;
            if (kp <= 0 || kp >= 1) continue;
            var e = sm(kp), q2 = bez(P0, PC, PE[pa.e], e);
            var off = pa.o * .045 * S * Math.sin(kp * Math.PI) + Math.sin(kp * 9 + pa.o2) * .006 * S;
            g.globalAlpha = oa * Math.min(1, Math.sin(kp * Math.PI) * 1.4) * .85;
            g.fillStyle = pa.c; g.beginPath(); g.arc(q2[0] + nx * off, q2[1] + ny * off, pa.s * S * (1 - .4 * kp), 0, 7); g.fill();
          }
          g.globalAlpha = 1;
        }
        // munten: vallen, tollen, rinkelen op twee stapels
        if (t > 5350) {
          for (var si = 0; si < 2; si++) {
            var st = STACKS[si], bx = X(st.x), by = Y(st.y);
            var cw = COIN_R * 2 * S, ck = cw / 120, step = COIN_T * 2.2 * S;
            var any = false;
            for (i = 0; i < COINS.length; i++) if (COINS[i].st === si && t > COINS[i].t + 260) any = true;
            var nst = 0;
            for (i = 0; i < COINS.length; i++) if (COINS[i].st === si && t > COINS[i].t + 200) nst++;
            if (nst > 0) {    // schaduw van de stapel: op de muur erachter en op de plank
              var shh = nst * step + cw * .3;
              g.save(); g.beginPath(); g.rect(0, 0, ov.width, Y(SHELF_Y)); g.clip();
              g.globalAlpha = .38 * oa; g.drawImage(BLOB, bx - cw * .25, by - shh, cw * 1.3, shh * 1.25); g.restore();
              g.globalAlpha = .65 * oa; g.drawImage(BLOB, bx - cw * .6, by - cw * .07, cw * 1.35, cw * .22); g.globalAlpha = 1;
            }
            for (i = 0; i < COINS.length; i++) {
              var cn = COINS[i]; if (cn.st !== si) continue;
              var kf = (t - cn.t) / 260;
              if (kf < 0) continue;
              var restY = by - (cn.k + 1) * step - COIN_RY * cw, cxx = bx + cn.dx * S;
              if (kf < 1) {      // vallend en tollend
                var fy = lerp(Y(st.y - .26), restY, kf * kf);
                var spin = Math.abs(Math.cos(kf * cn.sp));
                g.save(); g.globalAlpha = oa * sm(Math.min(1, kf * 4)); g.translate(cxx, fy); g.scale(1, .25 + .75 * spin);
                g.drawImage(FACE, -cw / 2, -cw / 2, cw, cw); g.restore();
              } else {
                var bn = bump(lin(t, cn.t + 260, cn.t + 360)) * step * 1.2;
                g.globalAlpha = oa;
                g.drawImage(COIN, cxx - COIN.width / 2 * ck, restY - bn - COIN.oy * ck, COIN.width * ck, COIN.height * ck);
                g.globalAlpha = 1;
                var kl = lin(t, cn.t + 250, cn.t + 520);
                if (kl > 0 && kl < 1) sprite(SPARK, cxx + cw * (.25 - .5 * (cn.k % 2)), restY - cw * .05, cw * 1.1 * bump(kl), cw * 1.1 * bump(kl), oa * .9, kl);
              }
            }
          }
        }
      }

      function drawGrid(t, X, Y, S, OW, OH) {
        var g = og;
        var hi = sm(lin(t, HI0, HI1));
        for (var i = 0; i < THUMBS.length; i++) {
          var th = THUMBS[i], k = lin(t, th.p, th.p + 230);
          if (k <= 0) continue;
          var e = backOut(k), sc = th.h * th.b.scale * S * (.55 + .45 * e);
          var w = th.b.cv.width * sc, h = th.b.cv.height * sc, x = X(th.x), y = Y(th.y);
          if (x + w / 2 < 0 || x - w / 2 > OW || y + h / 2 < 0 || y - h / 2 > OH) continue;
          g.globalAlpha = sm(Math.min(1, k * 2.2)) * (1 - .45 * hi) * (1 - sm(lin(t, 11300, 11800)));
          g.drawImage(th.b.cv, x - w / 2, y - h / 2, w, h);
        }
        g.globalAlpha = 1;
        // teller
        var ca = sm(lin(t, 8900, 9150)) * (1 - sm(lin(t, 11350, 11800)));
        if (ca > 0) {
          var n = 1;
          for (i = 0; i < THUMBS.length; i++) if (t >= THUMBS[i].p + 40) n++;
          var pulse = bump(lin(t, LAST_POP + 40, LAST_POP + 420));
          var fs = OH * .092 * (1 + .28 * pulse), done = n >= 35;
          g.save(); g.globalAlpha = ca; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.font = '400 ' + Math.round(fs) + 'px "Instrument Serif", Georgia, serif';
          g.shadowColor = 'rgba(30,20,8,.55)'; g.shadowBlur = OH * .02; g.shadowOffsetY = OH * .004;
          g.fillStyle = done ? '#f6cf63' : '#fbf6ea';
          g.fillText(String(n), OW / 2, OH * .072);
          g.restore();
        }
        // markering: kleine pijl/gloed boven het melkmeisje is al in de shader (uHi); hier een zachte gouden ring
        if (hi > 0) {
          var a2 = hi * (1 - sm(lin(t, 11900, 12500)));
          var fx = X(GC[0]), fy = Y(GC[1]), fw = (PA + .14) * S, fh = 1.14 * S, pl = 1 + .05 * Math.sin((t - HI0) * .009);
          g.save(); g.globalAlpha = a2 * .8; g.strokeStyle = '#f6cf63'; g.lineWidth = Math.max(1.5, .025 * S);
          g.strokeRect(fx - fw / 2 * pl, fy - fh / 2 * pl, fw * pl, fh * pl); g.restore();
        }
      }

      return {
        render: render,
        destroy: function () {
          gl.deleteTexture(t0); gl.deleteTexture(t1);
          gl.deleteBuffer(buf); gl.deleteProgram(pr); gl.deleteShader(vs); gl.deleteShader(fs);
          var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
          cv.remove(); ov.remove(); box.style.position = hadPos;
        }
      };
    }
  };
})();
