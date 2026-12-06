/* Tijdlijst - animatie 052 "De grote golf bij Kanagawa" (Hokusai, 1831)
   Eén WebGL-fragmentshader.  De prent leeft (klauwen van schuim grijpen, schuimvlokken vallen,
   bootjes deinen).  De camera trekt terug: het is een vel papier op een werktafel, naast een gesneden
   houten blok met hetzelfde beeld in spiegelbeeld (en twee kleurblokken).  Een blanco vel valt op het
   blok, een baren (wrijfkussen) wrijft het zigzag aan en de inkt slaat door waar hij geweest is; het
   vel klapt om naar de stapel.  Steeds sneller, tot de hele tafel vol afdrukken ligt.  Dan duiken we
   in één afdruk, naar de piepkleine berg Fuji tussen de golven (licht + rode penseelcirkel), en
   trekken terug tot de hele prent op tafel ligt.   render(t) is een pure functie van t. */
(function () {
  'use strict';
  var PA = 820 / 551;            // beeldverhouding prent
  var SX = 1.85, XH = .925;      // midden van het blok / scharnierlijn van het omklappende vel
  var GG = XH - PA / 2;          // afstand scharnier -> rand van het beeld
  var BR = .235, BX = .50, BY = .29;   // baren: straal, zigzag-bereik (vel-coördinaten)

  /* ---------- helpers (pure functies van t in ms) ---------- */
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lin(t, a, b) { return cl((t - a) / (b - a), 0, 1); }
  function sm(x) { return x * x * (3 - 2 * x); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- camera: wereld-x, wereld-y, beeldhoogte (log) ; Hermite met monotone tangenten ---------- */
  var CAM = [
    [0,     -.120, -.080, .800],
    [1250,  -.070, -.085, .740],
    [2500,   .930, -.060, 2.95],
    [4700,   .930, -.060, 2.95],
    [5500,   .560,  .010, 3.90],
    [6350,   .250,  .000, 8.40],
    [7900,   .160,  .090, .620],
    [9900,   .175,  .100, .580],
    [12300,  .000,  .070, 1.30]
  ];
  var CV = CAM.map(function (k) { return [k[1], k[2], Math.log(k[3])]; });
  var CT = (function () {
    var n = CAM.length, T = [];
    for (var i = 0; i < n; i++) {
      var tg = [0, 0, 0];
      if (i > 0 && i < n - 1) for (var c = 0; c < 3; c++) {
        var d0 = (CV[i][c] - CV[i - 1][c]) / (CAM[i][0] - CAM[i - 1][0]);
        var d1 = (CV[i + 1][c] - CV[i][c]) / (CAM[i + 1][0] - CAM[i][0]);
        tg[c] = d0 * d1 <= 0 ? 0 : 2 / (1 / d0 + 1 / d1);       // harmonisch gemiddelde: geen overshoot
      }
      T.push(tg);
    }
    return T;
  })();
  function camAt(t) {
    var n = CAM.length;
    if (t <= CAM[0][0]) return [CV[0][0], CV[0][1], CAM[0][3]];
    if (t >= CAM[n - 1][0]) {
      var e = (t - CAM[n - 1][0]) / 1000;
      return [CV[n - 1][0], CV[n - 1][1], CAM[n - 1][3] * (1 - .006 * Math.sin(e * 1.4))];
    }
    for (var i = 0; i < n - 1; i++) {
      if (t <= CAM[i + 1][0]) {
        var dt = CAM[i + 1][0] - CAM[i][0], k = (t - CAM[i][0]) / dt, k2 = k * k, k3 = k2 * k;
        var h00 = 2 * k3 - 3 * k2 + 1, h10 = k3 - 2 * k2 + k, h01 = -2 * k3 + 3 * k2, h11 = k3 - k2, o = [];
        for (var c = 0; c < 3; c++) o.push(h00 * CV[i][c] + h10 * dt * CT[i][c] + h01 * CV[i + 1][c] + h11 * dt * CT[i + 1][c]);
        return [o[0], o[1], Math.exp(o[2])];
      }
    }
  }

  /* ---------- het drukken: [vel valt, vel ligt (baren wrijft), omklappen begint, vel ligt op de stapel] ---------- */
  var CYC = [[2550, 2850, 3750, 4150], [4150, 4290, 4620, 4880], [4880, 4970, 5200, 5420]];
  var NS = [4, 2, 2];                         // aantal zigzag-halen van de baren per vel
  var PILE = [[0, 0, 0], [.040, -.030, .035], [-.036, .034, -.030], [0, 0, 0]];
  function barenPt(j, n) { return [j % 2 ? -BX : BX, lerp(-BY, BY, j / n)]; }   // begint rechtsboven, waar de golf (gespiegeld) zit
  function sheetAt(t) {      // {th, h, vis, ox, oy, rho, bar:[x,y,p,n], bh:[h,alpha,angle]} of null
    for (var i = 0; i < CYC.length; i++) {
      var c = CYC[i], n = NS[i];
      if (t < c[0] || t >= c[3]) continue;
      if (t < c[1]) {
        var k = lin(t, c[0], c[1]), e = 1 - Math.pow(1 - k, 2.4), u = 1 - e;
        return { th: 0, h: .85 * u, ox: -.25 * u, oy: -.12 * u, rho: .11 * u, bar: [0, 0, 0, n], bh: [0, 0, 0] };
      }
      if (t < c[2]) {
        var rest = c[2] - c[1], tin = Math.min(110, rest * .2), lt = t - c[1];
        var ks = lin(lt, tin, rest - tin) * n, j = Math.min(Math.floor(ks), n - 1), f = ks - j;
        f = f * f * (3 - 2 * f) * .7 + f * .3;           // wat langzamer bij de keerpunten
        var A = barenPt(j, n), B = barenPt(j + 1, n);
        var bx = lerp(A[0], B[0], f), by = lerp(A[1], B[1], f), p = j + f;
        var hin = 1 - sm(lin(lt, 0, tin)), hout = sm(lin(lt, rest - tin, rest));
        var bh = .55 * hin + .65 * hout;
        var ang = .35 * Math.sin(lt * .011 + i) + (bx / BX) * .25;
        // binnenkomen van rechtsboven, wegvliegen naar rechtsboven
        bx += .35 * hin + .45 * hout; by -= .30 * hin + .35 * hout;
        return { th: 0, h: 0, ox: 0, oy: 0, rho: 0, bar: [bx, by, p, n], bh: [bh, 1 - sm(lin(lt, rest - tin * .5, rest)), ang] };
      }
      var kf = lin(t, c[2], c[3]);
      var ef = kf < .5 ? 4 * kf * kf * kf : 1 - Math.pow(-2 * kf + 2, 3) / 2;
      return { th: Math.PI * ef, h: .02 * Math.sin(Math.PI * kf), ox: 0, oy: 0, rho: 0, bar: barenPt(n, n).concat([n, n]), bh: [0, 0, 0] };
    }
    return null;
  }
  function liveAt(t) {
    var l = lerp(1, .6, sm(lin(t, 1250, 2400)));
    l = lerp(l, 1, sm(lin(t, 6800, 7700)));
    return l * lerp(1, .75, sm(lin(t, 11400, 12800)));
  }

  /* ---------- schuimvlokken (vallen van de klauwen) en sneeuwvlokjes rond Fuji: parameters eenmalig ---------- */
  var NP = 24, NSPRAY = 15;
  var PART = (function () {
    var r = rng(1831), P = [];
    for (var i = 0; i < NP; i++) {
      if (i < NSPRAY) {
        var u = (i + r() * .7) / NSPRAY;
        // langs de vingers van de klauw (prent-uv), vallen naar rechtsonder de trog in
        var ex = lerp(.50, .625, u) + (r() - .5) * .02, ey = lerp(.30, .45, Math.pow(u, .8)) + (r() - .5) * .03;
        P.push({ s: 1, x: (ex - .5) * PA, y: ey - .5, vx: .035 + r() * .07, vy: -.03 + r() * .05, per: 1.3 + r() * .8, ph: r(), sz: .0050 + r() * .0055 });
      } else {
        P.push({ s: 0, x: -.06 + r() * .38, y: -.06 + r() * .20, per: 2.6 + r() * 1.6, ph: r(), sz: .0030 + r() * .0030, w: r() * 6.3 });
      }
    }
    return P;
  })();

  /* ---------- shaders ---------- */
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'uniform sampler2D uTex,uM;',
    'uniform vec2 uRes;uniform vec4 uCam;',
    'uniform float uT,uLive,uFuji,uRing,uRingA,uGlint,uGrid,uTop,uSharp,uCurl,uSurge,uFull;',
    'uniform vec4 uSh;uniform vec3 uShO;uniform vec4 uBar;uniform vec3 uBarH;uniform vec4 uPile[4];uniform vec4 uPt[' + NP + '];',
    'const float PA=' + PA.toFixed(5) + ',SX=' + SX.toFixed(3) + ',XH=' + XH.toFixed(3) + ',GG=' + GG.toFixed(5) + ',MG=.045;',
    'const float BR=' + BR.toFixed(3) + ',BX=' + BX.toFixed(3) + ',BY=' + BY.toFixed(3) + ';',
    'float h11(float p){return fract(sin(p*127.1)*43758.5453);}',
    'float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
    'float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}',
    'mat2 rot2(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}',
    'float boxSD(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}',
    'float inkAt(vec2 uv){vec3 c=texture2D(uTex,uv,.8).rgb;return smoothstep(.80,.42,lum(c)-.10*(c.b-c.r));}',
    'const vec3 PAPER=vec3(.91,.875,.775);',
    // werktafel: donker hout, warm licht in het midden
    'vec3 tableCol(vec2 q,float px){',
    ' float w=vn(vec2(q.x*.9,q.y*6.));',
    ' float gr=.5+.5*sin(q.y*40.+vn(q*vec2(1.1,6.))*2.5+vn(q*vec2(.3,1.5))*5.);',
    ' gr=mix(gr,.5,smoothstep(.004,.02,px));',
    ' vec3 c=mix(vec3(.10,.064,.045),vec3(.215,.140,.090),w*.55+gr*.45);',
    ' c*=.88+.24*vn(q*vec2(9.,70.))*(1.-smoothstep(.003,.012,px))+.12*smoothstep(.003,.012,px);',
    ' vec2 lq=q-vec2(.85,-.15);float lp=exp(-dot(lq,lq)/14.);',
    ' return c*(.50+.75*lp);}',
    // de prent zelf (statisch) met papierrand
    'vec3 printTex(vec2 uv,vec2 w,float px){',
    ' vec2 cu=clamp(uv,0.,1.);vec3 c=texture2D(uTex,cu).rgb;',
    ' c+=(c-texture2D(uTex,cu,2.).rgb)*.30*uSharp;',
    ' float inn=smoothstep(-px*1.5,px*1.5,min(min(uv.x,1.-uv.x)*PA,min(uv.y,1.-uv.y)));',
    ' c=mix(PAPER,c,inn);',
    ' c*=1.-.05*vn(w*vec2(520.,120.))*(1.-smoothstep(.0015,.004,px));',
    ' return c;}',
    // ---- de levende prent ----
    'vec2 boat(vec2 uv,vec2 A,vec2 B,float wd,float amp,float f,float ph){',
    ' vec2 ab=(B-A)*vec2(PA,1.),ap=(uv-A)*vec2(PA,1.);float k=clamp(dot(ap,ab)/dot(ab,ab),0.,1.);',
    ' vec2 dd=ap-ab*k;float g=exp(-dot(dd,dd)/(wd*wd));',
    ' vec2 r=(uv-(A+B)*.5)*vec2(PA,1.);float pit=.05*sin(uT*f*.83+ph+1.3);',
    ' vec2 rr=rot2(-pit)*r;',
    ' return g*uLive*(vec2(0.,amp*sin(uT*f+ph))+(r-rr)/vec2(PA,1.));}',
    'vec3 paint(vec2 uv){',
    ' vec4 m=texture2D(uM,uv);float L=uLive;',
    ' vec2 C=vec2(.42,.36);vec2 r=(uv-C)*vec2(PA,1.);',
    // vingers van de klauw krullen (wortel blijft staan), hele kam golft iets naar voren
    ' float tip=m.r*mix(.22,1.,smoothstep(.42,.58,uv.x))*smoothstep(.06,.20,length(r));',
    ' float a=uCurl*tip;vec2 rr=rot2(-a)*r;',
    ' vec2 d=(r-rr)/vec2(PA,1.);',
    ' d+=vec2(.0065,.0025)*uSurge*m.g*smoothstep(.70,.30,uv.y);',
    ' d+=.0018*vec2(sin(uv.y*70.+uT*3.1),cos(uv.x*64.-uT*2.7))*m.r*L;',
    ' float sea=smoothstep(.45,.62,uv.y)*(1.-m.b)*(1.-m.a);',
    ' d+=vec2(.0028*sin(uv.y*22.-uT*1.6+uv.x*5.),.0050*sin(uv.x*15.-uT*2.0+uv.y*9.))*sea*L;',
    ' d+=boat(uv,vec2(.03,.53),vec2(.25,.70),.055,.011,1.9,0.);',
    ' d+=boat(uv,vec2(.56,.71),vec2(.90,.555),.045,.009,2.3,2.1);',
    ' d+=boat(uv,vec2(.42,.78),vec2(.73,.91),.050,.011,1.7,4.0);',
    ' d.x+=.005*sin(uT*.45+uv.y*5.)*m.b*L;',
    ' vec2 src=uv-d;',
    ' vec3 col;',
    ' float fl=m.r*L;',
    ' if(fl>.02){',          // schuim stroomt langs de klauwen (3-fasen flowmap)
    '  vec2 tg=vec2(-r.y,r.x)/max(length(r),.02);vec2 vel=tg*.026*fl/vec2(PA,1.);',
    '  vec3 mean=texture2D(uTex,src,3.).rgb;vec3 acc=vec3(0.);float w2=0.;',
    '  for(int i=0;i<3;i++){float f=fract(uT/1.6+float(i)/3.);float w=sin(3.14159*f);w*=w;',
    '   acc+=(texture2D(uTex,src-vel*(f-.5)).rgb-mean)*w;w2+=w*w;}',
    '  vec3 fc=mean+acc/sqrt(w2);',
    '  col=mix(texture2D(uTex,src).rgb,fc,smoothstep(.02,.35,fl));',
    ' } else col=texture2D(uTex,src).rgb;',
    ' col+=(col-texture2D(uTex,src,2.).rgb)*.30*uSharp;',
    ' col=clamp(col,0.,1.);',
    ' vec2 hw=vec2((uv.x-.5)*PA,uv.y-.5);',
    // schuimvlokken: onregelmatig, iets langgerekt in de valrichting (posities per frame uit JS)
    ' if(hw.x>-.14&&hw.x<.52&&hw.y>-.26&&hw.y<.26){',
    '  for(int i=0;i<' + NP + ';i++){vec4 P=uPt[i];if(P.w<=0.)continue;',
    '   float sz=fract(P.z)/40.;vec2 p=hw-P.xy;if(abs(p.x)+abs(p.y)>sz*3.2)continue;',
    '   float an=floor(P.z)*.0981748;vec2 dr=vec2(cos(an),sin(an));float fi=float(i);',
    '   float el=1.35+.9*h11(fi*3.7);',
    '   vec2 lp=vec2(dot(p,dr)/el,dot(p,vec2(-dr.y,dr.x)));',
    '   float dd=length(lp)+(vn(p/sz*1.7+fi*7.3)-.5)*.75*sz;',
    '   float k=smoothstep(sz,sz*.6,dd);',
    '   col=mix(col,vec3(.975,.965,.925),k*P.w);}',
    ' }',
    // Fuji: licht, sneeuwglans, rode penseelcirkel
    ' if(uFuji>.001||uRingA*uRing>.001){',
    '  vec2 fd=hw-vec2(.196,.150);float fr2=dot(fd,fd);',
    '  float sw=fract(uT*.42);float band=exp(-pow((fd.x*.9-fd.y)-mix(-.14,.16,sw),2.)/.0008);',
    '  float snow=smoothstep(.74,.88,lum(col))*m.a;',
    '  col*=1.-uFuji*.20*smoothstep(.010,.08,fr2);',
    '  float skyish=smoothstep(.40,.62,lum(col))*(1.-smoothstep(.0,.12,col.b-col.r));',
    '  col+=vec3(1.,.76,.48)*uFuji*.26*exp(-fr2/.0035)*skyish*(1.-snow);',
    '  col+=vec3(1.,.93,.78)*band*snow*.75*uFuji;',
    '  if(uRing>0.){',
    '   vec2 e=rot2(-.10)*(hw-vec2(.198,.180))/vec2(.155,.088);float er=length(e);float an=atan(e.y,e.x);',
    '   float ph=mod(an+2.35,6.28318);float tot=6.28318*1.13;float prog=uRing*tot;',
    '   for(int k=0;k<2;k++){float pw=ph+6.28318*float(k);',
    '    if(pw<prog){float fr=pw/tot;float rr0=1.+.07*fr+.025*sin(pw*2.7+.5);',
    '     float wd=(.085-.045*fr)*(.55+.45*smoothstep(0.,.05,fr));',
    '     float off=abs(er-rr0)/wd;',
    '     float dry=vn(vec2(pw*14.,(er-rr0)/wd*2.6+7.));',
    '     float al=smoothstep(1.,.65,off)*mix(1.,smoothstep(.22,.55,dry),smoothstep(.55,1.,fr)*.8+.15);',
    '     al*=smoothstep(prog,prog-.06,pw);',
    '     col=mix(col,vec3(.80,.17,.09)*(.9+.15*vn(vec2(pw*30.,er*40.))),al*.80*uRingA);}}',
    '  }',
    ' }',
    ' return col;}',
    // ---- houten drukblokken ----
    'vec3 woodCol(vec2 b){float gr=.5+.5*sin(b.y*120.+vn(b*vec2(2.,9.))*2.2+b.x*.4);',
    ' return mix(vec3(.62,.42,.27),vec3(.74,.54,.36),.35*gr+.65*vn(b*vec2(3.,40.)));}',
    'vec3 blockCol(vec2 b,float px){',
    ' vec3 wood=woodCol(b);vec3 col=wood*.98;',
    ' if(abs(b.x)<PA*.5&&abs(b.y)<.5){',
    '  vec2 uv=vec2(.5-b.x/PA,b.y+.5);',          // gespiegeld!
    '  float e=2.2/820.;',
    '  float k=inkAt(uv);',
    '  float kx=inkAt(uv+vec2(e,0.))-inkAt(uv-vec2(e,0.));',
    '  float ky=inkAt(uv+vec2(0.,e*PA))-inkAt(uv-vec2(0.,e*PA));',
    '  vec3 nr=normalize(vec3(kx*.8,-ky*.8,.45));',
    '  float dif=clamp(dot(nr,normalize(vec3(-.5,-.6,.8)))/.8,.35,1.7);',
    '  vec3 rec=wood*vec3(.80,.74,.70)*(.86+.22*vn(b*vec2(90.,16.)+vn(b*11.)*3.));',
    '  vec3 ink=vec3(.06,.10,.22)+vec3(.05,.07,.11)*vn(b*28.);',
    '  ink+=vec3(.30,.38,.52)*pow(vn(b*vec2(7.,4.)+3.),3.)*.55;',
    '  col=mix(rec,ink,k)*dif;',
    '  col+=vec3(.55,.62,.78)*exp(-pow(b.x+b.y*.6-uGlint,2.)/.006)*k*.7;',
    '  float edge=smoothstep(.0,.012,min(PA*.5-abs(b.x),.5-abs(b.y)));col=mix(wood*.55,col,edge);',
    ' }',
    ' float sd=boxSD(b,vec2(PA*.5+.10,.60));',
    ' col*=.62+.38*smoothstep(0.,.022,-sd);',
    ' return col;}',
    // kleurblok: alleen de vlakken van één kleur staan nog (lichtblauw of roze/beige)
    'vec3 colBlockCol(vec2 b,float kind){',
    ' vec3 wood=woodCol(b+kind*3.1);vec3 col=wood*.98;',
    ' if(abs(b.x)<PA*.5&&abs(b.y)<.5){',
    '  vec2 uv=vec2(.5-b.x/PA,b.y+.5);vec3 c=texture2D(uTex,uv,1.5).rgb;float l=lum(c);',
    '  float k=kind<.5?smoothstep(.04,.11,c.b-c.r)*smoothstep(.30,.50,l)*smoothstep(.92,.80,l)',
    '                 :smoothstep(.03,.09,c.r-c.b)*smoothstep(.95,.72,l)*smoothstep(.30,.50,l);',
    '  vec3 rec=wood*vec3(.78,.72,.68)*(.86+.2*vn(b*vec2(70.,14.)));',
    '  vec3 ink=kind<.5?vec3(.40,.58,.76):vec3(.86,.60,.50);ink*=.85+.2*vn(b*vec2(30.,8.)+kind);',
    '  col=mix(rec,ink,k);',
    '  float edge=smoothstep(.0,.015,min(PA*.5-abs(b.x),.5-abs(b.y)));col=mix(wood*.55,col,edge);',
    ' }',
    ' float sd=boxSD(b,vec2(PA*.5+.10,.60));',
    ' col*=.62+.38*smoothstep(0.,.03,-sd);',
    ' return col;}',
    // ---- de baren (wrijfkussen van bamboeblad met gedraaid handvat), van boven gezien ----
    'vec3 barenCol(vec2 p){',
    ' float r=length(p)/BR;float z=sqrt(max(1.-r*r,0.));',
    ' vec3 nn=normalize(vec3(p/BR*.9,z+.25));float dif=.55+.55*max(dot(nn,normalize(vec3(-.45,-.55,.75))),0.);',
    ' float fib=vn(vec2(p.x*14.,p.y*160.))*.6+vn(vec2(p.x*40.,p.y*420.))*.4;',
    ' vec3 c=mix(vec3(.17,.11,.06),vec3(.36,.25,.13),fib);',
    ' c*=.82+.25*vn(p*vec2(30.,6.));',
    ' c*=dif*(1.-.35*smoothstep(.78,1.,r));',
    // handvat: gedraaid koord over het midden, met schaduw
    ' float bw=.034,hx=BR*.80;',
    ' float sh=smoothstep(bw*1.6,bw*.6,abs(p.y-.018))*smoothstep(hx+.02,hx-.04,abs(p.x+.01));c*=1.-.45*sh;',
    ' float bd=abs(p.y)/bw;float band=smoothstep(1.,.85,bd)*smoothstep(hx,hx-.03,abs(p.x));',
    ' if(band>0.){float tw=.5+.5*sin((p.x*1.+p.y*1.7)*150.);',
    '  vec3 hc=mix(vec3(.30,.20,.10),vec3(.62,.46,.26),tw*.7+.3*vn(p*vec2(60.,10.)));',
    '  hc*=.55+.6*sqrt(max(1.-bd*bd,0.))*(1.-.4*max(p.y/bw,0.));',
    '  c=mix(c,hc,band);}',
    ' float kn=length((p-vec2(sign(p.x)*hx,0.))/vec2(.034,.046));',
    ' c=mix(c,vec3(.42,.30,.16)*(1.15-.5*kn),smoothstep(1.,.75,kn));',
    ' return c;}',
    // het opgewreven deel van het vel (= wat de baren al heeft bestreken)
    'float rubbed(vec2 l){',
    ' if(uBar.w<.5)return 0.;float md=9.;vec2 P0=vec2(BX,-BY);',
    ' for(int j=1;j<=4;j++){float fj=float(j);if(fj>uBar.w+.5||fj-1.>uBar.z-.0001)break;',
    '  vec2 P1=vec2(mod(fj,2.)>.5?-BX:BX,mix(-BY,BY,fj/uBar.w));',
    '  vec2 E1=fj<=uBar.z+.0001?P1:uBar.xy;',
    '  vec2 pa=l-P0,ba=E1-P0;float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.);md=min(md,length(pa-ba*h));P0=P1;}',
    ' float n=(vn(l*vec2(7.,30.)+3.)-.5)*.07+(vn(l*vec2(40.,9.))-.5)*.03;',
    ' return smoothstep(BR+.03,BR-.05,md+n);}',
    'void main(){',
    ' vec2 s=vec2(gl_FragCoord.x/uRes.x,1.-gl_FragCoord.y/uRes.y);',
    ' float A=uRes.x/uRes.y;',
    ' vec2 q=uCam.xy+(s-.5)*vec2(uCam.z*A,uCam.z);',
    ' float px=uCam.z/uRes.y;',
    ' vec3 col;',
    ' if(uFull>.5){',     // camera ligt helemaal binnen de bovenste prent: alleen die tekenen
    '  col=paint(vec2(q.x/PA+.5,q.y+.5));col*=1.-.05*vn(q*vec2(520.,120.))*(1.-smoothstep(.0015,.004,px));',
    ' } else {',
    ' col=tableCol(q,px);',
    // kleurblokken (boven het sleutelblok), daarna het sleutelblok + schaduw
    ' {',
    '  for(int i=0;i<2;i++){float fi=float(i);vec2 bc=fi<.5?vec2(1.52,-1.11):vec2(2.19,-1.09);float ro=fi<.5?.05:-.04;',
    '   vec2 bb=rot2(-ro)*(q-bc)/.50;',
    '   float ssd=boxSD(bb-vec2(.05,.07),vec2(PA*.5+.10,.60));col*=1.-.5*(1.-smoothstep(-.06,.08,ssd));',
    '   float sd=boxSD(bb,vec2(PA*.5+.10,.60));if(sd<px*2.){col=mix(col,colBlockCol(bb,fi),1.-smoothstep(-px*1.6,px*1.6,sd));}}',
    ' }',
    ' vec2 b=q-vec2(SX,0.);',
    ' {float ssd=boxSD(b-vec2(.035,.05),vec2(PA*.5+.10,.60));col*=1.-.55*(1.-smoothstep(-.05,.06,ssd));',
    '  float sd=boxSD(b,vec2(PA*.5+.10,.60));',
    '  if(sd<px){col=mix(col,blockCol(b,px),1.-smoothstep(-px,px,sd));}}',
    // tafel vol afdrukken (rooster, vallen één voor één neer)
    ' if(uGrid>0.){',
    '  vec2 cs=vec2(SX,1.3);vec2 id=floor((q+cs*.5)/cs);',
    '  if(id.x!=0.||id.y!=0.){',
    '   float tc=5.15+.26*length(id*vec2(1.,1.25))+.16*h21(id+.5);',
    '   vec2 c=id*cs+vec2(h21(id+1.7)-.5,h21(id+3.1)-.5)*.08;float ro=(h21(id+5.3)-.5)*.10;float big=1.;',
    '   if(id.x==1.&&id.y==0.){tc=5.52;c=id*cs;ro=.012;big=1.13;}',     // deze valt precies op het blok
    '   if(id.x==1.&&id.y==-1.){c=vec2(1.85,-1.12);ro=-.01;big=1.06;}',   // en deze op de kleurblokken
    '   float f=clamp((uT-tc)/.30,0.,1.);',
    '   if(f>0.){',
    '    float hg=(1.-f)*(1.-f);float sc=big*(1.+.12*hg);float al=1.;',
    '    vec2 so=vec2(.025,.035)+vec2(.08,.11)*hg;',
    '    vec2 sq=rot2(-ro)*(q-c-so)/sc;float ssd=boxSD(sq,vec2(PA*.5+MG,.5+MG));',
    '    col*=1.-.45*al*(1.-smoothstep(-.03-.07*hg,.03+.07*hg,ssd));',
    '    vec2 lq=rot2(-ro)*(q-c)/sc;float sd=boxSD(lq,vec2(PA*.5+MG,.5+MG));',
    '    float cov=(1.-smoothstep(-px,px,sd))*al;',
    '    if(cov>0.){col=mix(col,printTex(vec2(lq.x/PA+.5,lq.y+.5),lq,px),cov);}',
    '   }',
    '  }',
    ' }',
    // de stapel (bovenste afdruk leeft)
    ' for(int i=0;i<4;i++){vec4 P=uPile[i];if(P.w<=0.)continue;',
    '  vec2 c=P.xy;float ro=P.z;',
    '  vec2 sq=rot2(-ro)*(q-c-vec2(.014,.020));float ssd=boxSD(sq,vec2(PA*.5+MG,.5+MG));',
    '  col*=1.-.40*(1.-smoothstep(-.025,.03,ssd));',
    '  vec2 lq=rot2(-ro)*(q-c);float sd=boxSD(lq,vec2(PA*.5+MG,.5+MG));',
    '  float cov=1.-smoothstep(-px,px,sd);',
    '  if(cov>0.){vec2 uv=vec2(lq.x/PA+.5,lq.y+.5);vec3 pc;',
    '   if(float(i)==uTop&&uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){pc=paint(uv);',
    '    float inn=smoothstep(-px*1.5,px*1.5,min(min(uv.x,1.-uv.x)*PA,min(uv.y,1.-uv.y)));pc=mix(PAPER,pc,inn);',
    '    pc*=1.-.05*vn(lq*vec2(520.,120.))*(1.-smoothstep(.0015,.004,px));}',
    '   else pc=printTex(uv,lq,px);',
    '   col=mix(col,pc,cov);}',
    ' }',
    // het vel dat valt en omklapt (echte perspectief-projectie, scharnier links van het blok)
    ' if(uSh.z>0.){',
    '  float th=uSh.x;vec3 n=vec3(-sin(th),0.,cos(th));mat2 RR=rot2(-uShO.z);',
    '  vec3 H=vec3(XH+uShO.x,uShO.y,uSh.y);',
    '  vec3 Ls=normalize(vec3(-.35,-.45,1.));vec3 Q=vec3(q,0.);',
    '  float dl=dot(n,Ls);',
    '  if(abs(dl)>1e-4){float s2=dot(n,H-Q)/dl;if(s2>0.){vec3 P=Q+s2*Ls-H;',
    '   float a=P.x*cos(th)+P.z*sin(th);vec2 lc=RR*vec2(a-(GG+PA*.5),P.y);float ssd=boxSD(lc,vec2(PA*.5+MG,.5+MG));',
    '   float bl=.010+.10*s2;col*=1.-mix(.50,.30,clamp(s2,0.,1.))*(1.-smoothstep(-bl,bl,ssd));}}',
    '  vec3 E=vec3(uCam.xy,uCam.w);vec3 D=vec3(q-uCam.xy,-uCam.w);',
    '  float den=dot(n,D);',
    '  if(abs(den)>1e-5){float s1=dot(n,H-E)/den;if(s1>0.){vec3 P=E+s1*D;if(P.z>-.002){',
    '   vec3 rl=P-H;float a=rl.x*cos(th)+rl.z*sin(th);vec2 lc=RR*vec2(a-(GG+PA*.5),rl.y);',
    '   float sd=boxSD(lc,vec2(PA*.5+MG,.5+MG));float pxs=px*max(s1,.15);',
    '   float cov=1.-smoothstep(-pxs,pxs,sd);',
    '   if(cov>0.){',
    '    bool bk=dot(n,E-H)>0.;',
    '    vec2 uv=vec2(.5-lc.x/PA,lc.y+.5);',
    '    float inI=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);',
    '    vec3 pc;',
    '    if(bk){pc=PAPER*(1.-.05*vn(lc*vec2(520.,120.)));',
    '     float ink=rubbed(lc)*inkAt(clamp(uv,0.,1.))*inI;',
    '     pc=mix(pc,pc*vec3(.40,.48,.70),ink*.78);}',
    '    else pc=printTex(uv,lc,pxs);',
    '    vec3 fn=bk?n:-n;float dif=.62+.40*max(dot(fn,normalize(vec3(-.35,-.45,1.))),0.);',
    '    pc*=dif*(.95+.05*cos(a*2.2));',
    '    col=mix(col,pc,cov);}',
    '  }}}',
    ' }',
    // de baren (met schaduw), in perspectief op hoogte uBarH.x
    ' if(uBarH.y>0.){',
    '  vec2 bc=vec2(SX,0.)+uBar.xy;float ez=uCam.w;float hb=uBarH.x;',
    '  vec2 so=bc+vec2(.030,.042)+vec2(.35,.45)*hb;float sdd=length(q-so)-BR;',
    '  col*=1.-uBarH.y*mix(.55,.25,clamp(hb*1.5,0.,1.))*(1.-smoothstep(-.035-.12*hb,.040+.14*hb,sdd));',
    '  vec2 qb=rot2(-uBarH.z)*(uCam.xy+(q-uCam.xy)*(ez-hb)/ez-bc);',
    '  float pxb=px*(ez-hb)/ez;float cov=(1.-smoothstep(BR-pxb,BR+pxb,length(qb)))*uBarH.y;',
    '  if(cov>0.)col=mix(col,barenCol(qb),cov);',
    ' }',
    ' }',
    ' float vg=length((s-.5)*vec2(1.,.9));col*=1.-.22*smoothstep(.42,.85,vg);',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');

  /* ---------- maskers (prent-coordinaten): r = kam met klauwen, g = grote golf, b = lucht, a = Fuji ---------- */
  var CREST = [[.17, .23], [.24, .155], [.31, .105], [.40, .088], [.48, .115], [.555, .175], [.60, .25], [.635, .33], [.62, .43], [.565, .46], [.50, .445], [.455, .40], [.43, .34], [.40, .30], [.33, .29], [.26, .30], [.19, .31]];
  var BODY = [[0, .33], [.08, .27], [.16, .22], [.25, .15], [.32, .10], [.40, .09], [.48, .12], [.55, .18], [.61, .27], [.63, .35], [.60, .43], [.50, .45], [.44, .42], [.41, .50], [.42, .60], [.46, .68], [.40, .72], [.30, .68], [.20, .72], [0, .72]];
  var SKY = [[0, 0], [1, 0], [1, .39], [.93, .44], [.89, .50], [.84, .555], [.78, .60], [.72, .64], [.70, .69], [.55, .70], [.50, .68], [.46, .64], [.44, .56], [.44, .46], [.50, .46], [.58, .44], [.63, .36], [.61, .26], [.555, .17], [.48, .11], [.40, .085], [.31, .095], [.24, .14], [.15, .205], [.07, .25], [0, .30]];
  var CART = [[.005, .05], [.10, .05], [.10, .31], [.005, .31]];
  var FUJI = [[.562, .708], [.60, .672], [.623, .648], [.632, .641], [.643, .648], [.668, .673], [.708, .728], [.562, .728]];

  function buildMasks() {
    var MW = 512, MH = Math.round(512 / PA);
    var cv = document.createElement('canvas'); cv.width = MW; cv.height = MH;
    var cx = cv.getContext('2d', { willReadFrequently: true });
    function poly(p) { cx.beginPath(); p.forEach(function (q, i) { cx[i ? 'lineTo' : 'moveTo'](q[0] * MW, q[1] * MH); }); cx.closePath(); cx.fill(); }
    function shape(polys, cut) {
      cx.fillStyle = '#000'; cx.fillRect(0, 0, MW, MH);
      cx.fillStyle = '#fff'; polys.forEach(poly);
      if (cut) { cx.fillStyle = '#000'; cut.forEach(poly); }
      var d = cx.getImageData(0, 0, MW, MH).data, o = new Float32Array(MW * MH);
      for (var i = 0; i < o.length; i++) o[i] = d[i * 4] / 255;
      return o;
    }
    function blur(a, r, passes) {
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
    var cr = blur(shape([CREST]), 9, 2), bo = blur(shape([BODY]), 10, 2), sk = blur(shape([SKY], [CART]), 6, 2), fu = blur(shape([FUJI]), 2, 2);
    var A = new Uint8Array(MW * MH * 4);
    for (var i = 0; i < MW * MH; i++) { A[i * 4] = cr[i] * 255; A[i * 4 + 1] = bo[i] * 255; A[i * 4 + 2] = sk[i] * 255; A[i * 4 + 3] = fu[i] * 255; }
    return { w: MW, h: MH, a: A };
  }

  /* noodgeval zonder (werkende) WebGL: de stilstaande prent, passend gevuld */
  function still(box, cv, hadPos, img) {
    var g2 = cv.getContext('2d'), W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    return {
      render: function () {
        if (!g2) return;
        if (box.clientWidth !== W || box.clientHeight !== H) {
          W = Math.max(1, box.clientWidth); H = Math.max(1, box.clientHeight);
          cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        }
        var s = Math.max(cv.width / img.width, cv.height / img.height);
        g2.drawImage(img, (cv.width - img.width * s) / 2, (cv.height - img.height * s) / 2, img.width * s, img.height * s);
      },
      destroy: function () { cv.remove(); box.style.position = hadPos; }
    };
  }

  (window.ANIMATIES = window.ANIMATIES || {})['052'] = window.TL_ANIM = {
    duur: 13000,
    ondertitels: [
      { van: 150, tot: 2900, c: 'Geen schilderij, maar een houtsnede', zin: 0 },
      { van: 2900, tot: 6300, c: 'Copy-paste, maar dan in 1831' },
      { van: 6450, tot: 10400, c: 'Zie je Fuji? Daar, piepklein!', zin: 1 },
      { van: 10400, tot: 12950, c: 'Die golf lijkt groter dan Fuji' }
    ],
    maak: function (box, img) {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var cv = document.createElement('canvas');
      var hadPos = box.style.position;
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      box.appendChild(cv);
      var W = 0, H = 0;
      function sizeCanvas() {
        W = Math.max(1, box.clientWidth); H = Math.max(1, box.clientHeight);
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        cv.style.cssText = 'position:absolute;left:0;top:0;width:' + W + 'px;height:' + H + 'px;display:block';
      }
      sizeCanvas();
      var gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false }) ||
               cv.getContext('experimental-webgl', { preserveDrawingBuffer: false });
      if (!gl) return still(box, cv, hadPos, img);
      var vs, fs, pr;
      try {
        var sh = function (type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
        vs = sh(gl.VERTEX_SHADER, VS); fs = sh(gl.FRAGMENT_SHADER, FS); pr = gl.createProgram();
        gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
        if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      } catch (err) {     // shader weigert: terug naar de stilstaande prent op een vers 2D-canvas
        var ext0 = gl.getExtension('WEBGL_lose_context'); if (ext0) ext0.loseContext();
        cv.remove(); cv = document.createElement('canvas'); box.appendChild(cv); sizeCanvas();
        return still(box, cv, hadPos, img);
      }
      gl.useProgram(pr);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(pr, 'p');
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      var tc = document.createElement('canvas'); tc.width = 1024; tc.height = 1024;
      tc.getContext('2d').drawImage(img, 0, 0, 1024, 1024);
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
      var M = buildMasks();
      var t0 = tex(0, tc, 0, 0, true), t1 = tex(1, M.a, M.w, M.h, false);
      tc.width = tc.height = 1;
      var U = {};
      ['uTex', 'uM', 'uRes', 'uCam', 'uT', 'uLive', 'uFuji', 'uRing', 'uRingA', 'uGlint', 'uGrid', 'uTop', 'uSharp', 'uCurl', 'uSurge', 'uFull',
       'uSh', 'uShO', 'uBar', 'uBarH', 'uPile', 'uPt'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uM, 1);
      var pile = new Float32Array(16), pts = new Float32Array(NP * 4);

      function render(tMs) {
        if (box.clientWidth !== W || box.clientHeight !== H) sizeCanvas();
        var t = Math.max(0, +tMs || 0), T = t / 1000;
        var c = camAt(t), vh = c[2], A = cv.width / cv.height;
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform2f(U.uRes, cv.width, cv.height);
        gl.uniform4f(U.uCam, c[0], c[1], vh, vh * 1.35);
        gl.uniform1f(U.uT, T);
        var live = liveAt(t);
        gl.uniform1f(U.uLive, live);
        // klauwen: vingers grijpen en laten weer los; de kam golft iets mee naar voren
        var g = .5 + .5 * Math.sin(T * 1.55 - 1.1);
        gl.uniform1f(U.uCurl, live * (.018 + .060 * g * g));
        gl.uniform1f(U.uSurge, live * (g - .35));
        gl.uniform1f(U.uFuji, sm(lin(t, 7500, 8300)) * (1 - sm(lin(t, 11000, 12300))));
        gl.uniform1f(U.uRing, sm(lin(t, 8150, 9000)));
        gl.uniform1f(U.uRingA, 1 - sm(lin(t, 11300, 11950)));
        gl.uniform1f(U.uGlint, lerp(-1.4, 1.7, lin(t, 1800, 2900)));
        gl.uniform1f(U.uGrid, t > 5100 ? 1 : 0);
        gl.uniform1f(U.uSharp, cl((1.25 - vh) / .6, 0, 1));
        // stapel
        var top = 0;
        for (var i = 0; i < 4; i++) {
          var landed = i === 0 ? 0 : CYC[i - 1][3];
          var vis = t >= landed ? 1 : 0, k = sm(lin(t, landed, landed + 260));
          if (vis) top = i;
          pile[i * 4] = PILE[i][0] * k; pile[i * 4 + 1] = PILE[i][1] * k; pile[i * 4 + 2] = PILE[i][2] * k; pile[i * 4 + 3] = vis;
        }
        gl.uniform4fv(U.uPile, pile);
        gl.uniform1f(U.uTop, top);
        var s = sheetAt(t);
        if (s) {
          gl.uniform4f(U.uSh, s.th, s.h, 1, 0); gl.uniform3f(U.uShO, s.ox, s.oy, s.rho);
          gl.uniform4f(U.uBar, s.bar[0], s.bar[1], s.bar[2], s.bar[3]); gl.uniform3f(U.uBarH, s.bh[0], s.bh[1], s.bh[2]);
        } else {
          gl.uniform4f(U.uSh, 0, 0, 0, 0); gl.uniform3f(U.uShO, 0, 0, 0);
          gl.uniform4f(U.uBar, 0, 0, 0, 0); gl.uniform3f(U.uBarH, 0, 0, 0);
        }
        // ligt het hele beeld binnen de bovenste (levende) prent?  Dan tafel, blokken en rooster overslaan.
        var full = !s && Math.abs(c[0]) + vh * A / 2 < PA / 2 - .002 && Math.abs(c[1]) + vh / 2 < .498 &&
                   PILE[top][0] === 0 && PILE[top][1] === 0 && PILE[top][2] === 0;
        gl.uniform1f(U.uFull, full ? 1 : 0);
        // schuimvlokken en sneeuwvlokjes:  z = hoek-index (geheel deel) + grootte*40 (fractie)
        for (i = 0; i < NP; i++) {
          var P = PART[i], ph = (T / P.per + P.ph) % 1, age = ph * P.per, o = i * 4, ang, sz;
          if (P.s) {
            var gy = .16;
            pts[o] = P.x + P.vx * age; pts[o + 1] = P.y + P.vy * age + .5 * gy * age * age;
            ang = Math.atan2(P.vy + gy * age, P.vx);
            sz = P.sz * (1 - .35 * ph);
            pts[o + 3] = live * sm(cl(ph * 5, 0, 1)) * (1 - sm(cl((ph - .55) / .45, 0, 1)));
          } else {
            pts[o] = P.x + .012 * Math.sin(T * 1.3 + P.w) + .01 * ph; pts[o + 1] = P.y + .06 * ph;
            ang = Math.PI / 2 + .3 * Math.cos(T * 1.3 + P.w);
            sz = P.sz;
            pts[o + 3] = live * .85 * Math.sin(Math.PI * ph);
          }
          var ai = Math.round(((ang % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / (2 * Math.PI) * 64) % 64;
          pts[o + 2] = ai + Math.min(sz * 40, .95);
        }
        gl.uniform4fv(U.uPt, pts);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      return {
        render: render,
        destroy: function () {
          gl.deleteTexture(t0); gl.deleteTexture(t1);
          gl.deleteBuffer(buf); gl.deleteProgram(pr); gl.deleteShader(vs); gl.deleteShader(fs);
          var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
          cv.remove(); box.style.position = hadPos;
        }
      };
    }
  };
})();
