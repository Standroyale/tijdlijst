/* Tijdlijst - animatie 022 "De Nachtwacht" (Rembrandt, 1642)
   Beat 1: een doek veegt het donkere vernis weg -> eronder een zonnig daglichttafereel (1642);
           daarna tellen de jaren door en wordt het vernis weer bruin en donker ("nacht").
   Beat 2: een stempel 1715; we zien het doek in een zaal, te breed tussen de pilasters: het wordt
           tegen de muur geduwd en botst op de pilasters (stofwolkjes). Een schaar knipt links en boven
           een strook af, de stroken vallen weg en het doek past precies in de nis.
           Daarna weer het hele schilderij, rustig levend (zon, stof, trom, vaandels).
   render(t) is een pure functie van t. */
(function () {
  'use strict';
  var PA = 820 / 667;                       // beeldverhouding schilderij (wereld: x = u*PA, y = v)
  var EL = .14, ET = .06, ER = .02, EB = .03;   // oorspronkelijke extra stroken (fractie van breedte/hoogte)
  var ESU = 1 + EL + ER, ESV = 1 + ET + EB;
  var HX0 = -.6, HY0 = -.35, HWD = 2.43, HHD = 1.85;   // zaal-textuur in wereldcoordinaten
  var CS0 = 1.04;                           // doek hangt eerst voor de muur (te groot voor de nis)
  var PL0 = -.244, PR0 = PA + .004;          // pilasters: nis is precies zo breed als het ingekorte doek

  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lin(t, a, b) { return cl((t - a) / (b - a), 0, 1); }
  function sm(x) { return x * x * (3 - 2 * x); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- camera: Hermite-spline [t, X, Y, Vh] (Vh = zichtbare hoogte in wereld-eenheden, log-interp) ---------- */
  var CAM = [
    [0,     .615, .500, .88],
    [2600,  .615, .500, .845],
    [4300,  .660, .560, .74],
    [6300,  .615, .520, .84],
    [8000,  .560, .600, 1.62],
    [10500, .580, .600, 1.60],
    [12700, .615, .500, .88]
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
  function camAt(t, out) {
    var n = CAM.length;
    if (t <= CAM[0][0]) { out[0] = CAM[0][1]; out[1] = CAM[0][2]; out[2] = CAM[0][3]; return out; }
    if (t >= CAM[n - 1][0]) {
      var L = CAM[n - 1], e = (t - L[0]) / 1000;
      out[0] = L[1] + .004 * Math.sin(e * .9); out[1] = L[2]; out[2] = L[3] * (1 - .006 * Math.sin(e * 1.3)); return out;
    }
    for (var i = 0; i < n - 1; i++) {
      var a = CAM[i], b = CAM[i + 1];
      if (t <= b[0]) {
        var dt = b[0] - a[0], k = (t - a[0]) / dt, k2 = k * k, k3 = k2 * k;
        var h00 = 2 * k3 - 3 * k2 + 1, h10 = k3 - 2 * k2 + k, h01 = -2 * k3 + 3 * k2, h11 = k3 - k2;
        var ta = CAMT[i], tb = CAMT[i + 1];
        out[0] = h00 * a[1] + h10 * dt * ta[0] + h01 * b[1] + h11 * dt * tb[0];
        out[1] = h00 * a[2] + h10 * dt * ta[1] + h01 * b[2] + h11 * dt * tb[1];
        out[2] = Math.exp(h00 * Math.log(a[3]) + h10 * dt * ta[2] + h01 * Math.log(b[3]) + h11 * dt * tb[2]);
        return out;
      }
    }
    return out;
  }

  /* ---------- beat 1: poetsdoek (zigzag over het schilderij, uv) ---------- */
  var PATH = [[.20, .15], [.99, .25], [.02, .40], [.99, .56], [.02, .72], [.97, .90]];
  var PT = [0, 560, 1090, 1620, 2140, 2650];
  var NSEG = 5, WIPE_END = 2650, CLOTH_OUT = 3150;
  function segP(i, t) { var k = lin(t, PT[i], PT[i + 1]); return lerp(k, sm(k), .55); }
  function clothAt(t, o) {   // wereldpositie van het doek (met kleine poets-rondjes)
    var u, v, du = 1, dv = 0, wob = 1;
    if (t < WIPE_END) {
      var i = 0; while (i < NSEG - 1 && t > PT[i + 1]) i++;
      var k = segP(i, Math.max(t, 0)), a = PATH[i], b = PATH[i + 1];
      u = lerp(a[0], b[0], k); v = lerp(a[1], b[1], k); du = (b[0] - a[0]) * PA; dv = b[1] - a[1];
      wob = Math.sin(Math.PI * cl(k * 1.15, 0, 1)) * .7 + .3;
    } else {
      var k2 = sm(lin(t, WIPE_END, CLOTH_OUT)), e = PATH[NSEG];
      u = lerp(e[0], 1.45, k2); v = lerp(e[1], 1.22, k2); wob = 1 - k2;
    }
    var L = Math.sqrt(du * du + dv * dv) || 1, nx = -dv / L, ny = du / L, ph = t * .03;
    o[0] = u * PA + (nx * .032 * Math.sin(ph) + du / L * .022 * Math.cos(ph)) * wob;
    o[1] = v + (ny * .032 * Math.sin(ph) + dv / L * .022 * Math.cos(ph)) * wob;
    return o;
  }

  /* ---------- tijdlijn-waarden ---------- */
  function yearAt(t) { var k = lin(t, 4300, 6250); return 1642 + (1900 - 1642) * lerp(k, sm(k), .4); }
  var T_PUSH = 7550, T_HIT = 7800;               // doek wordt naar de muur geduwd en botst
  var T_L = 9480, T_T = 10220, T_RB = 10280;     // wanneer de stroken loskomen
  var S0 = 10400, S1 = 10900;                    // doek schuift de nis in
  function canvasRect(t, o) {
    o[0] = t < T_L ? -EL : 0; o[1] = t < T_T ? -ET : 0; o[2] = t < T_RB ? 1 + ER : 1; o[3] = t < T_RB ? 1 + EB : 1;
    return o;
  }
  function settleK(t) { var k = lin(t, S0, S1); return sm(k) + .35 * Math.sin(k * Math.PI) * (1 - k); }
  function pushK(t) {   // 0..1: hoe ver het doek richting muur is geduwd
    if (t < T_PUSH) return 0;
    if (t < T_HIT) { var k = lin(t, T_PUSH, T_HIT); return k * k; }
    var e = t - T_HIT; return Math.max(0, 1 - sm(lin(e, 0, 420))) + .18 * Math.sin(lin(e, 120, 600) * Math.PI) * (1 - lin(e, 120, 600));
  }
  function canvasScale(t) { return lerp(CS0 - .03 * pushK(t), 1, settleK(t)); }
  function canvasOff(t) {
    var e = t - T_HIT; if (e < 0 || e > 900) return 0;
    return .009 * Math.sin(e * .075) * Math.exp(-e / 170);
  }
  // schaar: positie (canvas-uv), hoek, zichtbaarheid
  function scissorsAt(t) {
    if (t < 8480 || t > 10480) return null;
    var u, v, ang, vis = lin(t, 8480, 8640) * (1 - lin(t, 10230, 10470)), cut = 0;
    if (t < 8750) { var k = sm(lin(t, 8480, 8750)); u = lerp(-.16, 0, k); v = lerp(1.28, 1 + EB + .02, k); ang = -Math.PI / 2; }
    else if (t < 9450) { var k1 = lin(t, 8750, 9450); u = 0; v = lerp(1 + EB + .02, -ET - .005, lerp(k1, sm(k1), .3)); ang = -Math.PI / 2; cut = 1; }
    else if (t < 9650) { var k2 = sm(lin(t, 9450, 9650)); u = lerp(0, -.035, Math.sin(k2 * Math.PI)) ; v = lerp(-ET - .005, 0, k2); ang = lerp(-Math.PI / 2, 0, k2); }
    else if (t < 10200) { var k3 = lin(t, 9650, 10200); u = lerp(-.01, 1 + ER + .01, lerp(k3, sm(k3), .3)); v = 0; ang = 0; cut = 2; }
    else { var k4 = sm(lin(t, 10200, 10480)); u = 1 + ER + .01 + .22 * k4; v = -.26 * k4; ang = -.6 * k4; }
    return { u: u, v: v, ang: ang, vis: vis, cut: cut, open: cut ? .22 + .2 * (.5 + .5 * Math.sin(t * .05)) : .18 };
  }

  /* ---------- shaders ---------- */
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform sampler2D uExt,uHall;',
    'uniform vec2 uRes,uCO;uniform vec3 uCam;uniform vec4 uRect;',
    'uniform float uA,uT,uR,uClean,uDark,uNat,uSun,uSunE,uLA,uE,uRed,uCS,uGlint,uShO;',
    'uniform vec4 uSeg[' + NSEG + '];uniform float uSegP[' + NSEG + '];',
    'const float PA=' + PA.toFixed(5) + ';',
    'const vec2 E0=vec2(' + (-EL).toFixed(3) + ',' + (-ET).toFixed(3) + '),ES=vec2(' + ESU.toFixed(3) + ',' + ESV.toFixed(3) + ');',
    'const vec4 HALL=vec4(' + [HX0, HY0, HWD, HHD].map(function (x) { return x.toFixed(3); }).join(',') + ');',
    'const vec2 CC=vec2(PA*.5,.5);',
    'float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){return .6*vn(p)+.3*vn(p*2.03+7.1)+.1*vn(p*4.1+3.3);}',
    'float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}',
    'float sdBox(vec2 p,vec4 r){vec2 c=(r.xy+r.zw)*.5,h=(r.zw-r.xy)*.5;vec2 q=abs(p-c)-h;return length(max(q,0.))+min(max(q.x,q.y),0.);}',
    'float sdSeg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.);return length(pa-ba*h);}',
    'float gs(vec2 uv,vec2 c,float r){vec2 d=(uv-c)*vec2(PA,1.);return exp(-dot(d,d)/(r*r));}',
    // het schilderij leeft: verplaatsing (uv) per plek; uLA = sterkte (aan het eind dubbel)
    'vec2 life(vec2 uv,float T){vec2 d=vec2(0.);',
    // pieken en lansen rechtsboven zwaaien (scharnier laag)
    ' float mL=smoothstep(.55,.66,uv.x)*smoothstep(.50,.26,uv.y);',
    ' d.x+=mL*(.0055*sin(T*1.25+uv.y*3.)+.0022*sin(T*2.3+uv.x*6.))*(.52-uv.y)*2.;',
    // pieken linksboven
    ' float mP=smoothstep(.02,.06,uv.x)*smoothstep(.40,.34,uv.x)*smoothstep(.40,.16,uv.y);',
    ' d.x+=mP*.0030*sin(T*1.05+1.7+uv.x*5.)*(.42-uv.y)*2.;',
    // vaandels links golven
    ' float mB=smoothstep(.12,.14,uv.x)*smoothstep(.235,.215,uv.x)*smoothstep(.47,.38,uv.y)*smoothstep(.0,.06,uv.y);',
    ' d.x+=mB*.0060*sin(uv.y*15.-T*3.0);d.y+=mB*.0014*sin(uv.x*40.-T*2.6);',
    // kapitein gebaart met zijn hand
    ' float g=gs(uv,vec2(.505,.618),.042);',
    ' d.y+=g*.0090*sin(T*2.5);d.x+=g*.0040*cos(T*2.5);',
    // ademen: kapitein en luitenant, schutter in rood
    ' g=gs(uv,vec2(.47,.66),.17);d.y+=g*(uv.y-.96)*.010*sin(T*1.7);',
    ' g=gs(uv,vec2(.61,.68),.15);d.y+=g*(uv.y-.96)*.010*sin(T*1.7+1.9);',
    ' g=gs(uv,vec2(.19,.60),.12);d.y+=g*(uv.y-.95)*.008*sin(T*1.5+3.1);',
    // pluim op de hoed van de luitenant
    ' g=gs(uv,vec2(.640,.508),.030);d.x+=g*.004*sin(T*4.5+uv.y*60.);d.y+=g*.0015*cos(T*3.7);',
    ' d*=uLA;',
    // trom: vel bonkt (rustig tempo), stok tikt
    ' float ph=fract(T*.9+.35);float hit=exp(-ph*9.);',
    ' g=gs(uv,vec2(.935,.722),.085);d-=(uv-vec2(.935,.722))*.06*uLA*hit*g;',
    ' g=gs(uv,vec2(.918,.625),.030);d.y+=g*.006*uLA*(hit-.3);',
    ' return d;}',
    // daglicht: warm, zonnig, maar met echte zwarten (toe)
    'vec3 dayG(vec3 c){vec3 d=pow(max(c,0.),vec3(.68))*1.16*vec3(1.05,1.,.88);float l=lum(d);',
    ' d*=mix(.42,1.,smoothstep(.0,.34,l));l=lum(d);return clamp(mix(vec3(l),d,1.12),0.,1.);}',
    'vec3 varG(vec3 c){return c*c*vec3(1.0,.74,.42)*.95+vec3(.010,.006,.001);}',
    'void main(){',
    ' vec2 s=vec2(gl_FragCoord.x/uRes.x,1.-gl_FragCoord.y/uRes.y);',
    ' vec2 W=uCam.xy+(s-.5)*vec2(uCam.z*uA,uCam.z);',
    ' float px=uCam.z/uRes.y;float T=uT;',
    ' vec3 hall=texture2D(uHall,clamp((W-HALL.xy)/HALL.zw,0.,1.)).rgb;',
    ' vec4 RW=vec4(uRect.x*PA,uRect.y,uRect.z*PA,uRect.w);',
    ' vec2 Ps=(W-vec2(uShO,uShO*1.3)-CC)/uCS+CC-uCO;',
    ' hall*=1.-.55*(1.-smoothstep(-.015,.05+uShO,sdBox(Ps,RW)));',
    ' vec2 P=(W-CC)/uCS+CC-uCO;',
    ' float sd=sdBox(P,RW);',
    ' float inside=1.-smoothstep(-px*.7,px*.7,sd);',
    ' vec3 col=hall;',
    ' if(inside>0.){',
    '  vec2 uv=vec2(P.x/PA,P.y);',
    '  vec3 c=texture2D(uExt,(uv-life(uv,T)-E0)/ES).rgb;',
    '  vec2 Pw=vec2(uv.x*PA,uv.y);',
    '  float day=uSunE;',
    '  if(uNat<1.){',
    '   float rv=0.;',
    '   for(int i=0;i<' + NSEG + ';i++){float p=uSegP[i];if(p>0.){float fi=float(i);',
    '    vec2 a=uSeg[i].xy,b=uSeg[i].zw,bb=mix(a,b,p);vec2 dir=normalize(b-a);',
    '    float al=dot(Pw,dir),pe=dot(Pw,vec2(-dir.y,dir.x));',
    '    float st=vn(vec2(al*2.2,pe*70.))*.6+vn(vec2(al*1.1,pe*23.))*.4;',
    '    float d=sdSeg(Pw,a,bb);',
    '    float e=uR*(1.+.16*(vn(Pw*6.+fi*3.7)-.5))+(vn(vec2(al*6.,fi*7.3))-.5)*.11-.04*st;',
    '    float r=1.-smoothstep(e-.04,e,d);rv=max(rv,r);}}',
    // een paar vlekken blijven eerst zitten (met de hand nagepoetst)
    '   float isl=smoothstep(.66,.74,vn(Pw*6.5+vec2(13.,5.)))*smoothstep(.45,.6,vn(Pw*2.1+vec2(3.,9.)));',
    '   rv*=1.-isl;',
    '   float edge=4.*rv*(1.-rv);rv=max(rv,uClean);',
    '   float eb=min(min(uv.x,1.-uv.x)*PA,min(uv.y,1.-uv.y));',
    '   float Vd=smoothstep(0.,.6,uDark*2.0-.55*fbm(uv*vec2(3.2,2.6)+.3)-.35*smoothstep(0.,.32,eb));',
    '   float V=max(1.-rv,max(Vd,uDark*.6));',
    '   vec3 g=mix(dayG(c),varG(c),V);',
    '   float smear=edge*(1.-uClean);',
    '   g=mix(g,vec3(.42,.27,.10)*(.55+.6*lum(c)),smear*.45);',            // vegen: bruine veeg aan de rand
    // vernislaag glimt (je ziet dat het een laag is)
    '   float shx=uv.x*.75+uv.y*.55-fract(T*.16)*2.6+.5;',
    '   g+=vec3(.24,.17,.07)*exp(-shx*shx/.004)*V*.35;',
    '   day=mix((1.-V)*uSun,uSunE,uNat);',
    '   c=mix(g,c,uNat);',
    '  }',
    // daglicht: zonnestralen van linksboven en zwevend stof
    '  if(day>.001){',
    '   vec2 dv=Pw-vec2(-.30,-.55);float ang=atan(dv.y,dv.x);',
    '   float rs=pow(vn(vec2(ang*24.,T*.10)),2.4);float rf=smoothstep(2.0,.5,length(dv));',
    '   vec2 mp=Pw*24.+vec2(T*.22,T*.10);vec2 id=floor(mp);vec2 f=fract(mp)-.5;',
    '   f-=(vec2(h21(id),h21(id+5.))-.5)*.6+.12*vec2(sin(T*1.1+h21(id)*6.),cos(T*.8+h21(id)*4.));',
    '   float m=smoothstep(.07,.0,length(f))*step(.86,h21(id+9.))*(.5+.5*sin(T*3.+h21(id)*20.));',
    '   c+=vec3(1.,.87,.62)*(rs*rf*.16+m*.45*(.3+rs))*day;',
    '  }',
    // het meisje gloeit zacht; aan het eind ademt het licht op meisje, kapitein en luitenant
    '  c+=vec3(.20,.15,.06)*gs(uv,vec2(.285,.625),.05)*(.25+.15*sin(T*2.1));',
    '  float fl=.5+.5*sin(T*1.15)*sin(T*.71+1.3);',
    '  c*=1.+uE*(.05+.13*fl)*(gs(uv,vec2(.285,.63),.07)+gs(uv,vec2(.60,.63),.09)+.8*gs(uv,vec2(.47,.52),.06));',
    // te brede stroken kleuren rood
    '  float ou=smoothstep(-px,px,sdBox(Pw,vec4(0.,0.,PA,1.)));',
    '  c=mix(c,c*vec3(1.15,.50,.42)+vec3(.15,.01,.0),uRed*ou*.78);',
    // rand van het doek (alleen als we de zaal zien)
    '  c*=1.-.45*(1.-smoothstep(0.,.006,-sd))*smoothstep(1.0,1.3,uCam.z);',
    '  col=mix(hall,c,inside);',
    ' }',
    // past! gouden glinstering langs de nis
    ' if(uGlint>.001){float dn=abs(sdBox(W,vec4(-.003,-.003,PA+.003,1.003)));',
    '  float per=atan(W.y-.5,W.x-PA*.5);float run=pow(.5+.5*sin(per*2.-uGlint*9.),6.);',
    '  col+=vec3(1.,.82,.42)*exp(-dn/.005)*uGlint*(.5+.8*run);}',
    ' float vg=length((s-.5)*vec2(1.,.92));col*=1.-.22*smoothstep(.42,.85,vg);',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');

  /* ---------- het oorspronkelijke, grotere doek: wat verloren ging tonen we als donkere, ongedetailleerde voortzetting ---------- */
  function buildExt(img) {
    var EW = 1024, EH = 1024, cv = document.createElement('canvas'); cv.width = EW; cv.height = EH;
    var c = cv.getContext('2d'), r = rng(1642);
    var X = function (u) { return (u + EL) / ESU * EW; }, Y = function (v) { return (v + ET) / ESV * EH; };
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    c.fillStyle = '#1d140b'; c.fillRect(0, 0, EW, EH);
    // buitenste 1.5% van het schilderij, sterk vervaagd (verkleinen = blur) en naar buiten uitgerekt
    function smear(su0, sv0, su1, sv1, tw, th, du0, dv0, du1, dv1) {
      var t = document.createElement('canvas'); t.width = tw; t.height = th;
      var tc = t.getContext('2d'); tc.imageSmoothingQuality = 'high';
      tc.drawImage(img, su0 * iw, sv0 * ih, (su1 - su0) * iw, (sv1 - sv0) * ih, 0, 0, tw, th);
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      c.drawImage(t, 0, 0, tw, th, X(du0), Y(dv0), X(du1) - X(du0), Y(dv1) - Y(dv0));
    }
    var F = .015;
    smear(0, 0, F, 1, 1, 14, -EL, 0, 0, 1);
    smear(1 - F, 0, 1, 1, 1, 14, 1, 0, 1 + ER, 1);
    smear(0, 0, 1, F, 18, 1, 0, -ET, 1, 0);
    smear(0, 1 - F, 1, 1, 18, 1, 0, 1, 1, 1 + EB);
    smear(0, 0, F, F, 1, 1, -EL, -ET, 0, 0);
    smear(1 - F, 0, 1, F, 1, 1, 1, -ET, 1 + ER, 0);
    smear(0, 1 - F, F, 1, 1, 1, -EL, 1, 0, 1 + EB);
    smear(1 - F, 1 - F, 1, 1, 1, 1, 1, 1, 1 + ER, 1 + EB);
    // grote, zachte bruine penseelvlekken (geen figuren, wel verf)
    c.save(); c.beginPath(); c.rect(0, 0, EW, EH); c.rect(X(0), Y(0), X(1) - X(0), Y(1) - Y(0)); c.clip('evenodd');
    c.lineCap = 'round';
    var cols = ['rgba(52,36,18,', 'rgba(30,20,10,', 'rgba(74,52,26,', 'rgba(16,10,5,', 'rgba(92,66,34,'];
    for (var i = 0; i < 900; i++) {
      var x = r() * EW, y = r() * EH, L = 30 + r() * 90, w = 10 + r() * 26, an = Math.PI / 2 + (r() - .5) * 1.4;
      dab(c, x, y, L, an, w, cols[(r() * cols.length) | 0] + (.10 + r() * .16).toFixed(3) + ')', (r() - .5) * .3);
    }
    // naar buiten toe donkerder
    var g = c.createLinearGradient(X(-EL), 0, X(0), 0);
    g.addColorStop(0, 'rgba(10,6,2,.55)'); g.addColorStop(1, 'rgba(10,6,2,.08)');
    c.fillStyle = g; c.fillRect(X(-EL), 0, X(0) - X(-EL), EH);
    g = c.createLinearGradient(0, Y(-ET), 0, Y(0));
    g.addColorStop(0, 'rgba(10,6,2,.45)'); g.addColorStop(1, 'rgba(10,6,2,.08)');
    c.fillStyle = g; c.fillRect(0, Y(-ET), EW, Y(0) - Y(-ET));
    g = c.createLinearGradient(0, Y(1), 0, Y(1 + EB));
    g.addColorStop(0, 'rgba(10,6,2,.08)'); g.addColorStop(1, 'rgba(10,6,2,.4)');
    c.fillStyle = g; c.fillRect(0, Y(1), EW, Y(1 + EB) - Y(1));
    c.restore();
    c.drawImage(img, X(0), Y(0), X(1) - X(0), Y(1) - Y(0));
    return cv;
  }

  /* ---------- de zaal (geschilderd, eenmalig) ---------- */
  function dab(c, x, y, len, ang, w, col, bend) {
    var dx = Math.cos(ang) * len / 2, dy = Math.sin(ang) * len / 2;
    c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x - dx, y - dy);
    c.quadraticCurveTo(x - dy * bend, y + dx * bend, x + dx, y + dy); c.stroke();
  }
  function bakeHall(TW, TH) {
    var cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
    var c = cv.getContext('2d'), r = rng(1715), pick = function (a) { return a[(r() * a.length) | 0]; };
    var X = function (x) { return (x - HX0) / HWD * TW; }, Y = function (y) { return (y - HY0) / HHD * TH; }, k = TH / HHD;
    c.lineCap = 'round';
    function rect(x0, y0, x1, y1, col) { c.fillStyle = col; c.fillRect(X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0)); }
    function dabsIn(x0, y0, x1, y1, n, cols, ang, len, w, jit) {
      c.save(); c.beginPath(); c.rect(X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0)); c.clip();
      for (var i = 0; i < n; i++) dab(c, X(lerp(x0, x1, r())), Y(lerp(y0, y1, r())), len * (.6 + .8 * r()) * k, ang + (r() - .5) * jit, w * (.7 + .6 * r()) * k, pick(cols), .15);
      c.restore();
    }
    function hline(y, x0, x1, col, w) { c.strokeStyle = col; c.lineWidth = w * k; c.beginPath(); c.moveTo(X(x0), Y(y)); c.lineTo(X(x1), Y(y)); c.stroke(); }
    // muur: licht, warm marmer/stuc
    rect(HX0, HY0, HX0 + HWD, HY0 + HHD, '#c3b495');
    var wallC = ['#c9bb9d', '#bfb090', '#d2c5a8', '#b8a888', '#cdbf9f', '#c2b394', '#d6caae', '#b3a383'];
    dabsIn(HX0, HY0, HX0 + HWD, 1.3, Math.round(TW * TH / 110), wallC, 0, .045, .012, .5);
    // deuren links en rechts (boog, donker hout)
    function door(cx) {
      var w = .15, top = .30, bot = 1.24;
      c.fillStyle = '#ad9c7c'; c.beginPath(); c.moveTo(X(cx - w - .035), Y(bot)); c.lineTo(X(cx - w - .035), Y(top));
      c.arc(X(cx), Y(top), (w + .035) * k, Math.PI, 0); c.lineTo(X(cx + w + .035), Y(bot)); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(70,55,35,.55)'; c.lineWidth = .004 * k; c.stroke();
      c.save(); c.beginPath(); c.moveTo(X(cx - w), Y(bot)); c.lineTo(X(cx - w), Y(top)); c.arc(X(cx), Y(top), w * k, Math.PI, 0); c.lineTo(X(cx + w), Y(bot)); c.closePath();
      c.fillStyle = '#3a2414'; c.fill(); c.clip();
      for (var i = 0; i < 260; i++) dab(c, X(cx + (r() - .5) * 2 * w), Y(lerp(top - w, bot, r())), (.05 + .08 * r()) * k, Math.PI / 2 + (r() - .5) * .06, (.004 + .004 * r()) * k, pick(['#43291a', '#2f1d10', '#4d3220', '#372214', '#563a24']), .02);
      c.strokeStyle = 'rgba(15,8,3,.7)'; c.lineWidth = .006 * k;
      c.beginPath(); c.moveTo(X(cx), Y(top - w)); c.lineTo(X(cx), Y(bot)); c.stroke();
      [[.40, .70], [.78, 1.16]].forEach(function (p) {
        [-1, 1].forEach(function (sd) {
          var x0 = cx + sd * .02, x1 = cx + sd * (w - .025);
          c.strokeStyle = 'rgba(15,8,3,.65)'; c.lineWidth = .005 * k; c.strokeRect(Math.min(X(x0), X(x1)), Y(p[0]), Math.abs(X(x1) - X(x0)), Y(p[1]) - Y(p[0]));
          c.strokeStyle = 'rgba(150,110,70,.35)'; c.lineWidth = .0025 * k; c.strokeRect(Math.min(X(x0), X(x1)) + .004 * k, Y(p[0]) + .004 * k, Math.abs(X(x1) - X(x0)), Y(p[1]) - Y(p[0]));
        });
      });
      var gg = c.createLinearGradient(0, Y(top - w), 0, Y(top + .25));
      gg.addColorStop(0, 'rgba(0,0,0,.55)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gg; c.fillRect(X(cx - w), Y(top - w), 2 * w * k, (w + .25) * k);
      c.restore();
      c.fillStyle = '#b8903e'; c.beginPath(); c.arc(X(cx + .035), Y(.80), .010 * k, 0, 7); c.fill();
      c.fillStyle = '#b8903e'; c.beginPath(); c.arc(X(cx - .035), Y(.80), .010 * k, 0, 7); c.fill();
    }
    door(-.47); door(PA + .47);
    // hoofdgestel boven
    rect(HX0, HY0, HX0 + HWD, -.27, '#d0c3a6');
    dabsIn(HX0, HY0, HX0 + HWD, -.27, 700, ['#d6caae', '#c9bb9d', '#dcd1b7', '#cdbfa2'], 0, .05, .010, .1);
    rect(HX0, -.27, HX0 + HWD, -.235, '#b9aa8b'); hline(-.236, HX0, HX0 + HWD, 'rgba(60,45,28,.6)', .004);
    rect(HX0, -.235, HX0 + HWD, -.20, '#cbbd9f');
    for (var dx = HX0; dx < HX0 + HWD; dx += .028) rect(dx, -.232, dx + .016, -.207, '#ddd2b8'), rect(dx + .016, -.232, dx + .019, -.207, 'rgba(70,55,35,.45)');
    rect(HX0, -.20, HX0 + HWD, -.16, '#dbd0b6'); hline(-.199, HX0, HX0 + HWD, 'rgba(255,250,235,.55)', .003);
    hline(-.161, HX0, HX0 + HWD, 'rgba(45,32,18,.85)', .006);
    var g = c.createLinearGradient(0, Y(-.16), 0, Y(-.10)); g.addColorStop(0, 'rgba(40,28,14,.45)'); g.addColorStop(1, 'rgba(40,28,14,0)');
    c.fillStyle = g; c.fillRect(X(HX0), Y(-.16), HWD * k, .06 * k);
    // lambrisering + vloer
    rect(HX0, 1.10, HX0 + HWD, 1.24, '#9a896a');
    dabsIn(HX0, 1.10, HX0 + HWD, 1.24, 500, ['#a39274', '#8f7e60', '#a89879', '#94845f'], 0, .05, .010, .1);
    hline(1.103, HX0, HX0 + HWD, 'rgba(240,230,205,.6)', .004); hline(1.118, HX0, HX0 + HWD, 'rgba(60,45,28,.5)', .003);
    hline(1.238, HX0, HX0 + HWD, 'rgba(30,20,10,.7)', .004);
    var VPX = PA / 2, VPY = .30, FY = 1.24, q = .17, TWD = .17;
    for (var j = 0; j < 4; j++) for (var i = -12; i < 12; i++) {
      var f0 = 1 + j * q, f1 = 1 + (j + 1) * q, xa = VPX + i * TWD, xb = xa + TWD;
      c.beginPath();
      c.moveTo(X(VPX + (xa - VPX) * f0), Y(VPY + (FY - VPY) * f0)); c.lineTo(X(VPX + (xb - VPX) * f0), Y(VPY + (FY - VPY) * f0));
      c.lineTo(X(VPX + (xb - VPX) * f1), Y(VPY + (FY - VPY) * f1)); c.lineTo(X(VPX + (xa - VPX) * f1), Y(VPY + (FY - VPY) * f1)); c.closePath();
      c.fillStyle = ((i + j) & 1) ? '#231a13' : '#cfc4ae'; c.fill();
    }
    c.save(); c.beginPath(); c.rect(X(HX0), Y(FY), HWD * k, (HY0 + HHD - FY) * k); c.clip();
    for (i = 0; i < 900; i++) { c.globalAlpha = .18; dab(c, X(HX0 + r() * HWD), Y(FY + r() * .3), (.03 + .05 * r()) * k, (r() - .5) * .4, .006 * k, pick(['#e8dfcc', '#5a4a3a', '#a89c86', '#1a130d']), .1); }
    c.globalAlpha = 1;
    g = c.createLinearGradient(0, Y(FY), 0, Y(FY + .12)); g.addColorStop(0, 'rgba(30,20,10,.45)'); g.addColorStop(1, 'rgba(30,20,10,0)');
    c.fillStyle = g; c.fillRect(X(HX0), Y(FY), HWD * k, .12 * k);
    c.restore();
    // nis (achter het doek)
    rect(-.006, -.006, PA + .006, 1.006, '#1c150e');
    // pilasters
    function pilaster(x0) {
      var w = .24, x1 = x0 + w;
      // slagschaduw rechts (licht van links)
      var sg = c.createLinearGradient(X(x1), 0, X(x1 + .07), 0); sg.addColorStop(0, 'rgba(45,30,15,.40)'); sg.addColorStop(1, 'rgba(45,30,15,0)');
      c.fillStyle = sg; c.fillRect(X(x1), Y(-.16), .07 * k, 1.27 * k);
      var pg = c.createLinearGradient(X(x0), 0, X(x1), 0);
      pg.addColorStop(0, '#e6dcc5'); pg.addColorStop(.6, '#d4c7ab'); pg.addColorStop(1, '#bcad8f');
      c.fillStyle = pg; c.fillRect(X(x0), Y(-.10), w * k, 1.12 * k);
      dabsIn(x0, -.10, x1, 1.02, 380, ['rgba(255,250,235,.25)', 'rgba(150,135,110,.22)', 'rgba(220,210,190,.3)'], Math.PI / 2, .06, .008, .1);
      // aders in het marmer
      c.strokeStyle = 'rgba(120,108,90,.30)'; c.lineWidth = .0022 * k;
      for (var v = 0; v < 5; v++) { c.beginPath(); var vx = x0 + r() * w, vy = -.08 + r() * .9; c.moveTo(X(vx), Y(vy)); for (var s2 = 0; s2 < 6; s2++) { vx += (r() - .5) * .05; vy += .02 + r() * .04; c.lineTo(X(cl(vx, x0, x1)), Y(vy)); } c.stroke(); }
      // cannelures
      for (var fl = 1; fl < 6; fl++) {
        var fx = x0 + w * fl / 6;
        c.strokeStyle = 'rgba(90,76,56,.45)'; c.lineWidth = .009 * k; c.beginPath(); c.moveTo(X(fx), Y(-.04)); c.lineTo(X(fx), Y(.97)); c.stroke();
        c.strokeStyle = 'rgba(255,250,236,.45)'; c.lineWidth = .003 * k; c.beginPath(); c.moveTo(X(fx - .007), Y(-.04)); c.lineTo(X(fx - .007), Y(.97)); c.stroke();
      }
      c.strokeStyle = 'rgba(70,55,35,.5)'; c.lineWidth = .003 * k; c.strokeRect(X(x0 + .012), Y(-.065), (w - .024) * k, 1.05 * k);
      // kapiteel en voet
      rect(x0 - .022, -.16, x1 + .022, -.10, '#d8cbb0'); hline(-.13, x0 - .022, x1 + .022, 'rgba(80,62,40,.5)', .003); hline(-.101, x0 - .022, x1 + .022, 'rgba(50,36,20,.7)', .004);
      [x0 + .005, x1 - .005].forEach(function (vx) { c.strokeStyle = 'rgba(90,72,48,.7)'; c.lineWidth = .003 * k; c.beginPath(); c.arc(X(vx), Y(-.13), .017 * k, 0, 6.28); c.stroke(); c.beginPath(); c.arc(X(vx), Y(-.13), .007 * k, 0, 6.28); c.stroke(); });
      rect(x0 - .026, 1.02, x1 + .026, 1.10, '#cdbfa1'); hline(1.021, x0 - .026, x1 + .026, 'rgba(255,250,236,.6)', .003); hline(1.06, x0 - .026, x1 + .026, 'rgba(80,62,40,.5)', .003);
      c.strokeStyle = 'rgba(55,40,22,.55)'; c.lineWidth = .003 * k; c.strokeRect(X(x0), Y(-.10), w * k, 1.12 * k);
    }
    pilaster(PL0); pilaster(PR0);
    // licht van linksboven, schaduw rechtsonder
    g = c.createRadialGradient(X(-.3), Y(-.2), 0, X(-.3), Y(-.2), 1.6 * k);
    g.addColorStop(0, 'rgba(255,240,205,.22)'); g.addColorStop(1, 'rgba(255,240,205,0)');
    c.fillStyle = g; c.fillRect(0, 0, TW, TH);
    g = c.createLinearGradient(X(HX0), 0, X(HX0 + HWD), 0);
    g.addColorStop(0, 'rgba(30,18,6,0)'); g.addColorStop(1, 'rgba(30,18,6,.22)');
    c.fillStyle = g; c.fillRect(0, 0, TW, TH);
    return cv;
  }

  /* ---------- poetsdoek (sprite, schoon en vol bruin vernis) ---------- */
  function bakeCloth(stained) {
    var CW = 300, CH = 250, cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    var c = cv.getContext('2d'), r = rng(42), r2 = rng(99), i, g;
    // een opgevouwen lap linnen, in het midden vastgepakt: plooien lopen uit vanaf de greep
    var corners = [[34, 52], [262, 30], [276, 196], [44, 222]], pts = [];
    for (var s = 0; s < 4; s++) {
      var A = corners[s], B = corners[(s + 1) % 4];
      for (i = 0; i < 9; i++) {
        var k = i / 9, nx = -(B[1] - A[1]), ny = B[0] - A[0], nl = Math.sqrt(nx * nx + ny * ny);
        var wv = (i === 0 ? 0 : 9 * Math.sin(k * Math.PI * 3 + s * 1.7) + (r() - .5) * 12) + (i === 0 ? 0 : -16 * Math.sin(k * Math.PI));
        pts.push([lerp(A[0], B[0], k) + nx / nl * wv, lerp(A[1], B[1], k) + ny / nl * wv]);
      }
    }
    var N = pts.length;
    function shape(sc) {
      sc = sc || 1; c.beginPath();
      for (var j = 0; j <= N; j++) {
        var p = pts[j % N], n = pts[(j + 1) % N];
        var px = 150 + (p[0] - 150) * sc, py = 125 + (p[1] - 125) * sc, mx = 150 + ((p[0] + n[0]) / 2 - 150) * sc, my = 125 + ((p[1] + n[1]) / 2 - 125) * sc;
        if (!j) c.moveTo(mx, my); else c.quadraticCurveTo(px, py, mx, my);
      }
      c.closePath();
    }
    c.save(); c.shadowColor = 'rgba(30,20,8,.5)'; c.shadowBlur = 10; c.shadowOffsetX = 4; c.shadowOffsetY = 6;
    shape(); g = c.createLinearGradient(40, 40, 270, 220);
    g.addColorStop(0, '#cbb994'); g.addColorStop(.5, '#ad9772'); g.addColorStop(1, '#7c664a');
    c.fillStyle = g; c.fill(); c.restore();
    c.save(); shape(); c.clip();
    // plooien vanaf de greep
    var gx = 158, gy = 118;
    if ('filter' in c) c.filter = 'blur(4px)';
    for (i = 0; i < 9; i++) {
      var an = i / 9 * Math.PI * 2 + (r() - .5) * .45, L = 100 + r() * 70, wd = 20 + r() * 16;
      var ex = gx + Math.cos(an) * L, ey = gy + Math.sin(an) * L * .8, px2 = -Math.sin(an), py2 = Math.cos(an);
      var mx2 = gx + Math.cos(an) * L * .45, my2 = gy + Math.sin(an) * L * .36;
      for (var side = 0; side < 2; side++) {
        var o = side ? -wd * .9 : wd * .9;
        c.fillStyle = side ? 'rgba(248,238,214,.42)' : 'rgba(58,40,20,.50)';
        c.beginPath(); c.moveTo(gx, gy);
        c.quadraticCurveTo(mx2 + px2 * (o + (side ? -wd : wd)), my2 + py2 * (o + (side ? -wd : wd)), ex, ey);
        c.quadraticCurveTo(mx2 + px2 * o, my2 + py2 * o, gx, gy); c.fill();
      }
    }
    // greep: kneuzing in het midden
    g = c.createRadialGradient(gx, gy, 2, gx, gy, 34); g.addColorStop(0, 'rgba(60,42,20,.45)'); g.addColorStop(1, 'rgba(60,42,20,0)');
    c.fillStyle = g; c.beginPath(); c.arc(gx, gy, 34, 0, 7); c.fill();
    if ('filter' in c) c.filter = 'none';
    // zoom (omgeslagen rand) langs de buitenkant
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(80,60,34,.30)'; shape(.93); c.stroke();
    // linnen weefsel
    c.globalAlpha = .07; c.strokeStyle = '#4d3f2a'; c.lineWidth = 1;
    for (i = 0; i < CW; i += 3) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 25, CH); c.stroke(); }
    for (i = 0; i < CH; i += 3) { c.beginPath(); c.moveTo(0, i); c.lineTo(CW, i - 18); c.stroke(); }
    c.globalAlpha = 1;
    if (stained) {   // opgenomen vernis: amber-bruine vegen, vooral onderaan (de veegkant)
      if ('filter' in c) c.filter = 'blur(3px)';
      c.lineCap = 'round';
      for (i = 0; i < 26; i++) {
        var yy = 120 + r2() * 105, xx = 30 + r2() * 150;
        c.strokeStyle = 'rgba(' + (110 + (r2() * 40 | 0)) + ',' + (62 + (r2() * 22 | 0)) + ',16,' + (.18 + r2() * .3).toFixed(2) + ')';
        c.lineWidth = 5 + r2() * 12; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx + 60 + r2() * 110, yy + (r2() - .5) * 14); c.stroke();
      }
      if ('filter' in c) c.filter = 'none';
    }
    c.restore();
    shape(); c.strokeStyle = 'rgba(70,54,32,.5)'; c.lineWidth = 1.4; c.stroke();
    return cv;
  }

  /* ---------- schaar (oude kleermakersschaar), punten naar +x, scharnier in de oorsprong ---------- */
  function drawScissors(g, x, y, L, ang, open, vis) {
    g.save(); g.globalAlpha = vis; g.translate(x, y); g.rotate(ang);
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (var pass = 0; pass < 2; pass++) {
      if (pass === 0) { g.save(); g.translate(L * .03, L * .05); }
      for (var s = 1; s >= -1; s -= 2) {
        g.save(); g.rotate(s * open / 2);
        // lemmet
        g.beginPath(); g.moveTo(-L * .06, 0); g.lineTo(L, s * L * .004);
        g.quadraticCurveTo(L * .5, s * L * .085, -L * .06, s * L * .065); g.closePath();
        if (pass === 0) { g.fillStyle = 'rgba(0,0,0,.30)'; g.fill(); }
        else {
          var bg = g.createLinearGradient(0, 0, 0, s * L * .08);
          bg.addColorStop(0, '#eef0f0'); bg.addColorStop(.35, '#a9afb4'); bg.addColorStop(1, '#4e5358');
          g.fillStyle = bg; g.fill(); g.strokeStyle = 'rgba(25,28,32,.8)'; g.lineWidth = L * .008; g.stroke();
          g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = L * .007; g.beginPath(); g.moveTo(L * .02, s * L * .006); g.lineTo(L * .93, s * L * .006); g.stroke();
        }
        // steel en oog (aan de andere kant)
        var sx = -L * .05, sy = s * L * .03, ex = -L * .36, ey = -s * L * .12;
        g.strokeStyle = pass === 0 ? 'rgba(0,0,0,.30)' : '#2b2825'; g.lineWidth = L * .05;
        g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(-L * .2, -s * L * .02, ex, ey); g.stroke();
        g.lineWidth = L * .042; g.beginPath(); g.ellipse(-L * .49, -s * L * .17, L * .13, L * .085, s * .25, 0, 7); g.stroke();
        if (pass === 1) {
          g.strokeStyle = 'rgba(170,170,165,.6)'; g.lineWidth = L * .010;
          g.beginPath(); g.ellipse(-L * .49, -s * L * .17, L * .13, L * .085, s * .25, Math.PI * 1.1, Math.PI * 1.7); g.stroke();
        }
        g.restore();
      }
      if (pass === 0) g.restore();
    }
    g.fillStyle = '#b28a3a'; g.beginPath(); g.arc(0, 0, L * .036, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,235,170,.8)'; g.beginPath(); g.arc(-L * .01, -L * .01, L * .013, 0, 7); g.fill();
    g.restore();
  }

  (window.ANIMATIES = window.ANIMATIES || {})['022'] = window.TL_ANIM = {
    duur: 14000,
    ondertitels: [
      { van: 250, tot: 4150, c: 'Nacht? Nee hoor, donker vernis.', zin: 0 },
      { van: 4150, tot: 6550, c: 'Elk jaar een tikje bruiner.' },
      { van: 6700, tot: 9300, c: 'Te breed voor de zaal.', zin: 1 },
      { van: 9300, tot: 13300, c: 'Oplossing? Gewoon een stuk eraf.' }
    ],
    maak: function (box, img) {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var cv = document.createElement('canvas'), ov = document.createElement('canvas');
      var hadPos = box.style.position;
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      box.appendChild(cv); box.appendChild(ov);
      var og = ov.getContext('2d');
      var W = 0, H = 0, A = 1;
      var gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false }) ||
               cv.getContext('experimental-webgl', { preserveDrawingBuffer: false });
      function sizeCanvases() {
        W = Math.max(1, box.clientWidth); H = Math.max(1, box.clientHeight); A = W / H;
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        cv.style.cssText = 'position:absolute;left:0;top:0;width:' + W + 'px;height:' + H + 'px;display:block';
        ov.width = Math.round(W * dpr); ov.height = Math.round(H * dpr);
        ov.style.cssText = cv.style.cssText + ';pointer-events:none';
      }
      sizeCanvases();
      if (!gl) {
        var g2 = cv.getContext('2d');
        return {
          render: function () { if (box.clientWidth !== W || box.clientHeight !== H) sizeCanvases(); var s = Math.max(cv.width / img.width, cv.height / img.height); g2.drawImage(img, (cv.width - img.width * s) / 2, (cv.height - img.height * s) / 2, img.width * s, img.height * s); },
          destroy: function () { cv.remove(); ov.remove(); box.style.position = hadPos; }
        };
      }
      function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
      var pr = gl.createProgram(), vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
      gl.attachShader(pr, vs); gl.attachShader(pr, fs);
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(pr, 'p');
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      function tex(unit, src, mip) {
        var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
        else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        return t;
      }
      var ext = buildExt(img);
      var tE = tex(0, ext, true);
      var hTH = 860, tH = tex(1, bakeHall(Math.round(hTH * HWD / HHD), hTH), false);
      var clothA = bakeCloth(false), clothB = bakeCloth(true);
      var U = {};
      ['uExt', 'uHall', 'uRes', 'uCO', 'uCam', 'uRect', 'uA', 'uT', 'uR', 'uClean', 'uDark', 'uNat', 'uSun', 'uSunE', 'uLA', 'uE', 'uRed', 'uCS', 'uGlint', 'uShO', 'uSeg', 'uSegP'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      gl.uniform1i(U.uExt, 0); gl.uniform1i(U.uHall, 1);
      var seg = new Float32Array(NSEG * 4);
      for (var i = 0; i < NSEG; i++) { seg[i * 4] = PATH[i][0] * PA; seg[i * 4 + 1] = PATH[i][1]; seg[i * 4 + 2] = PATH[i + 1][0] * PA; seg[i * 4 + 3] = PATH[i + 1][1]; }
      gl.uniform4fv(U.uSeg, seg);
      var segp = new Float32Array(NSEG), cam = [0, 0, 1], rc = [0, 0, 0, 0], cp = [0, 0], cq = [0, 0];
      var FONT = 'Manrope, "Segoe UI", Roboto, Arial, sans-serif';

      function render(tMs) {
        if (box.clientWidth !== W || box.clientHeight !== H) sizeCanvases();
        var t = Math.max(0, +tMs || 0);
        camAt(t, cam);
        // bredere box dan 4:3: iets inzoomen zodat het schilderij de box blijft vullen
        var cx = cam[0], cy = cam[1], Vh = cam[2] * Math.min(1, .97 * PA / (.88 * A));
        var CS = canvasScale(t), CO = canvasOff(t);
        canvasRect(t, rc);
        var endK = sm(lin(t, 10900, 12100));
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform2f(U.uRes, cv.width, cv.height);
        gl.uniform3f(U.uCam, cx, cy, Vh);
        gl.uniform1f(U.uA, A);
        gl.uniform1f(U.uT, t / 1000);
        for (var i = 0; i < NSEG; i++) segp[i] = t < PT[i] ? 0 : segP(i, t);
        gl.uniform1fv(U.uSegP, segp);
        gl.uniform1f(U.uR, .205);
        gl.uniform1f(U.uClean, sm(lin(t, 2600, 3250)));
        gl.uniform1f(U.uDark, lerp(lin(t, 4250, 6300), sm(lin(t, 4250, 6300)), .5));
        gl.uniform1f(U.uNat, sm(lin(t, 6350, 7400)));
        gl.uniform1f(U.uSun, sm(lin(t, 900, 2900)));
        gl.uniform1f(U.uSunE, .5 * sm(lin(t, 11600, 12800)));
        gl.uniform1f(U.uLA, 1 + endK);
        gl.uniform1f(U.uE, endK);
        gl.uniform1f(U.uRed, sm(lin(t, 7700, 7900)) * (1 - sm(lin(t, 8950, 9450))) * (.72 + .28 * Math.sin((t - 7700) * .016)));
        gl.uniform1f(U.uCS, CS);
        gl.uniform2f(U.uCO, CO, 0);
        gl.uniform4f(U.uRect, rc[0], rc[1], rc[2], rc[3]);
        gl.uniform1f(U.uShO, Math.max(.004, lerp(.024, .006, settleK(t)) - .014 * pushK(t)));
        var gk = lin(t, 10950, 11800);
        gl.uniform1f(U.uGlint, gk > 0 && gk < 1 ? Math.sin(gk * Math.PI) : 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        /* ---------- overlay ---------- */
        var ow = ov.width, oh = ov.height, ppw = oh / Vh;
        var sx = function (X) { return ((X - cx) / (Vh * A) + .5) * ow; }, sy = function (Y) { return ((Y - cy) / Vh + .5) * oh; };
        var wx = function (u) { return (u * PA + CO - PA * .5) * CS + PA * .5; }, wy = function (v) { return (v - .5) * CS + .5; };
        og.setTransform(1, 0, 0, 1, 0, 0);
        og.clearRect(0, 0, ow, oh);
        // poetsdoek
        if (t < CLOTH_OUT) {
          var trail = 1 - lin(t, WIPE_END - 150, WIPE_END + 150);
          og.lineCap = 'round'; og.lineJoin = 'round';
          if (trail > 0) {   // natte amberkleurige veeg achter het doek
            clothAt(t, cq);
            for (var k = 1; k <= 12; k++) {
              clothAt(t - k * 24, cp);
              var f = 1 - k / 13;
              og.strokeStyle = 'rgba(150,92,28,' + (.16 * f * trail).toFixed(3) + ')';
              og.lineWidth = .17 * ppw * (.45 + .55 * f);
              og.beginPath(); og.moveTo(sx(cq[0]), sy(cq[1] + .03)); og.lineTo(sx(cp[0]), sy(cp[1] + .03)); og.stroke();
              cq[0] = cp[0]; cq[1] = cp[1];
            }
          }
          clothAt(t, cp); clothAt(t - 70, cq);
          var vx = (cp[0] - cq[0]) / .07, vy = (cp[1] - cq[1]) / .07;
          var sz = .46 * ppw, px = sx(cp[0]), py = sy(cp[1]);
          var sq = Math.sin(t * .03);
          og.save(); og.translate(px, py);
          og.save(); og.translate(sz * .07, sz * .11); og.scale(1, .76);
          var shg = og.createRadialGradient(0, 0, sz * .2, 0, 0, sz * .56);
          shg.addColorStop(0, 'rgba(0,0,0,.40)'); shg.addColorStop(1, 'rgba(0,0,0,0)');
          og.fillStyle = shg; og.beginPath(); og.arc(0, 0, sz * .56, 0, 7); og.fill(); og.restore();
          // naloop: het doek draait mee met de beweging en wordt in de bewegingsrichting uitgerekt
          og.rotate(-.18 + cl(vx * .10, -.32, .32) + cl(vy * .12, -.2, .2) + .10 * Math.sin(t * .011));
          var sp = Math.min(1, Math.sqrt(vx * vx + vy * vy) / 3);
          og.scale((1 + .05 * sq) * (1 + .10 * sp), (1 - .05 * sq) * (1 - .06 * sp));
          og.drawImage(clothA, -sz * .5, -sz * .42, sz, sz * .83);
          og.globalAlpha = .25 + .75 * lin(t, 100, 1500);
          og.drawImage(clothB, -sz * .5, -sz * .42, sz, sz * .83);
          og.restore();
        }
        // stofwolkjes waar het te brede doek tegen de pilasters botst
        var de = t - T_HIT;
        if (de > 0 && de < 1100) {
          var rr = rng(77);
          for (var sd = -1; sd <= 1; sd += 2) {
            var ex = sd < 0 ? wx(-EL) : wx(1 + ER);
            for (i = 0; i < 7; i++) {
              var vv = (i + .2 + .6 * rr()) / 7, spd = .06 + .08 * rr(), r0 = .022 + .016 * rr(), del = rr() * 120, lift = .02 + .04 * rr();
              var ee = (de - del) / 1000; if (ee <= 0 || ee > .95) continue;
              var kk = ee / .95, dist = spd * (1 - Math.exp(-ee * 5)) / 5 * 4;
              var dx = ex + sd * (i % 3 === 0 ? -.4 : 1) * (.002 + dist), dy = wy(lerp(.02, .98, vv)) - lift * kk;
              var rad = (r0 + .06 * Math.sqrt(kk)) * ppw, al = .5 * Math.pow(1 - kk, 1.4) * Math.min(1, ee * 20);
              var pg = og.createRadialGradient(sx(dx), sy(dy), 0, sx(dx), sy(dy), rad);
              pg.addColorStop(0, 'rgba(214,200,170,' + al.toFixed(3) + ')'); pg.addColorStop(.5, 'rgba(200,186,156,' + (al * .55).toFixed(3) + ')'); pg.addColorStop(1, 'rgba(200,186,156,0)');
              og.fillStyle = pg; og.beginPath(); og.arc(sx(dx), sy(dy), rad, 0, 7); og.fill();
            }
          }
        }
        // losgeknipte stroken: links valt weg, boven kantelt naar achteren (achter het doek), rechts en onder vallen recht naar beneden
        function strip(u0, v0, u1, v1, t0, mode) {
          if (t < t0) return;
          var tau = (t - t0) / 1000, dur = mode === 'L' ? .8 : mode === 'T' ? .85 : .62;
          if (tau >= dur) return;
          var X0 = wx(u0), X1 = wx(u1), Y0 = wy(v0), Y1 = wy(v1), w2 = (X1 - X0) / 2, h2 = (Y1 - Y0) / 2;
          var mx = (X0 + X1) / 2, my = (Y0 + Y1) / 2, an = 0, scx = 1, scy = 1, dark = .06, a = 1, kk;
          if (mode === 'L') {
            kk = sm(cl(tau / .65, 0, 1));
            mx -= .13 * tau; my += 1.25 * tau * tau; an = -.10 * tau - .40 * tau * tau;
            scx = 1 - .45 * kk; dark = .06 + .40 * kk; a = 1 - lin(tau, .42, .78);
          } else if (mode === 'T') {
            kk = sm(cl(tau / .45, 0, 1));
            scy = 1 - .62 * kk; scx = 1 - .15 * kk; dark = .06 + .5 * kk;
            my = Y1 - h2 * scy + .35 * Math.pow(Math.max(0, tau - .3), 2) * 2;
            a = 1 - lin(tau, .45, .85);
          } else {
            my += 1.1 * tau * tau; mx += (mode === 'R' ? .015 : -.01) * tau; an = (mode === 'R' ? .08 : -.03) * tau;
            dark = .06 + .2 * lin(tau, 0, .6); a = 1 - lin(tau, .18, .6);
          }
          if (a <= 0) return;
          var sxu = (u0 + EL) / ESU * ext.width, syv = (v0 + ET) / ESV * ext.height;
          var sw = (u1 - u0) / ESU * ext.width, shh = (v1 - v0) / ESV * ext.height;
          og.save();
          if (mode === 'T') {   // achter het doek: alleen tekenen waar het doek niet is
            og.beginPath(); og.rect(0, 0, ow, oh);
            og.rect(sx(wx(rc[0])), sy(wy(rc[1])), sx(wx(rc[2])) - sx(wx(rc[0])), sy(wy(rc[3])) - sy(wy(rc[1])));
            og.clip('evenodd');
          }
          og.globalAlpha = a;
          og.translate(sx(mx), sy(my)); og.rotate(an); og.scale(ppw * scx, ppw * scy);
          if (mode !== 'T') { og.fillStyle = 'rgba(0,0,0,.28)'; og.fillRect(-w2 + .008, -h2 + .012, 2 * w2, 2 * h2); }
          og.drawImage(ext, sxu, syv, sw, shh, -w2, -h2, 2 * w2, 2 * h2);
          og.fillStyle = 'rgba(15,8,2,' + cl(dark, 0, .7).toFixed(3) + ')'; og.fillRect(-w2, -h2, 2 * w2, 2 * h2);
          og.strokeStyle = 'rgba(235,220,190,.45)'; og.lineWidth = 1.2 / ppw; og.strokeRect(-w2, -h2, 2 * w2, 2 * h2);
          og.restore();
        }
        strip(0, -ET, 1 + ER, 0, T_T, 'T');
        strip(-EL, -ET, 0, 1 + EB, T_L, 'L');
        strip(1, 0, 1 + ER, 1 + EB, T_RB, 'R');
        strip(0, 1, 1, 1 + EB, T_RB + 40, 'B');
        // knip-lijnen (stippellijnen) en de snee achter de schaar
        var dl = lin(t, 8300, 8800);
        if (dl > 0) {
          og.lineCap = 'butt';
          var dash = .022 * ppw, gap = .014 * ppw;
          var line = function (u0, v0, u1, v1, until, k) {
            if (t >= until || k <= 0) return;
            var x0 = sx(wx(u0)), y0 = sy(wy(v0)), x1 = sx(wx(lerp(u0, u1, k))), y1 = sy(wy(lerp(v0, v1, k)));
            og.setLineDash([dash, gap]); og.lineDashOffset = -t * .02 * dash / 6;
            og.strokeStyle = 'rgba(20,10,4,.55)'; og.lineWidth = Math.max(3, .007 * ppw); og.beginPath(); og.moveTo(x0, y0); og.lineTo(x1, y1); og.stroke();
            og.strokeStyle = 'rgba(255,246,222,.95)'; og.lineWidth = Math.max(1.5, .0035 * ppw); og.beginPath(); og.moveTo(x0, y0); og.lineTo(x1, y1); og.stroke();
          };
          line(0, 1 + EB, 0, -ET, T_L, sm(dl));
          line(0, 0, 1 + ER, 0, T_T, sm(lin(t, 8400, 8900)));
          line(1, 0, 1, 1 + EB, T_RB, sm(lin(t, 8500, 9000)));
          line(0, 1, 1, 1, T_RB, sm(lin(t, 8550, 9050)));
          og.setLineDash([]);
        }
        var scs = scissorsAt(t);
        if (scs) {
          if (scs.cut) {   // de snee: donkere spleet achter de schaar
            og.lineCap = 'round';
            og.strokeStyle = 'rgba(12,6,2,.9)'; og.lineWidth = Math.max(2, .006 * ppw);
            og.beginPath();
            if (scs.cut === 1) { og.moveTo(sx(wx(0)), sy(wy(1 + EB))); og.lineTo(sx(wx(0)), sy(wy(scs.v))); }
            else { og.moveTo(sx(wx(0)), sy(wy(0))); og.lineTo(sx(wx(scs.u)), sy(wy(0))); }
            og.stroke();
          }
          var L = .36 * ppw;
          // het scharnier ligt een eindje achter de punt: de snee loopt tot de punt
          var tipBack = L * .55;
          var bx = sx(wx(scs.u)) - Math.cos(scs.ang) * tipBack, by = sy(wy(scs.v)) - Math.sin(scs.ang) * tipBack;
          drawScissors(og, bx, by, L, scs.ang, scs.open, scs.vis);
        }
        // jaartal linksboven: teller 1642 -> 1900 tijdens het donker worden, daarna een vers stempel 1715
        var stamp = t >= 6480, ya, yTxt, ysc = 1;
        if (!stamp) { ya = lin(t, 2650, 3050) * (1 - lin(t, 6300, 6460)); yTxt = String(Math.round(yearAt(t))); }
        else { ya = lin(t, 6480, 6540) * (1 - lin(t, 11700, 12300)); yTxt = '1715'; ysc = 1 + .35 * (1 - sm(lin(t, 6480, 6700))); }
        if (ya > 0) {
          var fsz = Math.round(oh * .07), cw = fsz * .62, bxp = oh * .035, byp = oh * .03;
          var bwid = cw * 4 + fsz * .5, bht = fsz * 1.15;
          og.save(); og.globalAlpha = ya;
          og.translate(bxp + bwid / 2, byp + bht / 2); og.scale(ysc, ysc); og.translate(-bwid / 2, -bht / 2);
          og.fillStyle = stamp ? 'rgba(70,16,8,.70)' : 'rgba(22,13,6,.62)';
          og.beginPath(); if (og.roundRect) og.roundRect(0, 0, bwid, bht, bht * .22); else og.rect(0, 0, bwid, bht); og.fill();
          var flash = stamp ? 1 - lin(t, 6540, 7100) : 0;
          og.strokeStyle = 'rgba(240,205,135,' + (.45 + .5 * flash).toFixed(3) + ')'; og.lineWidth = Math.max(1, oh * (.002 + .003 * flash)); og.stroke();
          og.font = '700 ' + fsz + 'px ' + FONT; og.textAlign = 'center'; og.textBaseline = 'alphabetic';
          og.fillStyle = '#f3dc9e';
          og.fillText(yTxt, bwid / 2, bht * .5 + fsz * .36);
          og.restore();
        }
      }
      return {
        render: render,
        destroy: function () {
          gl.deleteTexture(tE); gl.deleteTexture(tH);
          gl.deleteBuffer(buf); gl.deleteProgram(pr); gl.deleteShader(vs); gl.deleteShader(fs);
          var ext2 = gl.getExtension('WEBGL_lose_context'); if (ext2) ext2.loseContext();
          cv.remove(); ov.remove(); box.style.position = hadPos;
        }
      };
    }
  };
})();
