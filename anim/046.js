/* Tijdlijst - animatie 046 "Napoleon steekt de Alpen over" (Jacques-Louis David, 1801)
   Eén WebGL-fragmentshader laat het schilderij zelf bewegen: wolken jagen, de cape klappert,
   manen en staart waaien.  Beat 1 ("in het echt"): de wind valt weg, het licht wordt grauw,
   het witte paard zakt voorover en wordt een bruine muilezel met lange oren die sjokt;
   Napoleon laat zijn wijzende arm zakken.  Beat 2 ("zo schilderde David hem"): een penseel
   zet hem overeind en schildert van rechts naar links de heldenversie er weer overheen,
   eerst de kalme Napoleon, als laatste het wilde paard; dan barst de storm los.
   render(t) is een pure functie van t. */
(function () {
  'use strict';
  var PA = 699 / 820;            // beeldverhouding schilderij (b/h)

  /* ---------- tijdlijn-helpers ---------- */
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lin(t, a, b) { return cl((t - a) / (b - a), 0, 1); }
  function sm(x) { return x * x * (3 - 2 * x); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- camera: [t, u, v, zoom t.o.v. 'cover'] (zoom < 1: hele doek met wazige rand) ---------- */
  var CAM = [
    [0,     .445, .300, 1.22],
    [900,   .435, .285, 1.28],
    [2700,  .420, .400, .960],
    [5300,  .440, .440, .880],
    [6150,  .500, .500, .660],
    [7750,  .500, .500, .660],
    [9250,  .596, .225, 1.58],
    [10700, .590, .232, 1.64],
    [12350, .500, .500, .645]
  ];
  var CAMT = (function () {
    var n = CAM.length, T = [];
    for (var i = 0; i < n; i++) {
      if (i === 0 || i === n - 1) { T.push([0, 0, 0]); continue; }
      var a = CAM[i - 1], b = CAM[i + 1], dt = b[0] - a[0];
      T.push([(b[1] - a[1]) / dt, (b[2] - a[2]) / dt, (Math.log(b[3]) - Math.log(a[3])) / dt]);
    }
    return T;
  })();
  function camAt(t) {
    var n = CAM.length;
    if (t <= CAM[0][0]) return [CAM[0][1], CAM[0][2], CAM[0][3]];
    if (t >= CAM[n - 1][0]) { var L = CAM[n - 1], e = (t - L[0]) / 1000; return [L[1], L[2], L[3] * (1 + .006 * Math.sin(e * 1.4))]; }
    for (var i = 0; i < n - 1; i++) {
      var a = CAM[i], b = CAM[i + 1];
      if (t <= b[0]) {
        var dt = b[0] - a[0], k = (t - a[0]) / dt, k2 = k * k, k3 = k2 * k;
        var h00 = 2 * k3 - 3 * k2 + 1, h10 = k3 - 2 * k2 + k, h01 = -2 * k3 + 3 * k2, h11 = k3 - k2;
        var ta = CAMT[i], tb = CAMT[i + 1];
        return [h00 * a[1] + h10 * dt * ta[0] + h01 * b[1] + h11 * dt * tb[0],
                h00 * a[2] + h10 * dt * ta[1] + h01 * b[2] + h11 * dt * tb[1],
                Math.exp(h00 * Math.log(a[3]) + h10 * dt * ta[2] + h01 * Math.log(b[3]) + h11 * dt * tb[2])];
      }
    }
  }

  /* ---------- verhaal-parameters ---------- */
  var R0 = 6150, R1 = 7750, NC = 7;            // penseel schildert de heldenversie terug (7 banen)
  function revAt(t) { var k = lin(t, R0, R1); return .3 * sm(k) + .7 * k; }
  function spring(k) { return k <= 0 ? 0 : 1 - Math.exp(-5 * k) * Math.cos(9 * k); }
  // de 'echte' versie. A: [rotatie, wind, grauw, bruin]  B: [cape slap, oren, flap ver oor, flap voor oor]
  // C: [verschuiving x, verschuiving y, arm omlaag, -]
  function realParams(t, A, B, C) {
    var wind = lerp(1, 0, sm(lin(t, 650, 1550)));
    var grey = sm(lin(t, 700, 1800)), tint = sm(lin(t, 1150, 2250)), droop = sm(lin(t, 800, 1900));
    var slump = sm(lin(t, 1150, 2450)), arm = sm(lin(t, 1350, 2300));
    var pk = sm(lin(t, 2450, 3100)), ph = 2 * Math.PI * (t - 2450) / 1100;
    var up = 1 - spring(lin(t, 5500, 6250));          // het penseel zet hem weer overeind
    var th = -.38 * slump + pk * .052 * Math.sin(ph);
    var bob = pk * .013 * (.5 - .5 * Math.cos(2 * ph));
    var ek = (t - 2600) / 900, eg = spring(ek);
    var wob = ek > 0 ? .34 * Math.exp(-4 * ek) * Math.sin(16 * ek) : 0;
    A[0] = th * up; A[1] = wind; A[2] = grey; A[3] = tint;
    B[0] = droop * cl(up, 0, 1); B[1] = eg;
    B[2] = pk * .16 * Math.sin(ph - 1.0) + wob; B[3] = pk * .12 * Math.sin(ph - 1.6) - wob * .8;
    C[0] = .10 * slump * up; C[1] = -bob * up; C[2] = arm * cl(up, 0, 1); C[3] = 0;
  }
  function heroParams(t, A) {
    var k = lin(t, 7550, 9600);
    A[0] = k > 0 && k < 1 ? .065 * Math.exp(-2.6 * k) * Math.sin(k * Math.PI * 3) : 0;   // steigert nog even extra
    A[1] = lerp(lerp(1, 1.75, sm(lin(t, 7300, 8100))), .6, sm(lin(t, 10800, 12400)));
    A[2] = 0; A[3] = 0;
  }

  /* ---------- penseel (schilderij-coordinaten), van rechts naar links ---------- */
  function bU(r) { return .97 - .94 * r; }
  function bV(r) { return .5 - .40 * Math.cos(r * Math.PI * NC); }
  function brushAt(t) {
    var vis = lin(t, 5550, 5850) * (1 - lin(t, R1 + 120, R1 + 420));
    if (vis <= 0) return null;
    if (t < R0) { var k = sm(lin(t, 5550, R0)); return { u: lerp(1.38, bU(0), k), v: lerp(-.30, bV(0), k), vis: vis, lift: 1 - k }; }
    if (t < R1) { var r = revAt(t); return { u: bU(r), v: bV(r), vis: vis, lift: 0 }; }
    var k2 = sm(lin(t, R1, R1 + 420));
    return { u: lerp(bU(1), -.42, k2), v: lerp(bV(1), .62, k2), vis: vis, lift: k2 };
  }

  /* ---------- shaders ---------- */
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform sampler2D uTex,uM1,uM2,uM3,uPlate,uLobe,uEar;',
    'uniform vec2 uRes;uniform vec4 uCam,uRA,uRB,uRC,uHA;uniform float uT,uRev,uGO;',
    'const float PA=' + PA.toFixed(5) + ';',
    'const vec2 PIV=vec2(' + (.55 * PA).toFixed(5) + ',.93);',      // achterhoeven: draaipunt van paard + ruiter
    'const vec2 SH=vec2(' + (.50 * PA).toFixed(5) + ',.205);',      // schouder: aanhechting van de cape-slip
    'const vec2 TIP=vec2(' + (.21 * PA).toFixed(5) + ',.09);',
    'const vec2 AS=vec2(' + (.548 * PA).toFixed(5) + ',.214);',     // schouder van de wijzende arm
    'const vec2 EN=vec2(' + (.452 * PA).toFixed(5) + ',.197);',     // voet van het voorste oor (op de kruin)
    'const vec2 EF=vec2(' + (.474 * PA).toFixed(5) + ',.190);',     // voet van het achterste oor
    'float h11(float p){return fract(sin(p*127.1)*43758.5453);}',
    'float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}',
    'vec2 toA(vec2 u){return vec2(u.x*PA,u.y);}',
    // grauw, licht warme bewolking: minder verzadiging en contrast
    'vec3 grd(vec3 c,float k){float g=lum(c);vec3 o=mix(vec3(g),c,.35)*vec3(1.03,1.,.93)*.88+vec3(.055,.05,.045);return mix(c,o,k);}',
    'vec2 frA(vec2 a){return vec2(a.x/PA,a.y);}',
    'mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}',
    'float inb(vec2 q){vec2 a=step(vec2(0.),q)*step(q,vec2(1.));return a.x*a.y;}',
    // achtergrond zonder ruiter, wolken stromen met de wind mee (naar links)
    'vec3 plateFlow(vec2 uv,float k){',
    ' if(k<.003)return texture2D(uPlate,uv).rgb;',
    ' vec2 vel=(vec2(-.050,.013)+.013*vec2(sin(uv.y*9.+uv.x*3.),cos(uv.x*7.-uv.y*5.)))*k;',
    ' vec3 mean=texture2D(uPlate,uv,3.).rgb;',
    ' float P=2.4;vec3 acc=vec3(0.);float w2=0.;',
    ' for(int i=0;i<3;i++){float f=fract(uT/P+float(i)/3.);float w=sin(3.14159*f);w*=w;w*=w;',
    '  acc+=(texture2D(uPlate,uv-vel*(f-.5)).rgb-mean)*w;w2+=w*w;}',
    ' return clamp(mean+acc/sqrt(w2),0.,1.);}',
    // muilezel-oor (geschilderde sprite); a<0 is de wortel die over het hoofd ligt
    'vec4 ear(vec2 q,vec2 b,float an,float L){',
    ' if(L<.002)return vec4(0.);',
    ' vec2 d=q-b;vec2 dr=vec2(cos(an),sin(an));vec2 pr=vec2(-dr.y,dr.x);',
    ' float a=dot(d,dr)/L,c=dot(d,pr)/(L*.50);',
    ' if(a<-.18||a>1.||abs(c)>.5)return vec4(0.);',
    ' return texture2D(uEar,vec2(c+.5,(1.-a)/1.18));}',
    // het hele schilderij met een set verhaal-parameters
    'vec3 comp(vec2 uv,vec4 A,vec4 B,vec4 C){',
    ' float th=A.x,wind=A.y,grey=A.z,tint=A.w,droop=B.x,eg=B.y,T=uT;',
    ' vec4 m1=texture2D(uM1,uv);',
    ' vec3 col=plateFlow(uv,m1.a*wind);',
    ' vec2 pA=toA(uv);',
    ' vec2 qA=PIV+rot(-th)*(pA-PIV-C.xy);',
    // cape-slip: klappert in de wind, hangt slap zonder wind
    ' vec2 lA=SH+rot(.20*droop)*(qA-SH)/(1.-.08*droop);',
    ' vec2 ax=normalize(TIP-SH);vec2 nn=vec2(-ax.y,ax.x);float LL=length(TIP-SH);',
    ' float s=clamp(dot(lA-SH,ax)/LL,0.,1.3);',
    ' float fl=sin(s*8.5-T*7.)+.45*sin(s*15.-T*11.3+1.3);',
    ' lA-=nn*(.017*wind*s*s*fl)+ax*(.006*wind*s*cos(s*7.-T*7.));',
    ' vec2 lu=frA(lA);',
    ' vec3 lc=texture2D(uLobe,lu).rgb;',
    ' float la=texture2D(uM1,lu).g*smoothstep(.03,.11,lc.r-lc.b)*inb(lu);',
    // manen, staart, cape rechts
    ' vec4 m2=texture2D(uM2,frA(qA));',
    ' vec2 dm=normalize(vec2(-.8,.6));',
    ' vec2 d=m2.r*vec2(.6,.8)*.0050*sin(dot(qA,dm)*55.-T*8.5+sin(qA.y*30.)*1.5);',
    ' d+=m2.g*vec2(.15,1.)*.0065*sin(dot(qA,vec2(-1.,.1))*45.-T*8.+qA.y*20.);',
    ' d+=m2.b*vec2(1.,-.25)*.0055*sin(T*3.1+qA.y*12.);',
    ' d+=m2.a*vec2(sin(qA.y*22.-T*5.),cos(qA.x*19.+T*4.3))*.0035;',
    ' vec2 q2=frA(qA-d*wind);',
    ' vec3 rc=texture2D(uTex,q2).rgb;',
    ' vec4 mq=texture2D(uM1,q2),m3=texture2D(uM3,q2);',
    ' float rk=clamp(abs(th)*14.+length(C.xy)*25.,0.,1.);',
    ' float ra=mix(mq.r,smoothstep(.25,.85,m3.a),rk)*inb(q2);',
    ' vec2 au=q2;float am=0.;',
    ' if(C.z>.001){ra*=1.-m3.b;',                       // wijzende arm weg ...
    '  au=frA(AS+rot(1.95*C.z)*(qA-AS));am=texture2D(uM3,au).b*inb(au);}',   // ... en gezakt terug
    // wit paard -> bruine muilezel met korte donkere manen
    ' if(tint>.001){float L=lum(rc);',
    '  vec3 mu=mix(vec3(.075,.055,.042),vec3(.34,.235,.16),smoothstep(.07,.70,L));',
    '  mu=mix(mu,vec3(.56,.44,.33),smoothstep(.70,1.,L));',
    '  vec3 mn=mu*vec3(.66,.62,.60);',
    '  rc=mix(rc,mu,m3.r*tint);',
    '  rc=mix(rc,mn,m3.g*tint);}',
    ' float gk=grey*.45;',
    ' col=mix(col,lc,la);col=grd(col,gk);',
    ' col=mix(col,grd(rc,gk),ra);',
    ' if(eg>.001){float nm=1.-mq.b;',
    '  vec4 fe=ear(qA,EF,-.90+B.z,.092*eg);col=mix(col,grd(fe.rgb,gk),fe.a*nm);',
    '  vec4 ne=ear(qA,EN,-1.17+B.w,.100*eg);col=mix(col,grd(ne.rgb,gk),ne.a*nm);}',
    ' if(am>.001)col=mix(col,grd(texture2D(uTex,au).rgb,gk),am);',
    ' return col;}',
    // penseelstreken die met de zigzag van het penseel meegaan (gespiegeld: van rechts naar links)
    'vec2 reveal(vec2 uv,float rv){',
    ' vec2 q=vec2((1.-uv.x)*PA,uv.y);vec2 cs=vec2(.066,.20);',
    ' float c0=floor(q.x/cs.x);float vis=0.,fresh=0.;',
    ' for(int i=-1;i<=1;i++){float cc0=c0+float(i);float oy=h11(cc0*1.7+.3)*cs.y;float r0=floor((q.y-oy)/cs.y);',
    '  for(int j=-1;j<=1;j++){vec2 id=vec2(cc0,r0+float(j));float hh=h21(id);',
    '   vec2 cc=vec2((id.x+.5)*cs.x+(h21(id+3.1)-.5)*cs.x*.45,(id.y+.5)*cs.y+oy+(h21(id+7.7)-.5)*cs.y*.3);',
    '   vec2 p=q-cc;p.x+=p.y*(.40+.2*hh);',
    '   float al=p.y/(cs.y*.72),ac=p.x/(cs.x*(.78+.3*h21(id+1.3)));',
    '   float rg=.09*sin(al*9.+hh*20.)+.06*sin(ac*13.+hh*7.);',
    '   float ins=1.-smoothstep(.70,1.,al*al*al*al+ac*ac+rg);',
    '   if(ins<=0.)continue;',
    '   float o=(cc.x/PA-.03)/.94;float k=floor(o*7.);float dn=mod(k,2.)<1.?1.:0.;',
    '   float vf=clamp((cc.y-.1)/.8,0.,1.);vf=dn>.5?vf:1.-vf;',
    '   float thr=(k+acos(1.-2.*vf)/3.14159)/7.-.012+hh*.03;',
    '   float spp=clamp((rv-thr)/.03,0.,1.);',
    '   float a01=dn>.5?al*.5+.5:.5-al*.5;',
    '   float v=smoothstep(.45,.9,ins)*smoothstep(a01-.05,a01+.05,spp*1.2-.1);',
    '   vis=max(vis,v);fresh=max(fresh,v*ins*ins*(1.-smoothstep(0.,.07,rv-thr-.03)));}}',
    ' float kp=floor(((1.-uv.x)-.03)/.94*7.);',
    ' vis=max(vis,smoothstep(0.,.03,rv-(kp+1.)/7.-.05));',
    ' return vec2(vis,fresh*(1.-vis*.4));}',
    'void main(){',
    ' vec2 s=vec2(gl_FragCoord.x/uRes.x,1.-gl_FragCoord.y/uRes.y);',
    ' vec2 uv=uCam.xy+(s-.5)*uCam.zw;',
    ' vec3 col;',
    ' float e=max(max(-uv.x,uv.x-1.),max(-uv.y,uv.y-1.));',
    ' if(e>0.){',                      // buiten het doek: wazig gespiegeld schilderij, donker
    '  vec2 mu=1.-abs(1.-abs(uv));',
    '  col=texture2D(uPlate,mu,5.).rgb*.42+vec3(.02,.03,.03);',
    '  col*=mix(.55,1.,smoothstep(0.,.05,e));',
    '  float g=lum(col);col=mix(col,vec3(g),uGO*.5);',
    ' }else{',
    '  if(uRev<=0.)col=comp(uv,uRA,uRB,uRC);',
    '  else if(uRev>=1.)col=comp(uv,uHA,vec4(0.),vec4(0.));',
    '  else{vec2 rv=reveal(uv,uRev);',
    '   if(rv.x>.995)col=comp(uv,uHA,vec4(0.),vec4(0.));',
    '   else if(rv.x<.005)col=comp(uv,uRA,uRB,uRC);',
    '   else col=mix(comp(uv,uRA,uRB,uRC),comp(uv,uHA,vec4(0.),vec4(0.)),rv.x);',
    '   col+=rv.y*vec3(.10,.085,.06);}',     // natte verf glimt even
    ' }',
    ' float vg=length((s-.5)*vec2(1.,.9));col*=1.-.20*smoothstep(.45,.85,vg);',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');

  /* ---------- maskers (schilderij-coordinaten) ---------- */
  var FIG = [[.198, .085], [.250, .068], [.315, .075], [.370, .090], [.418, .110], [.430, .092], [.440, .078], [.466, .078], [.490, .106], [.508, .132], [.525, .142], [.558, .130], [.600, .114], [.656, .117], [.706, .146], [.742, .174], [.775, .212], [.810, .250], [.838, .305], [.822, .356], [.775, .384], [.748, .418], [.722, .435], [.712, .470], [.705, .488], [.740, .502], [.805, .532], [.868, .572], [.905, .625], [.905, .690], [.862, .720], [.800, .737], [.780, .765], [.835, .828], [.812, .905], [.730, .952], [.600, .960], [.440, .958], [.435, .890], [.438, .830], [.422, .760], [.428, .705], [.412, .655], [.378, .632], [.318, .628], [.250, .602], [.188, .578], [.182, .632], [.174, .668], [.122, .668], [.108, .602], [.082, .588], [.068, .628], [.060, .675], [-.01, .675], [-.01, .600], [.010, .585], [.050, .555], [.100, .522], [.150, .495], [.215, .458], [.236, .400], [.222, .340], [.215, .275], [.235, .240], [.240, .215], [.244, .190], [.236, .165], [.212, .142], [.200, .120]];
  var LOBE = [[.198, .085], [.250, .068], [.315, .075], [.370, .090], [.416, .114], [.455, .140], [.490, .164], [.507, .182], [.492, .192], [.455, .184], [.418, .178], [.390, .186], [.357, .193], [.320, .198], [.285, .200], [.262, .192], [.252, .170], [.244, .152], [.222, .144], [.208, .130], [.199, .100]];
  var NAP = [[.525, .165], [.53, .15], [.64, .13], [.73, .18], [.83, .30], [.76, .37], [.71, .39], [.70, .47], [.66, .50], [.60, .53], [.56, .57], [.52, .60], [.505, .70], [.46, .71], [.43, .62], [.40, .56], [.37, .52], [.37, .47], [.44, .445], [.50, .37], [.515, .30], [.512, .225]];
  var ARM = [[.449, .097], [.466, .094], [.488, .120], [.513, .137], [.540, .160], [.562, .186], [.566, .214], [.550, .222], [.523, .195], [.497, .168], [.474, .150], [.452, .138], [.442, .120]];
  var NECK = [[.30, .25], [.36, .245], [.43, .23], [.48, .225], [.50, .26], [.505, .33], [.48, .40], [.44, .46], [.40, .48], [.33, .47], [.285, .45], [.27, .40], [.275, .33], [.288, .28]];
  var MANET = [[.235, .335], [.28, .29], [.33, .265], [.38, .25], [.43, .23], [.47, .215], [.505, .235], [.51, .30], [.50, .36], [.47, .42], [.44, .46], [.40, .48], [.33, .47], [.27, .45], [.235, .39]];
  var HORSE = [[.30, .255], [.37, .25], [.43, .245], [.48, .26], [.50, .40], [.58, .50], [.70, .50], [.80, .53], [.86, .575], [.885, .63], [.88, .67], [.84, .69], [.78, .71], [.70, .745], [.66, .80], [.60, .855], [.50, .865], [.44, .84], [.43, .75], [.43, .68], [.40, .635], [.32, .625], [.25, .60], [.185, .58], [.175, .64], [.15, .645], [.13, .60], [.10, .585], [.07, .62], [.06, .665], [.02, .66], [.012, .60], [.02, .578], [.05, .552], [.10, .518], [.15, .492], [.21, .466], [.248, .45], [.25, .40], [.255, .34], [.27, .29]];
  var HEAD = [[.255, .175], [.32, .165], [.40, .160], [.47, .165], [.505, .19], [.50, .23], [.46, .26], [.40, .285], [.33, .27], [.27, .25], [.25, .215]];
  var LEGS = [[.43, .86], [.44, .95], [.62, .96], [.82, .93], [.84, .82], [.78, .76], [.66, .80], [.60, .855], [.50, .865]];
  var MANE = [[.245, .335], [.29, .29], [.34, .27], [.39, .27], [.425, .29], [.43, .33], [.425, .40], [.44, .45], [.40, .48], [.33, .47], [.27, .44], [.245, .39]];
  var TAIL = [[.425, .735], [.47, .715], [.53, .725], [.60, .735], [.66, .75], [.68, .79], [.64, .83], [.58, .855], [.50, .86], [.45, .84], [.42, .79]];
  var DTAIL = [[.70, .50], [.80, .53], [.88, .575], [.905, .63], [.90, .68], [.85, .70], [.79, .715], [.75, .73], [.72, .70], [.80, .66], [.83, .62], [.79, .58], [.72, .55]];
  var CAPER = [[.64, .235], [.70, .20], [.77, .22], [.82, .27], [.835, .31], [.81, .35], [.76, .37], [.70, .385], [.66, .36], [.64, .30]];
  var SKY = [[0, 0], [1, 0], [1, .50], [.9, .49], [.8, .46], [.6, .42], [.4, .42], [.3, .38], [.2, .33], [.1, .28], [0, .24]];

  var MW = 512, MH = Math.round(512 / PA);
  function blur(a, r, passes) {
    if (r < 1) return a;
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
  // push-pull: vult gaten (w=0) glad op vanuit de bekende pixels (w=1)
  function inpaint(rgb, w, W, H) {
    var lv = [{ W: W, H: H, c: new Float32Array(W * H * 3), w: new Float32Array(w) }], i, k;
    for (i = 0; i < W * H; i++) for (k = 0; k < 3; k++) lv[0].c[i * 3 + k] = rgb[i * 3 + k] * w[i];
    while (lv[lv.length - 1].W > 1 || lv[lv.length - 1].H > 1) {
      var A = lv[lv.length - 1], W2 = Math.max(1, Math.ceil(A.W / 2)), H2 = Math.max(1, Math.ceil(A.H / 2));
      var B = { W: W2, H: H2, c: new Float32Array(W2 * H2 * 3), w: new Float32Array(W2 * H2) };
      for (var y = 0; y < H2; y++) for (var x = 0; x < W2; x++) {
        var sc0 = 0, sc1 = 0, sc2 = 0, sw = 0;
        for (var dy = 0; dy < 2; dy++) for (var dx = 0; dx < 2; dx++) {
          var xx = Math.min(A.W - 1, x * 2 + dx), yy = Math.min(A.H - 1, y * 2 + dy), j = yy * A.W + xx;
          sc0 += A.c[j * 3]; sc1 += A.c[j * 3 + 1]; sc2 += A.c[j * 3 + 2]; sw += A.w[j];
        }
        var o = y * W2 + x, nw = Math.min(1, sw);
        if (sw > 1e-6) { B.c[o * 3] = sc0 / sw * nw; B.c[o * 3 + 1] = sc1 / sw * nw; B.c[o * 3 + 2] = sc2 / sw * nw; }
        B.w[o] = nw;
      }
      lv.push(B);
    }
    var top = lv[lv.length - 1], F = new Float32Array(3);
    if (top.w[0] > 1e-6) for (k = 0; k < 3; k++) F[k] = top.c[k] / top.w[0];
    var FW = 1, FH = 1;
    for (var l = lv.length - 2; l >= 0; l--) {
      var C = lv[l], N = new Float32Array(C.W * C.H * 3);
      for (var y2 = 0; y2 < C.H; y2++) {
        var fy = cl((y2 + .5) / 2 - .5, 0, FH - 1), y0 = Math.floor(fy), y1 = Math.min(FH - 1, y0 + 1), ty = fy - y0;
        for (var x2 = 0; x2 < C.W; x2++) {
          var fx = cl((x2 + .5) / 2 - .5, 0, FW - 1), x0 = Math.floor(fx), x1 = Math.min(FW - 1, x0 + 1), tx = fx - x0;
          var o2 = y2 * C.W + x2, ww = C.w[o2];
          for (k = 0; k < 3; k++) {
            var u = lerp(lerp(F[(y0 * FW + x0) * 3 + k], F[(y0 * FW + x1) * 3 + k], tx), lerp(F[(y1 * FW + x0) * 3 + k], F[(y1 * FW + x1) * 3 + k], tx), ty);
            N[o2 * 3 + k] = C.c[o2 * 3 + k] + (1 - ww) * u;
          }
        }
      }
      F = N; FW = C.W; FH = C.H;
    }
    return F;
  }

  // structuur in het gat: de fijne details (hoogdoorlaat) van links en rechts ernaast gespiegeld erin
  function addDetail(rgb, known, out) {
    var n = MW * MH, k, x, y, i;
    var hp = new Float32Array(n * 3), ch = new Float32Array(n);
    for (k = 0; k < 3; k++) {
      for (i = 0; i < n; i++) ch[i] = rgb[i * 3 + k];
      blur(ch, 4, 2);
      for (i = 0; i < n; i++) hp[i * 3 + k] = rgb[i * 3 + k] - ch[i];
    }
    function pp(d, m) { if (m <= 1) return 0; var p = 2 * m - 2, q = d % p; return q < m ? q : p - q; }
    var Lr = new Int32Array(MW), Rr = new Int32Array(MW), rs = new Int32Array(MW), re = new Int32Array(MW);
    for (y = 0; y < MH; y++) {
      var row = y * MW, last = -1, st = 0;
      for (x = 0; x < MW; x++) { var kn = known[row + x] > .5; if (kn) { if (last !== x - 1) st = x; last = x; rs[x] = st; } Lr[x] = last; }
      last = -1; var en = MW - 1;
      for (x = MW - 1; x >= 0; x--) { if (known[row + x] > .5) { if (last !== x + 1) en = x; last = x; re[x] = en; } Rr[x] = last; }
      for (x = 0; x < MW; x++) {
        if (known[row + x] > .5) continue;
        var L = Lr[x], R = Rr[x], s0 = 0, s1 = 0, s2 = 0, ws = 0, w, src, m;
        var span = (L >= 0 && R >= 0) ? R - L : 0;
        if (L >= 0 && (m = L - rs[L] + 1) >= 8) {
          w = span ? (R - x) / span : 1; src = row + L - pp(x - L, m);
          s0 += w * hp[src * 3]; s1 += w * hp[src * 3 + 1]; s2 += w * hp[src * 3 + 2]; ws += w * w;
        }
        if (R >= 0 && (m = re[R] - R + 1) >= 8) {
          w = span ? (x - L) / span : 1; src = row + R + pp(R - x, m);
          s0 += w * hp[src * 3]; s1 += w * hp[src * 3 + 1]; s2 += w * hp[src * 3 + 2]; ws += w * w;
        }
        if (ws > 0) { ws = 1 / Math.sqrt(ws); i = row + x; out[i * 3] += s0 * ws * .8; out[i * 3 + 1] += s1 * ws * .8; out[i * 3 + 2] += s2 * ws * .8; }
      }
    }
  }

  function buildAll(img) {
    var cv = document.createElement('canvas'); cv.width = MW; cv.height = MH;
    var cx = cv.getContext('2d', { willReadFrequently: true });
    function shapeOps(ops) {   // [[polygonen, 1=wit|0=zwart], ...] na elkaar
      cx.fillStyle = '#000'; cx.fillRect(0, 0, MW, MH);
      ops.forEach(function (op) { cx.fillStyle = op[1] ? '#fff' : '#000';
        op[0].forEach(function (p) { cx.beginPath(); p.forEach(function (q, i) { cx[i ? 'lineTo' : 'moveTo'](q[0] * MW, q[1] * MH); }); cx.closePath(); cx.fill(); }); });
      var d = cx.getImageData(0, 0, MW, MH).data, o = new Float32Array(MW * MH);
      for (var i = 0; i < o.length; i++) o[i] = d[i * 4] / 255;
      return o;
    }
    function shape(polys) {
      cx.fillStyle = '#000'; cx.fillRect(0, 0, MW, MH); cx.fillStyle = '#fff';
      polys.forEach(function (p) { cx.beginPath(); p.forEach(function (q, i) { cx[i ? 'lineTo' : 'moveTo'](q[0] * MW, q[1] * MH); }); cx.closePath(); cx.fill(); });
      var d = cx.getImageData(0, 0, MW, MH).data, o = new Float32Array(MW * MH);
      for (var i = 0; i < o.length; i++) o[i] = d[i * 4] / 255;
      return o;
    }
    var n = MW * MH, i;
    var figP = shape([FIG]);
    var fig = blur(new Float32Array(figP), 2, 2), lobe = blur(shape([LOBE]), 2, 2), nap = blur(shape([NAP]), 3, 2), arm = blur(shape([ARM]), 2, 2), sky = blur(shape([SKY]), 16, 3);
    var mane = blur(shape([MANE]), 9, 2), tail = blur(shape([TAIL]), 9, 2), dtail = blur(shape([DTAIL]), 7, 2), caper = blur(shape([CAPER]), 9, 2);
    var figD = blur(new Float32Array(figP), 8, 2), lobeD = blur(shape([LOBE]), 4, 2), core = blur(shapeOps([[[HORSE, NAP, HEAD, CAPER, LEGS, TAIL, LOBE], 1], [[MANE], 0], [[NECK], 1]]), 6, 1);
    var horseR = blur(shape([HORSE, TAIL, DTAIL, LEGS]), 2, 2), maneR = blur(shape([MANET]), 6, 2), headP = blur(shape([HEAD]), 3, 1);
    // schilderij op maskerresolutie
    cx.drawImage(img, 0, 0, MW, MH);
    var px = cx.getImageData(0, 0, MW, MH).data, rgb = new Float32Array(n * 3);
    for (i = 0; i < n; i++) { rgb[i * 3] = px[i * 4] / 255; rgb[i * 3 + 1] = px[i * 4 + 1] / 255; rgb[i * 3 + 2] = px[i * 4 + 2] / 255; }
    // 1) achtergrond zonder ruiter (ruim om de figuur heen, zodat er geen spookranden achterblijven)
    var kw = new Float32Array(n), ha = new Float32Array(n);
    for (i = 0; i < n; i++) { kw[i] = Math.max(0, 1 - figD[i] * 5); ha[i] = Math.min(1, figD[i] * 3); }
    var plate0 = inpaint(rgb, kw, MW, MH), plate = new Float32Array(plate0);
    addDetail(rgb, kw, plate);
    // 2) figuur-matte: waar het schilderij afwijkt van de lege achtergrond, gesloten en gevederd
    var mt = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var dd = Math.max(Math.abs(rgb[i * 3] - plate0[i * 3]), Math.abs(rgb[i * 3 + 1] - plate0[i * 3 + 1]), Math.abs(rgb[i * 3 + 2] - plate0[i * 3 + 2]));
      mt[i] = sm(cl((dd - .055) / .09, 0, 1));
    }
    blur(mt, 1, 1);
    for (i = 0; i < n; i++) mt[i] = sm(cl((mt[i] - .22) / .3, 0, 1)) * figP[i];
    // opening: losse spikkels (wolkjes, verfvlekjes) verdwijnen, dunne teugels blijven
    blur(mt, 2, 1); for (i = 0; i < n; i++) mt[i] = sm(cl((mt[i] - .55) / .3, 0, 1));
    blur(mt, 2, 1); for (i = 0; i < n; i++) mt[i] = sm(cl((mt[i] - .08) / .3, 0, 1)) * figP[i];
    blur(mt, 1, 1);
    var FA = new Float32Array(n);
    for (i = 0; i < n; i++) {   // buiten de vaste kern: geen stukjes lucht (grijsblauw) meenemen
      var sr = rgb[i * 3], sb = rgb[i * 3 + 2], sL = .299 * sr + .587 * rgb[i * 3 + 1] + .114 * sb;
      var skyl = sm(cl((sb - sr + .01) / .05, 0, 1)) * sm(cl((sL - .28) / .1, 0, 1));
      FA[i] = fig[i] * Math.max(mt[i] * (1 - skyl), sm(cl((core[i] - .82) / .18, 0, 1)));
    }
    // 3) donkere paardenkop binnen de cape-slip (die blijft over de slip heen staan)
    var dk = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2], L = .299 * r + .587 * g + .114 * b;
      dk[i] = (1 - sm(cl((L - .10) / .12, 0, 1))) * (1 - sm(cl((r - b - .03) / .06, 0, 1)));
    }
    blur(dk, 2, 1);
    // 4) muilezel-masker: hele lijf massief (zonder Napoleon en zonder bonte stoffen), manen apart
    var tintM = new Float32Array(n), maneM = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var r3 = rgb[i * 3], g3 = rgb[i * 3 + 1], b3 = rgb[i * 3 + 2];
      var mx = Math.max(r3, g3, b3), mn = Math.min(r3, g3, b3), sat = (mx - mn) / (mx + .001);
      var plain = 1 - sm(cl((sat - .38) / .25, 0, 1));
      tintM[i] = FA[i] * (1 - nap[i]) * (1 - maneR[i]) * plain;
      maneM[i] = FA[i] * maneR[i] * (1 - nap[i]) * plain;
    }
    blur(tintM, 1, 1);
    var M1 = new Uint8Array(n * 4), M2 = new Uint8Array(n * 4), M3 = new Uint8Array(n * 4);
    for (i = 0; i < n; i++) {
      var hk = Math.min(1, dk[i] * 2.5) * headP[i];
      M1[i * 4] = fig[i] * (1 - lobe[i] * (1 - hk)) * 255; M1[i * 4 + 1] = lobe[i] * 255; M1[i * 4 + 2] = nap[i] * 255; M1[i * 4 + 3] = sky[i] * 255;
      M2[i * 4] = mane[i] * 255; M2[i * 4 + 1] = tail[i] * 255; M2[i * 4 + 2] = dtail[i] * 255; M2[i * 4 + 3] = caper[i] * 255;
      M3[i * 4] = tintM[i] * 255; M3[i * 4 + 1] = maneM[i] * 255; M3[i * 4 + 2] = arm[i] * FA[i] * 255; M3[i * 4 + 3] = FA[i] * (1 - lobe[i] * (1 - hk)) * 255;
    }
    // 5) cape-slip zonder paardenhoofd ervoor (alleen cape-kleur als bron)
    var kl = new Float32Array(n), hl = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var r2 = rgb[i * 3], b2 = rgb[i * 3 + 2];
      hl[i] = Math.min(1, dk[i] * 2.5) * Math.min(1, lobeD[i] * 2);
      kl[i] = sm(cl((r2 - b2 - .03) / .08, 0, 1)) * (1 - Math.min(1, hl[i] * 3)) * (1 - arm[i]);
    }
    var lfill = inpaint(rgb, kl, MW, MH);
    for (i = 0; i < n; i++) hl[i] = Math.max(hl[i], arm[i] * lobeD[i]);
    function layer(fill, alpha) {
      var c2 = document.createElement('canvas'); c2.width = MW; c2.height = MH;
      var g2 = c2.getContext('2d'), id = g2.createImageData(MW, MH), d = id.data;
      for (var j = 0; j < n; j++) { d[j * 4] = fill[j * 3] * 255; d[j * 4 + 1] = fill[j * 3 + 1] * 255; d[j * 4 + 2] = fill[j * 3 + 2] * 255; d[j * 4 + 3] = alpha[j] * 255; }
      g2.putImageData(id, 0, 0);
      var big = document.createElement('canvas'); big.width = 1024; big.height = 1024;
      var gb = big.getContext('2d'); gb.drawImage(img, 0, 0, 1024, 1024); gb.drawImage(c2, 0, 0, 1024, 1024);
      return big;
    }
    return { M1: M1, M2: M2, M3: M3, plate: layer(plate, ha), lobe: layer(lfill, hl) };
  }

  /* ---------- muilezel-oor: geschilderd sprite (punt boven, wortel onder) ---------- */
  function dab(c, x, y, len, ang, w, col, bend) {
    var dx = Math.cos(ang) * len / 2, dy = Math.sin(ang) * len / 2;
    c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x - dx, y - dy);
    c.quadraticCurveTo(x - dy * bend, y + dx * bend, x + dx, y + dy); c.stroke();
  }
  function bakeEar() {
    var SW = 128, SH = 320, cv = document.createElement('canvas'); cv.width = SW; cv.height = SH;
    var c = cv.getContext('2d'), r = rng(1801), pick = function (a) { return a[(r() * a.length) | 0]; };
    c.lineCap = 'round';
    // buitenvorm: lang en breed, afgeronde punt; onder y=271 de wortel die over het hoofd valt
    function outer() { c.beginPath(); c.moveTo(24, 320); c.bezierCurveTo(28, 300, 32, 286, 34, 270);
      c.bezierCurveTo(16, 222, 6, 152, 14, 100); c.bezierCurveTo(22, 52, 42, 16, 62, 6); c.bezierCurveTo(70, 2, 80, 5, 86, 13);
      c.bezierCurveTo(108, 46, 121, 110, 117, 160); c.bezierCurveTo(113, 212, 99, 250, 96, 270); c.bezierCurveTo(100, 288, 104, 304, 110, 320); c.closePath(); }
    function inner() { c.beginPath(); c.moveTo(46, 262); c.bezierCurveTo(26, 214, 22, 150, 30, 104); c.bezierCurveTo(38, 62, 52, 34, 66, 22);
      c.bezierCurveTo(86, 50, 100, 104, 98, 156); c.bezierCurveTo(96, 206, 86, 240, 80, 262); c.closePath(); }
    function soft(path, col, bl) { c.save(); c.shadowColor = col; c.shadowBlur = bl; c.shadowOffsetX = 4000; c.translate(-4000, 0); path(); c.fillStyle = '#000'; c.fill(); c.restore(); }
    outer(); var g = c.createLinearGradient(8, 0, 120, 0);
    g.addColorStop(0, '#4e3a2a'); g.addColorStop(.4, '#30241a'); g.addColorStop(1, '#140e0a');
    c.fillStyle = g; c.fill();
    c.save(); outer(); c.clip();
    // binnenkant (opening naar ons toe): warm grijsbruin, links belicht
    c.save(); inner(); c.clip();
    g = c.createLinearGradient(24, 0, 100, 0);
    g.addColorStop(0, '#8a755f'); g.addColorStop(.45, '#5e4c3c'); g.addColorStop(1, '#2a1f17');
    c.fillStyle = g; c.fillRect(0, 0, SW, SH);
    soft(function () { c.beginPath(); c.ellipse(74, 168, 11, 92, .04, 0, 7); }, 'rgba(22,15,11,.8)', 12);
    c.globalAlpha = .35;
    for (var i = 0; i < 70; i++) { var y = 40 + r() * 220, x = 32 + r() * 30 + (y < 90 ? (90 - y) * .3 : 0); dab(c, x, y, 12 + r() * 14, -1.35 + r() * .3, 1 + r(), pick(['#c4b097', '#a8937b', '#d6c4aa']), .1); }
    c.globalAlpha = 1;
    c.restore();
    // donkere rand rond de opening en een donkere punt
    inner(); c.strokeStyle = 'rgba(16,11,8,.55)'; c.lineWidth = 4; c.stroke();
    g = c.createLinearGradient(0, 0, 0, 320);
    g.addColorStop(0, 'rgba(8,6,4,.95)'); g.addColorStop(.12, 'rgba(8,6,4,.45)'); g.addColorStop(.26, 'rgba(8,6,4,0)');
    g.addColorStop(.80, 'rgba(8,6,4,0)'); g.addColorStop(1, 'rgba(14,10,7,.75)');
    c.fillStyle = g; c.fillRect(0, 0, SW, SH);
    // vacht: fijne, rustige streken in de lengte
    c.globalAlpha = .12;
    for (i = 0; i < 160; i++) { var fx = 10 + r() * 106; dab(c, fx, 20 + r() * 280, 18 + r() * 22, Math.PI / 2 + (fx - 64) * .004, 1 + r(), pick(['#6d5a48', '#1d150f', '#8d7a66']), .04); }
    c.globalAlpha = 1;
    soft(function () { c.beginPath(); c.ellipse(17, 150, 3, 66, .08, 0, 7); }, 'rgba(170,146,118,.55)', 5);
    c.restore();
    // schilderachtige randstreken langs de buitenkant
    c.globalAlpha = .6;
    for (i = 0; i < 8; i++) { var t = i / 7; dab(c, lerp(22, 52, t * t), lerp(236, 22, t), 26, -1.38 - t * .3, 2, i % 2 ? '#5b4535' : '#1a120d', .12); }
    for (i = 0; i < 8; i++) { var t2 = i / 7; dab(c, lerp(102, 82, t2 * t2), lerp(240, 24, t2), 24, -1.75 + t2 * .35, 2, i % 2 ? '#0e0a07' : '#2c2018', .12); }
    c.globalAlpha = 1;
    // wortel: korte donkere vachtstreken die over het hoofd uitwaaieren
    c.globalAlpha = .9;
    for (i = 0; i < 36; i++) { var wx = 26 + r() * 80; dab(c, wx, 270 + r() * 38, 14 + r() * 12, Math.PI / 2 + (wx - 66) * .02, 2.5 + r() * 2, pick(['#1a120d', '#22180f', '#140e0a']), .12); }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'destination-out';
    g = c.createLinearGradient(0, 296, 0, 320); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    c.fillStyle = g; c.fillRect(0, 290, SW, 30);
    c.globalCompositeOperation = 'source-over';
    return cv;
  }

  /* ---------- penseel (overlay): dikke ronde kwast vol cape-oranje en wit ---------- */
  function drawBrush(g, x, y, sz, ang, vis, bend) {
    g.save();
    g.globalAlpha = vis;
    g.translate(x, y); g.rotate(ang);
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.fillStyle = 'rgba(8,10,12,.26)';
    g.beginPath(); g.ellipse(sz * .62, sz * .11, sz * .52, sz * .085, 0, 0, Math.PI * 2); g.fill();
    // steel: dik, taps toelopend, gelakt
    function handle() { g.beginPath(); g.moveTo(sz * .36, -sz * .052); g.lineTo(sz * 1.08, -sz * .034); g.quadraticCurveTo(sz * 1.15, 0, sz * 1.08, sz * .034); g.lineTo(sz * .36, sz * .052); g.closePath(); }
    handle(); var hg = g.createLinearGradient(0, -sz * .05, 0, sz * .05);
    hg.addColorStop(0, '#9a5630'); hg.addColorStop(.3, '#6a341b'); hg.addColorStop(1, '#1e0e07');
    g.fillStyle = hg; g.fill();
    g.strokeStyle = 'rgba(255,226,196,.32)'; g.lineWidth = sz * .009;
    g.beginPath(); g.moveTo(sz * .42, -sz * .031); g.lineTo(sz * 1.04, -sz * .02); g.stroke();
    g.fillStyle = 'rgba(222,138,64,.8)'; g.beginPath(); g.ellipse(sz * .50, sz * .016, sz * .035, sz * .016, .15, 0, 7); g.fill();
    g.fillStyle = 'rgba(244,238,224,.7)'; g.beginPath(); g.ellipse(sz * .70, -sz * .012, sz * .022, sz * .011, -.2, 0, 7); g.fill();
    // huls (metaal) met krimpranden
    g.beginPath(); g.moveTo(sz * .17, -sz * .082); g.lineTo(sz * .37, -sz * .058); g.lineTo(sz * .37, sz * .058); g.lineTo(sz * .17, sz * .082); g.closePath();
    var fg = g.createLinearGradient(0, -sz * .08, 0, sz * .08);
    fg.addColorStop(0, '#f4e9c6'); fg.addColorStop(.28, '#c7ae72'); fg.addColorStop(.7, '#7d6638'); fg.addColorStop(1, '#382c16');
    g.fillStyle = fg; g.fill();
    g.strokeStyle = 'rgba(40,30,15,.55)'; g.lineWidth = sz * .008;
    g.beginPath(); g.moveTo(sz * .31, -sz * .066); g.lineTo(sz * .31, sz * .066); g.moveTo(sz * .34, -sz * .062); g.lineTo(sz * .34, sz * .062); g.stroke();
    // haarbos: bol en rond, buigt tegen de beweging in, vol verf
    var bx = bend * sz * .06;
    function tuft() { g.beginPath(); g.moveTo(sz * .175, -sz * .078); g.bezierCurveTo(sz * .10, -sz * .094 + bx * .4, sz * .03, -sz * .07 + bx * .8, 0, bx);
      g.bezierCurveTo(sz * .03, sz * .07 + bx * .8, sz * .10, sz * .094 + bx * .4, sz * .175, sz * .078); g.closePath(); }
    tuft(); g.fillStyle = '#c97a3c'; g.fill();
    g.save(); tuft(); g.clip();
    var pc = ['#f4eee0', '#e9a35c', '#b7612d', '#f6dcb0', '#d98942', '#8c4520', '#fbf7ee'];
    for (var j = 0; j < 19; j++) {
      var yy = -sz * .09 + j * sz * .01;
      g.strokeStyle = pc[j % pc.length]; g.lineWidth = sz * .012;
      g.beginPath(); g.moveTo(sz * .18, yy); g.quadraticCurveTo(sz * .08, yy * .8 + bx * .5, sz * .004, yy * .1 + bx); g.stroke();
    }
    g.fillStyle = 'rgba(250,246,236,.9)'; g.beginPath(); g.ellipse(sz * .045, -sz * .02 + bx * .7, sz * .045, sz * .02, -.15, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(sz * .11, -sz * .055 + bx * .4, sz * .04, sz * .008, -.1, 0, 7); g.fill();
    g.restore();
    g.strokeStyle = 'rgba(70,30,10,.35)'; g.lineWidth = sz * .006; tuft(); g.stroke();
    g.restore();
  }

  (window.ANIMATIES = window.ANIMATIES || {})['046'] = window.TL_ANIM = {
    duur: 13000,
    ondertitels: [
      { van: 150, tot: 4300, c: 'Eigenlijk zat hij op een muilezel', zin: 0 },
      { van: 4300, tot: 6100, c: 'Iets minder stoer, hè?' },
      { van: 6100, tot: 8900, c: 'Maar hij wilde een wild paard', zin: 1 },
      { van: 8900, tot: 11200, c: 'En hij zelf? Doodkalm.' },
      { van: 11200, tot: 13000, c: 'Photoshop, maar dan in 1801' }
    ],
    maak: function (box, img) {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var cv = document.createElement('canvas'), ov = document.createElement('canvas');
      var hadPos = box.style.position;
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      box.appendChild(cv); box.appendChild(ov);
      var og = ov.getContext('2d');
      var W = 0, H = 0, A = 1, bw = 1, bh = 1;
      function sizeCanvases() {
        W = Math.max(1, box.clientWidth); H = Math.max(1, box.clientHeight); A = W / H;
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        cv.style.cssText = 'position:absolute;left:0;top:0;width:' + W + 'px;height:' + H + 'px;display:block';
        ov.width = Math.round(W * dpr); ov.height = Math.round(H * dpr);
        ov.style.cssText = cv.style.cssText + ';pointer-events:none';
        bw = 1; bh = 1; if (A > PA) bh = PA / A; else bw = A / PA;
      }
      sizeCanvases();
      function fallback(g2) {   // noodgeval: stilstaand schilderij
        return {
          render: function () { if (box.clientWidth !== W || box.clientHeight !== H) sizeCanvases(); var s = Math.max(cv.width / img.width, cv.height / img.height); g2.drawImage(img, (cv.width - img.width * s) / 2, (cv.height - img.height * s) / 2, img.width * s, img.height * s); },
          destroy: function () { cv.remove(); ov.remove(); box.style.position = hadPos; }
        };
      }
      var gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false }) ||
               cv.getContext('experimental-webgl', { preserveDrawingBuffer: false });
      if (!gl) return fallback(cv.getContext('2d'));
      var pr, buf, T = [];
      try {
        var shs = [];
        var sh = function (type, src) { var s = gl.createShader(type); shs.push(s); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
        pr = gl.createProgram();
        gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
        gl.linkProgram(pr);
        if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
        shs.forEach(function (s) { gl.detachShader(pr, s); gl.deleteShader(s); });
      } catch (err) {
        // shader werkt niet op dit toestel: GL opruimen en terugvallen op het stilstaande schilderij
        if (pr) gl.deleteProgram(pr);
        var ext0 = gl.getExtension('WEBGL_lose_context'); if (ext0) ext0.loseContext();
        cv.remove(); cv = document.createElement('canvas'); box.insertBefore(cv, ov); W = -1; sizeCanvases();
        if (window.console && console.warn) console.warn('046: WebGL-shader faalt, stilstaand beeld', err);
        return fallback(cv.getContext('2d'));
      }
      gl.useProgram(pr);
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(pr, 'p');
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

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
      // het schilderij zelf op ware resolutie (scherp in de close-up), zonder mipmaps
      var nat = document.createElement('canvas'); nat.width = img.naturalWidth || img.width; nat.height = img.naturalHeight || img.height;
      nat.getContext('2d').drawImage(img, 0, 0, nat.width, nat.height);
      var D = buildAll(img);
      T = [tex(0, nat, 0, 0, false), tex(1, D.M1, MW, MH, false), tex(2, D.M2, MW, MH, false), tex(3, D.M3, MW, MH, false),
           tex(4, D.plate, 0, 0, true), tex(5, D.lobe, 0, 0, false), tex(6, bakeEar(), 0, 0, false)];
      D = null; nat = null;
      var U = {};
      ['uTex', 'uM1', 'uM2', 'uM3', 'uPlate', 'uLobe', 'uEar', 'uRes', 'uCam', 'uRA', 'uRB', 'uRC', 'uHA', 'uT', 'uRev', 'uGO'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uM1, 1); gl.uniform1i(U.uM2, 2); gl.uniform1i(U.uM3, 3); gl.uniform1i(U.uPlate, 4); gl.uniform1i(U.uLobe, 5); gl.uniform1i(U.uEar, 6);
      var RA = [0, 0, 0, 0], RB = [0, 0, 0, 0], RC = [0, 0, 0, 0], HA = [0, 0, 0, 0];

      function render(tMs) {
        if (box.clientWidth !== W || box.clientHeight !== H) sizeCanvases();
        var t = Math.max(0, +tMs || 0);
        var c = camAt(t), z = c[2];
        var vw = bw / z, vh = bh / z, m = .004;
        var cxu = vw >= 1 - 2 * m ? .5 : cl(c[0], m + vw / 2, 1 - m - vw / 2);
        var cyv = vh >= 1 - 2 * m ? .5 : cl(c[1], m + vh / 2, 1 - m - vh / 2);
        realParams(t, RA, RB, RC); heroParams(t, HA);
        var rev = revAt(t);
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform2f(U.uRes, cv.width, cv.height);
        gl.uniform4f(U.uCam, cxu, cyv, vw, vh);
        gl.uniform1f(U.uT, t / 1000);
        gl.uniform4f(U.uRA, RA[0], RA[1], RA[2], RA[3]);
        gl.uniform4f(U.uRB, RB[0], RB[1], RB[2], RB[3]);
        gl.uniform4f(U.uRC, RC[0], RC[1], RC[2], RC[3]);
        gl.uniform4f(U.uHA, HA[0], HA[1], HA[2], HA[3]);
        gl.uniform1f(U.uRev, rev);
        gl.uniform1f(U.uGO, RA[2] * (1 - rev));
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        var b = brushAt(t);
        ov.style.display = b ? 'block' : 'none';
        if (b) {
          og.clearRect(0, 0, ov.width, ov.height);
          var toS = function (p) { return [((p.u - cxu) / vw + .5) * ov.width, ((p.v - cyv) / vh + .5) * ov.height]; };
          var sz = ov.height * .40 * (1 + .10 * b.lift);
          var P0 = toS(b);
          var ang = -1.0 + Math.sin(t * .019) * .06 + Math.cos(t * .011) * .04 - .12 * b.lift;
          // haren buigen tegen de bewegingsrichting in
          var pa = brushAt(t - 16), pb = brushAt(t + 16), bend = 0;
          if (pa && pb) {
            var A0 = toS(pa), B0 = toS(pb), vx = B0[0] - A0[0], vy = B0[1] - A0[1];
            var vl = -Math.sin(ang) * vx + Math.cos(ang) * vy;
            bend = -cl(vl / (sz * .12), -1, 1);
          }
          drawBrush(og, P0[0], P0[1] - b.lift * sz * .05, sz, ang, b.vis, bend);
        }
      }
      return {
        render: render,
        destroy: function () {
          T.forEach(function (x) { gl.deleteTexture(x); });
          gl.deleteBuffer(buf); gl.deleteProgram(pr);
          var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
          cv.remove(); ov.remove(); box.style.position = hadPos;
        }
      };
    }
  };
})();
