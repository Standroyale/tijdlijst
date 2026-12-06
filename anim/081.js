/* Tijdlijst - animatie 081 "De schreeuw" (Edvard Munch, 1893)
   Beat 1: de zon gaat onder; uit de rode lucht rollen geschilderde golven van geluid omlaag door fjord en
   land. Elke golf raakt het hoofd (warme rand), de handen knijpen het hoofd smaller, de mond gaat verder
   open. Pas aan het eind duwt de camera in op het gezicht.
   Beat 2: de camera trekt in één beweging terug: het schilderij hangt aan een museummuur naast drie andere
   versies (1893, 1893, 1895, 1910). Een haak aan een touw zakt omlaag en rukt twee doeken uit hun lijst
   (1893 en 1910); het zwaailicht gaat, lege lijsten blijven achter. Daarna zakken beide doeken terug en
   gaat de spot op dit doek, waar de lucht nog zacht na-golft.
   Alles in één WebGL-pass; render(t) is een pure functie van t. */
(function () {
  'use strict';
  var PA = 661 / 820;            // beeldverhouding schilderij (b/h)
  var SY = 1.4;                  // golven zijn liggende ovalen, zoals Munchs luchtbanden

  /* ---------- tijdlijn-helpers ---------- */
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lin(t, a, b) { return cl((t - a) / (b - a), 0, 1); }
  function sm(x) { return x * x * (3 - 2 * x); }
  function s5(x) { return x * x * x * (x * (x * 6 - 15) + 10); }
  function ein(x) { return x * x * x; }
  function eout(x) { var o = 1 - x; return 1 - o * o * o; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- de schreeuw: golven uit de lucht ---------- */
  var ORG = [.52, .18];                         // bron van de golven (schilderij-uv), midden in de rode lucht
  var HEAD = [.495, .585], MOUTH = [.494, .607], HITP = [.495, .55];
  var EMIT = [200, 950, 1700, 2450, 3150, 11150, 12150];   // ms waarop een golf vertrekt (laatste twee: zacht na-golven)
  var NR = EMIT.length, NB = 5;                 // NB = golven van beat 1
  var RSPD = .00056;                            // straal per ms
  var HDIST = Math.sqrt(Math.pow((HITP[0] - ORG[0]) * PA, 2) + Math.pow((HITP[1] - ORG[1]) * SY, 2));
  var HIT = EMIT.map(function (e) { return e + HDIST / RSPD; });
  function ringR(i, t) { return (t - EMIT[i]) * RSPD; }
  function ringA(i, t) {
    var r = ringR(i, t); if (r <= 0) return 0;
    var a = i < NB ? (.040 + .005 * i) : .024;
    return a * sm(cl(r / .05, 0, 1)) * (1 - sm(lin(r, .85, 1.35)));
  }
  function pulse(t, h, tau) { if (t < h) return 0; var d = t - h; return (1 - Math.exp(-d / 45)) * Math.exp(-d / tau); }
  function squeeze(t) {
    var s = .027 * sm(lin(t, 700, 1400));
    for (var i = 0; i < NB; i++) s += (.045 + .006 * i) * pulse(t, HIT[i], 430);
    s *= 1 - sm(lin(t, 4700, 6500));
    for (var j = NB; j < NR; j++) s += .022 * pulse(t, HIT[j], 520);
    return s;
  }
  function mouth(t) {
    var s = .20 * sm(lin(t, 1100, 3900));
    for (var i = 0; i < NB; i++) s += .10 * pulse(t, HIT[i], 520);
    return s * (1 - sm(lin(t, 4900, 6700)));
  }
  function hitRim(t) { var s = 0; for (var i = 0; i < NR; i++) { if (t < HIT[i] - 60) continue; var d = t - HIT[i]; s += (i < NB ? 1 : .35) * sm(lin(d, -60, 20)) * Math.exp(-Math.max(d, 0) / 150); } return Math.min(s, 1); }
  function heat(t) { return .55 * sm(lin(t, 150, 3300)) * (1 - sm(lin(t, 4800, 7200))) + .12 * sm(lin(t, 10800, 12000)); }
  function vibAmt(t) { return 1 - .7 * sm(lin(t, 5000, 6800)); }

  /* ---------- museummuur: vier versies (hoogtes ~ echte maten) ---------- */
  var VH = [1, .82, .87, .92], GAP = .20, YEARS = ['1893', '1893', '1895', '1910'];
  var RECT = (function () {
    var R = [], right = 0;
    for (var i = 0; i < 4; i++) {
      var hh = VH[i] / 2, hw = hh * PA, ft = .13 * hh;
      var x = i === 0 ? 0 : right + GAP + hw + ft;
      R.push([x, 0, hw, hh, ft]); right = x + hw + ft;
    }
    return R;
  })();
  var ROWL = RECT[0][0] - RECT[0][2] - RECT[0][4], ROWR = RECT[3][0] + RECT[3][2] + RECT[3][4], ROWC = (ROWL + ROWR) / 2;
  var PLQ_DY = .19, PLQ_H = .13;               // bordjes onder de lijsten

  /* ---------- diefstal: een haak aan een touw zakt omlaag, haakt het doek en rukt het weg ---------- */
  var TH0 = 7950, TH3 = 8650;                  // begin van elke diefstal (haak zakt)
  var DROP = 300, ANT = 150, YANK = 480;       // haak zakt, doek schokt (aanloop), ruk
  var BACK0 = [10450, 11050], BACK3 = [10700, 11300];
  function theft(t, T0, back) {   // -> [dx, dy, rot, blur, lift, ropeAlpha, slack]
    var a = T0 + DROP, b = a + ANT, c = b + YANK;
    if (t < T0) return [0, 0, 0, 0, 3, 0, 1];
    if (t < a) { var k = lin(t, T0, a), e = eout(k), sw = Math.sin(k * 9) * (1 - k) * .03; return [0, 0, 0, 0, 2.4 * (1 - e), 1, 1 - .6 * k + sw]; }
    if (t < b) { var k1 = lin(t, a, b); return [0, -.028 * sm(k1) - .010 * Math.sin(k1 * Math.PI * 3), .016 * Math.sin(k1 * Math.PI * 4), 0, 0, 1, 0]; }
    if (t < c) { var k2 = lin(t, b, c), e2 = ein(k2), sp = 3 * k2 * k2; return [.10 * e2, -.028 - 2.6 * e2, -.20 * e2, cl(sp * 2.0, 0, 4), 0, 1, 0]; }
    if (t < back[0]) return [0, -9, 0, 0, 0, 0, 0];
    var k3 = lin(t, back[0], back[1]), o = 1 - k3, e3 = o * o * o;
    var bounce = Math.sin(k3 * Math.PI * 2.2) * Math.exp(-k3 * 5) * .03 * (k3 > .5 ? 1 : 0);
    return [0, -2.6 * e3 + bounce, .10 * e3, 0, 0, 0, 0];
  }
  function alarm(t) { return sm(lin(t, TH0 + DROP + ANT, TH0 + DROP + ANT + 160)) * (1 - sm(lin(t, 10000, 10500))); }
  function room(t) { return sm(lin(t, 5450, 6600)); }
  function focus(t) { return sm(lin(t, 10700, 12100)); }

  /* ---------- camera ---------- */
  function hermite(keys, t) {          // keys: [t, x, y, logV]; tangenten uit de buren, uiteinden stil
    var n = keys.length;
    if (t <= keys[0][0]) return keys[0].slice(1);
    if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
    for (var i = 0; i < n - 1; i++) {
      var a = keys[i], b = keys[i + 1];
      if (t <= b[0]) {
        var dt = b[0] - a[0], k = (t - a[0]) / dt, k2 = k * k, k3 = k2 * k;
        var h00 = 2 * k3 - 3 * k2 + 1, h10 = k3 - 2 * k2 + k, h01 = -2 * k3 + 3 * k2, h11 = k3 - k2, out = [];
        for (var j = 1; j < 4; j++) {
          var ta = (i === 0) ? 0 : (b[j] - keys[i - 1][j]) / (b[0] - keys[i - 1][0]);
          var tb = (i + 2 >= n) ? 0 : (keys[i + 2][j] - a[j]) / (keys[i + 2][0] - a[0]);
          out.push(h00 * a[j] + h10 * dt * ta + h01 * b[j] + h11 * dt * tb);
        }
        return out;
      }
    }
  }
  function zoomSeg(a, b, e) {          // zoom rond een vast punt: midden beweegt mee met de beeldgrootte
    var V = Math.exp(lerp(Math.log(a[2]), Math.log(b[2]), e));
    var f = Math.abs(b[2] - a[2]) > 1e-4 ? (V - a[2]) / (b[2] - a[2]) : e;
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), V];
  }
  var KEND = 5400;
  function camAt(t, A) {
    var V0 = Math.min(1, PA / A);
    function P(u, v, z) { return [(u - .5) * PA, v - .5, V0 / z]; }
    // lucht en man samen in beeld tot ~3300 ms; daarna pas inzoomen op het gezicht
    var K = [[0, .5, .385, 1.04], [1500, .5, .415, 1.07], [3300, .5, .445, 1.10], [4150, .498, .49, 1.24], [KEND, .497, .56, 1.6]];
    var KH = K.map(function (k) { var p = P(k[1], k[2], k[3]); return [k[0], p[0], p[1], Math.log(p[2])]; });
    var rowW = ROWR - ROWL, Vr = Math.max(rowW * 1.04 / A, 2.0);
    var rowMid = (-RECT[0][3] - RECT[0][4] + RECT[0][3] + RECT[0][4] + PLQ_DY + PLQ_H) / 2;
    var RV = [ROWC, rowMid + .05 * Vr, Vr], RV2 = [RV[0] + .04, RV[1] - .015, Vr * .965];
    var Ve = Math.max(1.42, (PA + 2 * RECT[0][4]) * 1.25 / A), EV = [0, -RECT[0][3] - RECT[0][4] + .44 * Ve, Ve];
    var c;
    if (t <= KEND) { var h = hermite(KH, t); c = [h[0], h[1], Math.exp(h[2])]; }
    else if (t <= 7500) { var b3 = KH[KH.length - 1]; c = zoomSeg([b3[1], b3[2], Math.exp(b3[3])], RV, sm(Math.pow(lin(t, KEND, 7500), .8))); }
    else if (t <= 10250) { var k = sm(lin(t, 7500, 10250)); c = [lerp(RV[0], RV2[0], k), lerp(RV[1], RV2[1], k), lerp(RV[2], RV2[2], k)]; }
    else if (t <= 11950) c = zoomSeg(RV2, EV, s5(lin(t, 10250, 11950)));
    else { var e = (t - 11950) / 1000; c = [EV[0], EV[1], EV[2] * (1 - .014 * Math.sin(e * 1.1))]; }
    // schok bij elke klap op het hoofd
    var sx = 0, sy = 0;
    for (var i = 0; i < NB; i++) if (t > HIT[i]) { var d = t - HIT[i], g = Math.exp(-d / 170); sx += g * Math.sin(d * .10); sy += g * Math.cos(d * .127); }
    c[0] += sx * .007 * c[2]; c[1] += sy * .005 * c[2];
    c.push(RV[1] - RV[2] * .40);    // hoogte van het zwaailicht (boven de rij)
    return c;
  }

  /* ---------- shaders ---------- */
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  function v2(a) { return 'vec2(' + a[0].toFixed(4) + ',' + a[1].toFixed(4) + ')'; }
  var FS = [
    'precision highp float;',
    'uniform sampler2D uTex,uMask,uWall,uPlq;',
    'uniform vec2 uRes;uniform vec4 uCam;uniform float uT;',
    'uniform vec4 uRect[4];uniform vec4 uFt;uniform vec4 uOff[4];uniform vec2 uRing[' + NR + '];',
    'uniform vec4 uFx;uniform vec4 uRoom;uniform vec4 uEnd;uniform vec4 uRope;uniform vec4 uSlk;',
    'const float PA=' + PA.toFixed(5) + ';const float SY=' + SY.toFixed(3) + ';',
    'const vec2 ORG=' + v2(ORG) + ';const vec2 HEAD=' + v2(HEAD) + ';const vec2 MOUTH=' + v2(MOUTH) + ';',
    'float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
    'float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}',
    'float sdBox(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}',
    // ---- het schilderij zelf (uv 0..1), ver = versie, fx = schreeuw-effecten aan, bb = mip-bias (bewegingsonscherpte)
    'vec3 paint(vec2 uv,float ver,float fx,float bb){',
    ' float T=uT;',
    ' vec4 mk=texture2D(uMask,uv);',
    ' float fig=mk.g,brg=mk.r;',
    ' float figH=smoothstep(0.,.30,fig),brgH=smoothstep(0.,.30,brg);',
    ' float sky=1.-smoothstep(.21,.29,uv.y);',
    ' float edge=smoothstep(.935,.955,uv.x);',
    ' float flowAmt=(1.-figH)*(1.-brgH)*(1.-edge);',
    ' vec2 su=uv;vec2 disp=vec2(0.);float ring=0.,trem=0.,tint=0.;',
    ' if(fx>.5){',
    '  vec2 d=(uv-ORG)*vec2(PA,SY);float L=length(d);',
    '  float r=L+(vn(uv*vec2(9.,6.))-.5)*.035+.020*sin(uv.x*11.+uv.y*4.)*smoothstep(.04,.25,L);',
    '  vec2 dir=d/max(L,1e-4);float keep=1.-.75*brg;',
    '  for(int i=0;i<' + NR + ';i++){vec2 R=uRing[i];if(R.y<=0.)continue;',
    '   float x=r-R.x;float e=exp(-x*x/.0016);',
    '   disp+=dir*R.y*x*e*16.*keep;',
    '   float bk=smoothstep(.004,-.012,x);float rip=sin(x*105.)*exp(x/.065)*bk;',
    '   disp+=dir*R.y*rip*.20*keep;',
    '   ring+=R.y*(exp(-x*x/.00018)+.40*max(rip,0.)*bk);',
    '   trem+=R.y*smoothstep(0.,-.04,x)*exp(x/.32);tint+=R.y*smoothstep(.02,-.07,x)*exp(x/.20);}',
    '  disp/=vec2(PA,SY);',
    '  float vb=min(trem*uFx.z*22.,.6);',
    '  disp+=vec2(0.,vb*.0060*sin(uv.x*31.-T*24.+uv.y*55.))*sky*(1.-figH);',
    '  disp+=vec2(vb*.0030*sin(uv.y*43.-T*21.+uv.x*9.),vb*.0015*sin(uv.x*37.+T*17.))*(1.-sky)*(1.-figH*.8)*keep;',
    // handen knijpen het hoofd bij de wangen smaller, mond gaat verder open, hoofd trilt
    '  vec2 q=uv-HEAD;vec2 qc=q-vec2(0.,.022);float hm=exp(-(qc.x*qc.x/.0055+qc.y*qc.y/.0042));',
    '  su.x=HEAD.x+q.x*(1.+uFx.x*hm);',
    '  su.y=HEAD.y+q.y*(1.-uFx.x*.10*hm);',
    '  vec2 m=su-MOUTH;float mm=exp(-(m.x*m.x/.00055+m.y*m.y/.0011));',
    '  su=MOUTH+m*vec2(1.-uFx.y*.40*mm,1.-uFx.y*.65*mm);',
    '  su.x+=hm*.0025*vb*sin(T*41.);',
    ' }',
    // stroming: lucht schuift in banden, het water kolkt naar rechts en buigt omlaag
    ' vec2 vel=vec2(.050*(.65+.35*sin(uv.y*31.)),.010*sin(uv.x*8.+uv.y*14.))*sky;',
    ' float a=mix(0.,1.35,smoothstep(.50,.82,uv.x));',
    ' vel+=vec2(cos(a),sin(a))*.030*(1.-sky);',
    ' vel*=flowAmt;',
    ' vec2 base=su+disp;',
    ' vec3 mean=texture2D(uTex,base,3.5+bb).rgb;',
    ' float P=2.6;vec3 acc=vec3(0.);float w2=0.;',
    ' for(int i=0;i<3;i++){float f=fract(T/P+float(i)/3.);float w=sin(3.14159*f);w*=w;w*=w;',
    '  acc+=(texture2D(uTex,base-vel*(f-.5),bb).rgb-mean)*w;w2+=w*w;}',
    ' vec3 col=clamp(mean+acc/sqrt(w2)*1.06,0.,1.);',
    ' if(fx>.5){',
    '  col=mix(col,clamp(col*vec3(1.16,.82,.70)+vec3(.05,0.,0.),0.,1.),uFx.w*sky*(1.-fig));',
    '  float tn=clamp(tint*7.,0.,1.)*(1.-.6*fig)*(1.-.6*sky);',
    '  col=mix(col,clamp(vec3(lum(col)*1.55+.10,lum(col)*.62+.03,lum(col)*.35),0.,1.),tn*.34);',
    // de golfkam: een gebroken, geschilderde oranje streek (in het land roder en sterker)
    '  float st=.62+.75*vn(uv*vec2(14.,46.))*(.7+.3*vn(uv*vec2(40.,9.)));',
    '  float rr=clamp(ring*st*mix(6.,12.,1.-sky),0.,.92)*(1.-.55*figH);',
    '  vec3 rc=mix(vec3(1.,.66,.30),vec3(1.,.36,.10),1.-sky)*(.80+.40*lum(col));',
    '  col=mix(col,rc,rr*.80)+vec3(1.,.55,.25)*rr*.14;',
    // bij elke klap: een warme rand om het hoofd
    '  float fw=texture2D(uMask,su).g;vec2 qh=(uv-HEAD)*vec2(1.,.72);float rim=clamp(fw*(1.-fw)*4.2,0.,1.)*exp(-dot(qh,qh)/.0060);',
    '  col=mix(col,vec3(1.,.50,.16)*1.1,clamp(rim*uRoom.w*1.3,0.,.9));',
    ' }',
    // andere versies: krijt op karton, felle pastel, lichte tempera
    ' if(ver>.5&&ver<1.5){',
    '  vec3 paper=vec3(.82,.73,.56);float l=lum(col);',
    '  float h1=vn(vec2(uv.x*150.+uv.y*75.,uv.y*7.+uv.x*3.));float h2=vn(uv*vec2(9.,7.));',
    '  col=mix(paper,col*1.06,.58+.22*smoothstep(.35,.75,h1));',
    '  float ink=clamp(smoothstep(.50,.20,l)*.9+.55*fig*smoothstep(.55,.35,l),0.,1.);',
    '  col=mix(col,vec3(.14,.12,.15),ink*smoothstep(.42,.72,h1)*(.55+.35*h2));',
    ' }else if(ver>1.5&&ver<2.5){',
    '  float l=lum(col);col=clamp(mix(vec3(l),col,mix(1.25,1.9,sky))*1.10+.03,0.,1.);',
    '  col=mix(col,col*vec3(.85,1.08,1.05),(1.-sky)*.5);',
    ' }else if(ver>2.5){',
    '  col=pow(col,vec3(.78));col=mix(col,col*vec3(1.05,.98,.78)+vec3(.04,.03,0.),.6);',
    '  col=mix(col,vec3(.96,.66,.22)*lum(col)*1.5,sky*.35);',
    ' }',
    ' return col;}',
    // ---- lijst: afgeschuind profiel met verstek, per versie een andere houtsoort
    'vec3 frameC(vec2 p,vec2 inr,float ft,float ver){',
    ' vec2 q=abs(p)-inr;bool sx=q.x>q.y;',
    ' float t=clamp(max(q.x,q.y)/ft,0.,1.);',
    ' vec2 n=sx?vec2(sign(p.x),0.):vec2(0.,sign(p.y));',
    ' float al=sx?p.y:p.x;',
    ' float sl=t<.15?1.6:(t<.30?-1.1:cos((t-.30)/.70*3.14159)*1.3);',
    ' vec3 N=normalize(vec3(-n*sl*.9,1.));vec3 L=normalize(vec3(-.30,-.75,.6));',
    ' float dif=max(dot(N,L),0.);',
    ' vec3 b=ver<.5?vec3(.24,.16,.09):(ver<1.5?vec3(.50,.39,.24):(ver<2.5?vec3(.09,.08,.08):vec3(.60,.45,.20)));',
    ' float gr=vn(vec2(al*70.,t*5.+ver*3.))*.5+vn(vec2(al*14.,t*2.+ver))*.5;',
    ' b*=.78+.38*gr;',
    ' float lip=step(t,.15)*(ver>1.5&&ver<2.5?.5:1.);',
    ' b=mix(b,vec3(.80,.62,.28)*(.75+.3*gr),lip);',
    ' vec3 c=b*(.32+.95*dif)+vec3(1.,.9,.7)*pow(dif,14.)*.22;',
    ' c*=1.-.55*smoothstep(.0035,.0,abs(q.x-q.y));',
    ' c*=1.-.55*smoothstep(.92,1.,t);',
    ' return c;}',
    // ---- touw met haak; H = punt waar de haak het doek vastpakt
    'vec3 rope(vec3 col,vec2 w,vec2 H,float al,float slack,float px){',
    ' if(al<.001)return col;',
    ' float hr=.062,th=.013;vec2 C=H+vec2(0.,-hr*.35);',
    ' float yy=C.y-w.y;',
    ' float cx=C.x-hr+slack*.05*sin(yy*3.2+1.)*smoothstep(0.,.4,yy);',
    ' float dR=abs(w.x-cx)-th*1.15;',
    ' float cR=(1.-smoothstep(-px,px,dR))*step(0.,yy);',
    ' float dA=abs(length(w-C)-hr)-th;',
    ' float cA=(1.-smoothstep(-px,px,dA))*step(C.y,w.y);',
    ' vec2 tp=w-vec2(C.x+hr,C.y);float dT=abs(tp.x)-th*(1.-.6*clamp(-tp.y/(hr*.7),0.,1.));',
    ' float cT=(1.-smoothstep(-px,px,dT))*step(-hr*.7,tp.y)*step(tp.y,0.);',
    ' float hk=max(cA,cT);',
    ' vec3 rc=vec3(.66,.53,.34)*(.70+.30*step(.5,fract((w.y-w.x*.6)*38.)))*(.75+.4*smoothstep(th,-th,w.x-cx));',
    ' vec3 hc=vec3(.32,.33,.36)+vec3(.35)*smoothstep(.5,1.,sin((w.x-C.x)/hr*2.+1.));',
    ' col=mix(col,col*.55,al*.6*(1.-smoothstep(-px,px*4.,dR-.012))*step(0.,yy)*(1.-cR));',
    ' col=mix(col,rc,cR*al);col=mix(col,hc,hk*al);',
    ' return col;}',
    'void main(){',
    ' vec2 s=vec2(gl_FragCoord.x/uRes.x,1.-gl_FragCoord.y/uRes.y);',
    ' vec2 w=uCam.xy+(s-.5)*uCam.zw;',
    ' float px=uCam.w/uRes.y;',
    ' float rl=uRoom.x,al=uRoom.y,fo=uEnd.x;',
    // muur met spots boven elk schilderij; aan het eind blijft alleen de spot op dit doek aan
    ' vec3 wall=texture2D(uWall,w*.55).rgb;',
    ' float spot=0.;',
    ' for(int i=0;i<4;i++){vec4 R=uRect[i];vec2 d=(w-R.xy-vec2(0.,-.18*R.w))/vec2(R.z*2.3,R.w*2.7);spot+=exp(-dot(d,d))*(i==0?1.:1.-.85*fo);}',
    ' float light=.50-.22*fo+.62*spot;',
    ' vec3 col=wall*light*vec3(1.05,1.,.92);',
    ' col*=1.-.35*smoothstep(1.1,2.2,w.y);',
    // lijsten, schaduwen, lege binnenkant, bordjes
    
    ' for(int i=0;i<4;i++){vec4 R=uRect[i];float ft=i==0?uFt.x:(i==1?uFt.y:(i==2?uFt.z:uFt.w));',
    '  vec2 p=w-R.xy;vec2 ob=R.zw+ft;',
    '  float sd=sdBox(p-vec2(.025,.06),ob);col*=1.-.50*(1.-smoothstep(-.03,.10,sd));',
    '  float dO=sdBox(p,ob);',
    '  if(dO<0.){float dI=sdBox(p,R.zw);',
    '   if(dI>0.)col=frameC(p,R.zw,ft,float(i))*(.55+.55*spot)*(i==0?1.:1.-.70*fo);',
    '   else{vec3 inn=wall*light*1.12+vec3(.03,.03,.02);',
    '    inn*=1.-.30*smoothstep(-.06,0.,dI);',
    '    vec2 nl=p-vec2(0.,-R.w*.80);float nd=length(nl);',
    '    inn=mix(inn,vec3(.06),smoothstep(.016,.010,nd));inn+=vec3(.5)*smoothstep(.006,.0,length(nl-vec2(-.004,-.004)));',
    '    float wire=smoothstep(.0035,.0,abs(abs(p.x)*.22-(p.y+R.w*.80)))*step(-R.w*.80,p.y)*step(p.y,-R.w*.55);',
    '    inn=mix(inn,vec3(.12,.11,.10),wire*.8);',
    '    col=inn;}}',
    '  vec2 pc=p-vec2(0.,R.w+ft+' + PLQ_DY.toFixed(3) + ');vec2 ph=vec2(.27,' + PLQ_H.toFixed(3) + ');',
    '  float pa=uSlk.z*(1.-smoothstep(.69,.77,.5+(R.y+R.w+ft+' + PLQ_DY.toFixed(3) + '-uCam.y)/uCam.w));',
    '  float ps=sdBox(pc-vec2(.012,.018),ph);col*=1.-.4*pa*(1.-smoothstep(-.01,.04,ps));',
    '  if(abs(pc.x)<ph.x&&abs(pc.y)<ph.y){vec4 pl=texture2D(uPlq,vec2((float(i)+pc.x/(2.*ph.x)+.5)/4.,pc.y/(2.*ph.y)+.5));col=mix(col,pl.rgb*(.55+.5*spot),pl.a*pa);}',
    ' }',
    // doeken (een weggerukt doek ligt boven de lijsten) + bewegingsspoor
    ' float ver=-1.,bb=0.;vec2 uv=vec2(0.);float trl=0.;vec2 tuv=vec2(0.);',
    ' for(int i=0;i<4;i++){vec4 R=uRect[i];vec4 O=uOff[i];',
    '  vec2 p=w-R.xy-O.xy;float c=cos(O.z),sn=sin(O.z);p=vec2(c*p.x+sn*p.y,-sn*p.x+c*p.y);',
    '  if(abs(p.x)<R.z&&abs(p.y)<R.w){ver=float(i);uv=p/(2.*R.zw)+.5;bb=O.w;}',
    '  else if(O.w>.01&&abs(p.x)<R.z&&p.y>0.){float L=R.w*2.*O.w*.55;float k=(p.y-R.w)/L;',
    '   if(k<1.){float sr=.6+.4*vn(vec2(p.x*60.,0.));trl=max(trl,(1.-k)*(1.-k)*.75*sr*smoothstep(R.z,R.z*.75,abs(p.x)));tuv=vec2(p.x/(2.*R.z)+.5,.75+.2*k);}}',
    ' }',
    ' if(trl>0.)col=mix(col,texture2D(uTex,tuv,3.).rgb*(.8+.3*spot),trl);',
    ' if(ver>-.5){',
    '  vec3 pc=paint(uv,ver,ver<.5?1.:0.,min(bb*.3,.9));',
    '  float pl=.80+.30*spot;',
    '  pc*=mix(1.,pl*(1.-.10*smoothstep(.0,.6,abs(uv.y-.35))),rl);',
    '  pc*=ver>.5?1.-.80*fo:1.;',
    '  col=pc;',
    ' }',
    // touwen met haken
    ' for(int i=0;i<2;i++){vec4 R=i==0?uRect[0]:uRect[3];vec4 O=i==0?uOff[0]:uOff[3];',
    '  float lift=i==0?uRope.x:uRope.z,ra=i==0?uRope.y:uRope.w,slk=i==0?uSlk.x:uSlk.y;',
    '  vec2 H=R.xy+O.xy+vec2(sin(O.z)*R.w,-cos(O.z)*R.w)-vec2(0.,lift);',
    '  col=rope(col,w,H,ra,slk,px);}',
    // alarm: zwaailicht boven de rij; de bundel veegt over de muur
    ' if(rl>.01){',
    '  vec2 bq=(w-uEnd.yz)/uEnd.w;float ph=uRoom.z;',
    '  float plate=1.-smoothstep(-px,px,sdBox(w-uEnd.yz-vec2(0.,.30*uEnd.w),vec2(1.35,.30)*uEnd.w));',
    '  float dome=(1.-smoothstep(1.-px/uEnd.w,1.+px/uEnd.w,length(bq)))*step(bq.y,0.);',
    '  float fl=pow(max(-cos(ph),0.),6.);',
    '  vec3 glass=vec3(.30,.04,.03)+vec3(.9,.10,.06)*al*(.35+.65*fl);',
    '  glass+=vec3(1.,.8,.7)*smoothstep(.35,.0,length(bq-vec2(.55*sin(ph),-.45)))*(.25+.75*al);',
    '  col=mix(col,vec3(.16,.15,.14)*(.6+.6*smoothstep(.3,-.3,bq.y-.3)),plate*rl);',
    '  col=mix(col,glass,dome*rl);',
    '  if(al>.001){',
    '   vec2 bd=w-uEnd.yz;float ang=atan(bd.x,max(bd.y,.001));float psi=1.25*sin(ph);',
    '   float beam=exp(-pow((ang-psi)/.17,2.))*smoothstep(0.,.5,bd.y)/(1.+.25*length(bd));',
    '   col*=1.-.30*al;',
    '   col=mix(col,col*vec3(1.45,.55,.5)+vec3(.05,0.,0.),al*fl*.6);',
    '   col+=vec3(.85,.10,.06)*al*beam*.55*(1.-.4*fl);',
    '   col+=vec3(1.,.15,.08)*al*(.30+.70*fl)*exp(-dot(bq,bq)/7.)*.55;',
    '  }',
    ' }',
    ' float vg=length((s-.5)*vec2(1.,.9));col*=1.-(.22+.25*fo)*smoothstep(.42,.85,vg);',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');

  /* ---------- maskers (schilderij-uv) ---------- */
  var BRIDGE = [[0, .37], [.1, .405], [.2, .465], [.3, .525], [.4, .595], [.5, .64], [.6, .675], [.7, .73], [.8, .79], [.9, .85], [.96, .875], [1.01, .88], [1.01, 1.01], [-.01, 1.01], [-.01, .37]];
  var FIG = [[.445, .50], [.47, .484], [.50, .480], [.53, .488], [.552, .515], [.562, .56], [.558, .63], [.575, .66], [.605, .70], [.625, .78], [.605, .90], [.585, 1.01], [.395, 1.01], [.398, .85], [.405, .72], [.415, .66], [.422, .60], [.418, .54], [.43, .515]];
  var WALK = [[.005, .335], [.115, .325], [.12, .53], [.005, .53]];
  function buildMask() {
    var MW = 256, MH = Math.round(256 / PA);
    var cv = document.createElement('canvas'); cv.width = MW; cv.height = MH;
    var cx = cv.getContext('2d', { willReadFrequently: true });
    function shape(polys) {
      cx.fillStyle = '#000'; cx.fillRect(0, 0, MW, MH); cx.fillStyle = '#fff';
      polys.forEach(function (p) { cx.beginPath(); p.forEach(function (q, i) { cx[i ? 'lineTo' : 'moveTo'](q[0] * MW, q[1] * MH); }); cx.closePath(); cx.fill(); });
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
    var br = blur(shape([BRIDGE]), 3, 2), fg = blur(shape([FIG, WALK]), 3, 2);
    var A = new Uint8Array(MW * MH * 4);
    for (var i = 0; i < MW * MH; i++) { A[i * 4] = br[i] * 255; A[i * 4 + 1] = fg[i] * 255; A[i * 4 + 3] = 255; }
    return { w: MW, h: MH, a: A };
  }

  /* ---------- muur: diep groenblauw, geschilderd met korte streken (naadloos herhalend) ---------- */
  function bakeWall() {
    var S = 512, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    var c = cv.getContext('2d'), r = rng(1893);
    c.fillStyle = '#25332f'; c.fillRect(0, 0, S, S);
    var cols = ['#2a3a35', '#22302c', '#2f413b', '#1f2b28', '#33463f', '#283836', '#2c3c3c', '#36483f', '#1d2926'];
    c.lineCap = 'round';
    for (var i = 0; i < 4200; i++) {
      var x = r() * S, y = r() * S, len = 16 + r() * 30, an = Math.PI / 2 + .35 * Math.sin(x / 60 + y / 90) + (r() - .5) * .4, wd = 4 + r() * 5;
      var col = cols[(r() * cols.length) | 0], al = .30 + .45 * r(), bend = (r() - .5) * .4;
      var dx = Math.cos(an) * len / 2, dy = Math.sin(an) * len / 2;
      c.globalAlpha = al; c.strokeStyle = col; c.lineWidth = wd;
      for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
        var X = x + ox * S, Y = y + oy * S;
        if (X < -len || X > S + len || Y < -len || Y > S + len) continue;
        c.beginPath(); c.moveTo(X - dx, Y - dy); c.quadraticCurveTo(X - dy * bend, Y + dx * bend, X + dx, Y + dy); c.stroke();
      }
    }
    c.globalAlpha = 1;
    return cv;
  }
  /* ---------- bordjes met jaartallen (messing) ---------- */
  function bakePlaques() {
    var CW = 256, CH = 128, cv = document.createElement('canvas'); cv.width = CW * 4; cv.height = CH;
    var c = cv.getContext('2d');
    for (var i = 0; i < 4; i++) {
      var x0 = i * CW + 4, y0 = 4, w = CW - 8, h = CH - 8;
      var g = c.createLinearGradient(0, y0, 0, y0 + h);
      g.addColorStop(0, '#ead69c'); g.addColorStop(.5, '#bf9f5f'); g.addColorStop(1, '#8a6c38');
      c.fillStyle = g; c.beginPath();
      if (c.roundRect) c.roundRect(x0, y0, w, h, 12); else c.rect(x0, y0, w, h);
      c.fill();
      c.strokeStyle = 'rgba(70,50,20,.85)'; c.lineWidth = 4; c.stroke();
      c.fillStyle = '#24190b'; c.font = 'bold 78px Georgia, "Times New Roman", serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(YEARS[i], i * CW + CW / 2, CH / 2 + 4);
    }
    return cv;
  }

  (window.ANIMATIES = window.ANIMATIES || {})['081'] = window.TL_ANIM = {
    duur: 12800,
    ondertitels: [
      { van: 250, tot: 2900, c: 'Munch voelde de natuur schreeuwen', zin: 0 },
      { van: 2900, tot: 5700, c: 'Oren dicht. Helpt niks.' },
      { van: 6100, tot: 8250, c: 'Hij maakte er meerdere versies', zin: 1 },
      { van: 8250, tot: 10500, c: 'Twee werden er gewoon gejat' },
      { van: 10650, tot: 12800, c: 'En hij schreeuwt nog steeds' }
    ],
    maak: function (box, img) {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var hadPos = box.style.position;
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';

      function fallback2D() {    // noodgeval: stilstaand schilderij, gevuld (cover)
        var c2 = document.createElement('canvas'), g2 = c2.getContext('2d'), w = 0, h = 0;
        box.appendChild(c2);
        function sz() {
          w = Math.max(1, box.clientWidth); h = Math.max(1, box.clientHeight);
          c2.width = Math.round(w * dpr); c2.height = Math.round(h * dpr);
          c2.style.cssText = 'position:absolute;left:0;top:0;width:' + w + 'px;height:' + h + 'px;display:block';
        }
        sz();
        return {
          render: function () {
            if (box.clientWidth !== w || box.clientHeight !== h) sz();
            var s = Math.max(c2.width / img.width, c2.height / img.height);
            g2.drawImage(img, (c2.width - img.width * s) / 2, (c2.height - img.height * s) * .3, img.width * s, img.height * s);
          },
          destroy: function () { c2.remove(); box.style.position = hadPos; }
        };
      }

      var cv = document.createElement('canvas');
      box.appendChild(cv);
      var W = 0, H = 0, A = 1;
      function size() {
        W = Math.max(1, box.clientWidth); H = Math.max(1, box.clientHeight); A = W / H;
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        cv.style.cssText = 'position:absolute;left:0;top:0;width:' + W + 'px;height:' + H + 'px;display:block';
      }
      size();
      var gl = null;
      try {
        gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false }) ||
             cv.getContext('experimental-webgl', { preserveDrawingBuffer: false });
      } catch (e) { gl = null; }
      if (!gl) { cv.remove(); return fallback2D(); }

      var pr, vs, fs, buf, texs = [], U = {};
      function tex(unit, src, w, h, mip, wrap) {
        var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        var wr = wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
        else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        texs.push(t);
        return t;
      }
      function freeGL() {
        try {
          texs.forEach(function (x) { gl.deleteTexture(x); });
          if (buf) gl.deleteBuffer(buf);
          if (vs) gl.deleteShader(vs); if (fs) gl.deleteShader(fs); if (pr) gl.deleteProgram(pr);
          var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
        } catch (e) { /* context al weg */ }
      }
      try {
        var sh = function (type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s; };
        pr = gl.createProgram(); vs = sh(gl.VERTEX_SHADER, VS); fs = sh(gl.FRAGMENT_SHADER, FS);
        gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
        if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || 'link');
        gl.useProgram(pr);
        buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        var loc = gl.getAttribLocation(pr, 'p');
        gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        var tc = document.createElement('canvas'); tc.width = 1024; tc.height = 1024;
        tc.getContext('2d').drawImage(img, 0, 0, 1024, 1024);
        var M = buildMask();
        tex(0, tc, 0, 0, true, false); tex(1, M.a, M.w, M.h, false, false);
        tex(2, bakeWall(), 0, 0, true, true); tex(3, bakePlaques(), 0, 0, true, false);
        tc.width = tc.height = 1;
        ['uTex', 'uMask', 'uWall', 'uPlq', 'uRes', 'uCam', 'uT', 'uRect', 'uFt', 'uOff', 'uRing', 'uFx', 'uRoom', 'uEnd', 'uRope', 'uSlk'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
        gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uMask, 1); gl.uniform1i(U.uWall, 2); gl.uniform1i(U.uPlq, 3);
        var rc = new Float32Array(16), ftv = new Float32Array(4);
        RECT.forEach(function (R, i) { rc.set([R[0], R[1], R[2], R[3]], i * 4); ftv[i] = R[4]; });
        gl.uniform4fv(U.uRect, rc); gl.uniform4fv(U.uFt, ftv);
      } catch (e) {
        freeGL(); cv.remove();
        return fallback2D();
      }
      var off = new Float32Array(16), rg = new Float32Array(NR * 2);

      function render(tMs) {
        if (box.clientWidth !== W || box.clientHeight !== H) size();
        var t = cl(+tMs || 0, 0, 1e9);
        var c = camAt(t, A);
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform2f(U.uRes, cv.width, cv.height);
        gl.uniform4f(U.uCam, c[0], c[1], c[2] * A, c[2]);
        gl.uniform1f(U.uT, t / 1000);
        for (var i = 0; i < NR; i++) { rg[i * 2] = Math.max(0, ringR(i, t)); rg[i * 2 + 1] = ringA(i, t); }
        gl.uniform2fv(U.uRing, rg);
        gl.uniform4f(U.uFx, squeeze(t), mouth(t), vibAmt(t), heat(t));
        var o0 = theft(t, TH0, BACK0), o3 = theft(t, TH3, BACK3);
        off.fill(0); off.set(o0.slice(0, 4), 0); off.set(o3.slice(0, 4), 12);
        gl.uniform4fv(U.uOff, off);
        gl.uniform4f(U.uRope, o0[4], o0[5], o3[4], o3[5]);
        gl.uniform4f(U.uSlk, o0[6], o3[6], sm(lin(t, 6650, 7250)), 0);
        var ph = Math.max(0, t - (TH0 + DROP + ANT)) * .0085 + Math.PI * .5;
        gl.uniform4f(U.uRoom, room(t), alarm(t), ph, hitRim(t));
        gl.uniform4f(U.uEnd, focus(t), ROWC, c[3], .075);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      return {
        render: render,
        destroy: function () { freeGL(); cv.remove(); box.style.position = hadPos; }
      };
    }
  };
})();
