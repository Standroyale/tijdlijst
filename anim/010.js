/* Tijdlijst - animatie 010 "De ambassadeurs" (Holbein de Jonge, 1533)
   Het schilderij hangt aan een museummuur en leeft (het groene gordijn golft, de aardbol draait heen en weer).
   Beat 1: we zoomen in op de scheve vlek onderin; hij komt los van de vloer en zweeft, met een schaduw eronder.
   Beat 2: de camera stapt opzij: het hele schilderij (met dikke lijst) draait als een deur weg tegen de verlichte
   museummuur. Dan schuiven we langs het doek naar de vlek: vlak langs het doek kijkend wordt hij een schedel
   (anamorfose). Terug van voren rekt de schedel weer uit tot vlek; tot slot het hele schilderij, rustig levend.
   Eén WebGL-pass (raytrace van schilderij + lijst-blok + muur + vloer). render(t) is een pure functie van t. */
(function () {
  'use strict';
  var PH = 808 / 820;                     // hoogte schilderij (breedte = 1)
  var FW = .052;                          // lijstbreedte
  var FD = .040;                          // dikte van de lijst (van muur tot voorkant)
  var FY = -PH * .5 - .62;                // hoogte van de museumvloer

  /* ---------- helpers ---------- */
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lin(t, a, b) { return cl((t - a) / (b - a), 0, 1); }
  function sm(x) { return x * x * (3 - 2 * x); }
  function smr(x) { return x * x * x * (x * (x * 6 - 15) + 10); }
  function lerp(a, b, k) { return a + (b - a) * k; }

  /* ---------- de schedel (vlek): as van het linkeronder-uiteinde naar de punt rechtsboven ---------- */
  var SK0 = [225 / 820, 808 / 808], SK1 = [592 / 820, 624 / 808];
  var SKC = [(SK0[0] + SK1[0]) / 2, (SK0[1] + SK1[1]) / 2 - .002];
  // wereldrichtingen (x rechts, y omhoog, z naar de kijker)
  var AX = (function () { var x = SK1[0] - SK0[0], y = (SK0[1] - SK1[1]) * PH, l = Math.hypot(x, y); return [x / l, y / l, 0]; })();
  var BX = [-AX[1], AX[0], 0];            // loodrecht op de as, in het vlak (omhoog-links)
  // omtrek van de vlek (pixels van het origineel, 820x808)
  var SMEAR = [[192, 812], [206, 796], [236, 772], [276, 744], [318, 717], [358, 696], [398, 676], [438, 658], [478, 641],
    [518, 628], [556, 616], [584, 613], [600, 619], [598, 630], [586, 638], [560, 651], [522, 669], [482, 691],
    [442, 708], [402, 723], [362, 741], [322, 761], [284, 786], [262, 812]];
  // middelpunt van de schedel zoals je hem van opzij ziet (uv) - voor de lichtring
  var SKV = [SKC[0] + .026, SKC[1] - .023];

  /* ---------- camera-sleutels: [t, doel-u, doel-v, hoek (graden, naar de zijkant), rol, zichthoogte V, tan(halve fov), verschuiving-y] ---------- */
  var KEYS = [
    [0,     .500, .505,  0,   0,   1.12, .268, .000],
    [2500,  .488, .866,  0,   0,   .455, .262, .048],
    [4650,  .510, .872,  0,   0,   .405, .255, .052],
    [6050,  .520, .565, 52,  .10,  1.46, .268, .000],
    [6450,  .520, .570, 56,  .14,  1.38, .268, .000],
    [7700,  SKC[0], SKC[1], 79.5, 1, .180, .046, .085],
    [9900,  SKC[0], SKC[1], 80.2, 1, .168, .044, .085],
    [11000, .496, .866,  0,   0,   .440, .262, .050],
    [11400, .500, .862,  0,   0,   .425, .262, .050],
    [12700, .500, .505,  0,   0,   .960, .268, .000]
  ];
  // per segment het verloop
  function ease(i, k) {
    if (i === 0) return .25 * k + .75 * smr(k);
    if (i === 1 || i === 4 || i === 6 || i === 8) return k;   // rustige drift
    return smr(k);
  }
  function camParams(t) {
    var n = KEYS.length, a, b, k, i;
    if (t >= KEYS[n - 1][0]) {
      var L = KEYS[n - 1], e = (t - L[0]) / 1000;
      return [L[1], L[2], L[3], L[4], L[5] * (1 - .035 * sm(cl(e / 1.1, 0, 1))), L[6], L[7]];
    }
    for (i = 0; i < n - 1; i++) if (t < KEYS[i + 1][0]) break;
    a = KEYS[i]; b = KEYS[i + 1];
    var raw = (t - a[0]) / (b[0] - a[0]);
    k = ease(i, raw);
    var kp = k;
    if (i === 2) kp = smr(lin(raw, .04, 1));            // eerst iets uitzoomen, dan draaien
    if (i === 6) kp = smr(lin(raw, 0, .82));             // terug: hoek iets eerder los dan de zoom
    return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], kp), lerp(a[4], b[4], kp),
      Math.exp(lerp(Math.log(a[5]), Math.log(b[5]), k)), Math.exp(lerp(Math.log(a[6]), Math.log(b[6]), kp)), lerp(a[7], b[7], k)];
  }
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function camAt(t) {
    var p = camParams(t);
    var T = [p[0] - .5, (.5 - p[1]) * PH, 0];
    var ph = p[2] * Math.PI / 180, d = p[4] / (2 * p[5]);
    var dir = [Math.sin(ph) * AX[0], Math.sin(ph) * AX[1], Math.cos(ph)];
    var pos = [T[0] + dir[0] * d, T[1] + dir[1] * d, T[2] + dir[2] * d];
    var f = norm([T[0] - pos[0], T[1] - pos[1], T[2] - pos[2]]);
    var ur = norm([lerp(0, BX[0], p[3]), lerp(1, BX[1], p[3]), 0]);
    var du = dot(ur, f);
    var up = norm([ur[0] - du * f[0], ur[1] - du * f[1], ur[2] - du * f[2]]);
    var r = cross(f, up);
    return { pos: pos, f: f, r: r, u: up, fov: p[5], sh: p[6], d: d };
  }
  // wereldpunt -> schermcoördinaat s (zelfde ruimte als in de shader, na uShift)
  function project(c, uv) {
    var v = [uv[0] - .5 - c.pos[0], (.5 - uv[1]) * PH - c.pos[1], -c.pos[2]];
    var z = dot(v, c.f);
    return [dot(v, c.r) / z / (2 * c.fov), dot(v, c.u) / z / (2 * c.fov)];
  }

  /* ---------- tijdlijn van de effecten ---------- */
  function floatAmt(t) { return sm(lin(t, 650, 1700)) * (1 - sm(lin(t, 4450, 5400))); }
  function spotAmt(t) { return sm(lin(t, 300, 1500)) * (1 - sm(lin(t, 4700, 6000))) + .75 * sm(lin(t, 10250, 10950)) * (1 - sm(lin(t, 11350, 12400))); }
  function ahaAmt(t) { return sm(lin(t, 7250, 8000)) * (1 - sm(lin(t, 9850, 10600))); }
  function aliveAmt(t) { return .35 + .65 * sm(lin(t, 11400, 12900)); }

  /* ---------- shaders ---------- */
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform sampler2D uTex,uMask;',
    'uniform vec2 uRes,uShift;uniform vec3 uPos,uF,uR,uU;uniform float uFov,uT,uFl,uSpot,uAha,uFogD,uAlive;',
    'uniform vec4 uAx;',            // xy: as (uv-ruimte, eenheid), zw: loodrecht (uv-ruimte, naar rechtsonder)
    'uniform vec2 uSkc;',
    'uniform vec4 uRing;',          // xy: middelpunt (scherm), z/w: voortgang ring 1 en 2
    'const float PH=' + PH.toFixed(6) + ';const float FW=' + FW.toFixed(4) + ';const float FD=' + FD.toFixed(4) + ';const float FY=' + FY.toFixed(5) + ';',
    'float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){return .55*vn(p)+.3*vn(p*2.13+3.1)+.15*vn(p*4.7+7.7);}',
    'vec4 mk(vec2 uv){return texture2D(uMask,uv);}',
    'float spf(vec2 w){vec2 q=(w-vec2(-.02,.10))*vec2(.60,.50);return exp(-dot(q,q)*1.5);}',
    // ---- het levende schilderij ----
    'vec3 paint(vec2 uv){',
    ' float T=uT;',
    ' vec4 m0=mk(uv);',
    // gordijn golft (alleen waar groen gordijn is)
    ' float cu=m0.b;',
    ' float ph=uv.y*15.+T*1.25+1.6*sin(uv.x*6.5+T*.37);',
    ' vec2 duv=vec2((.0040+.0045*uAlive)*sin(ph)+.0016*sin(uv.y*41.+T*2.1),.0014*sin(uv.x*11.-T*.9))*cu;',
    ' vec2 q=uv+duv;',
    // aardbol draait heen en weer
    ' vec2 gc=vec2(.4537,.5978);vec2 gp=(q-gc)/vec2(.0405,.0412);float gr=length(gp);',
    ' if(gr<1.){',
    '  float sy=sqrt(max(1.-gp.y*gp.y,1e-4));float lo=asin(clamp(gp.x/sy,-1.,1.));',
    '  float lo2=clamp(lo-.42*sin(T*.85),-1.53,1.53);',
    '  vec2 gq=gc+vec2(sin(lo2)*sy,gp.y)*vec2(.0405,.0412);',
    '  float gw=smoothstep(1.,.86,gr)*smoothstep(.418,.432,q.x)*smoothstep(.012,.03,length((q-vec2(.478,.625))*vec2(1.,1.3)));',
    '  q=mix(q,gq,gw);',
    ' }',
    ' vec3 base=texture2D(uTex,q).rgb;',
    // schedel scherper op het aha-moment (lokaal contrast binnen het masker)
    ' if(uAha>.001){',
    '  float km=uAha*m0.r;',
    '  if(km>.001){vec3 sh=texture2D(uTex,q,-1.).rgb;vec3 bl=texture2D(uTex,q,2.2).rgb;',
    '   base=mix(base,clamp(sh+.85*(sh-bl),0.,1.),km);}',
    ' }',
    // licht glijdt over de plooien
    ' float fold=sin(ph+1.1);',
    ' base*=1.+(.08+.12*uAlive)*cu*fold*(.6+.4*sin(uv.x*3.-T*.6));',
    // ---- de zwevende vlek ----
    ' if(uFl>.001){',
    '  float al=dot(uv-uSkc,uAx.xy);',                           // positie langs de as
    '  float pd=dot(uv-uSkc,uAx.zw);',                           // loodrecht (negatief = boven de as)
    '  float lf=.20+.80*smoothstep(-.26,-.03,al);',                // links (bij de lijst) blijft hij laag
    '  float lift=uFl*lf*(.038+.009*sin(T*1.35));',
    '  float wob=uFl*lf*.0030*sin(al*18.-T*2.6);',
    '  vec2 off=vec2(0.,lift)+uAx.zw*(-wob);',                   // naar boven (v kleiner) + golving
    '  vec2 sp=uv+off;',
    '  vec4 ms=mk(sp);',
    // waar de vlek lag: vloer eronder (gespiegeld uit de buurt)
    '  vec2 fq=uv+uAx.zw*.050;fq.y=fq.y>.992?1.984-fq.y:fq.y;',
    '  vec3 fill=mix(texture2D(uTex,fq,1.5).rgb,texture2D(uTex,fq,3.5).rgb,.6);',
    '  base=mix(base,fill,smoothstep(.15,.75,m0.a)*smoothstep(0.,.25,uFl));',
    // schaduw op de vloer (blijft liggen; de vlek komt er los van)
    '  float shd=mk(uv-vec2(-.003,.009)).a;',
    '  float sb=(.80-.12*sin(T*1.35))*(.55+.45*lf);',
    '  base*=1.-.72*uFl*smoothstep(.05,.7,shd)*sb;',
    // zacht warm licht alleen aan de bovenkant
    '  float glow=smoothstep(.0,.8,ms.g)*(1.-ms.r)*smoothstep(.03,-.05,pd);',
    '  base+=vec3(1.,.80,.50)*glow*uFl*.07;',
    // de vlek zelf, met een randlicht op de bovenrand
    '  vec3 sc=texture2D(uTex,sp).rgb*(1.+.08*uFl);',
    '  float above=mk(sp-uAx.zw*.0075).r;',
    '  float rim=ms.r*(1.-above);',
    '  sc+=vec3(1.,.84,.56)*rim*.42*uFl;',
    '  float endf=mix(1.,smoothstep(1.,.958,sp.y),smoothstep(0.,.3,uFl));',  // linkeronder verdwijnt in zijn schaduw
    '  base=mix(base,sc,ms.r*endf);',
    ' }',
    ' return base;}',
    'void main(){',
    ' vec2 s=(gl_FragCoord.xy-.5*uRes)/uRes.y-uShift;',
    ' vec3 d=normalize(uF+(s.x*uR+s.y*uU)*2.*uFov);',
    ' vec3 voidc=mix(vec3(.040,.042,.040),vec3(.080,.074,.066),smoothstep(-.6,.6,s.y));',
    ' vec3 col=voidc;',
    ' float pk=2.*uFov/uRes.y;',
    ' if(d.z<-1e-5){',
    '  float gz=max(-d.z,.03);',
    // voorkant (schilderij + lijst) op z=0
    '  float h0=-uPos.z/d.z;vec2 w=(uPos+d*h0).xy;',
    '  float px=h0*pk/gz;',
    '  float ex=abs(w.x)-.5,ey=abs(w.y)-PH*.5;float e=max(ex,ey);',
    '  float covF=smoothstep(FW+px,FW-px,e);',
    '  if(covF<.999){',
    // achtergrond: muur op z=-FD, of de vloer
    '   float h1=(-FD-uPos.z)/d.z;vec3 P1=uPos+d*h1;vec2 w1=P1.xy;',
    '   vec3 bk;float hb=h1;',
    '   if(w1.y<FY&&d.y<-1e-5){',
    '    float hf=(FY-uPos.y)/d.y;vec3 Pf=uPos+d*hf;hb=hf;',
    '    vec2 fl=vec2(Pf.x,Pf.z+FD);',
    '    float pl=fract(fl.y/.11);float seam=smoothstep(.0,.05,pl)*smoothstep(1.,.95,pl);',
    '    vec3 wood=vec3(.17,.105,.060)*(.75+.45*fbm(vec2(fl.x*2.5+floor(fl.y/.11)*7.3,fl.y*40.)));',
    '    wood*=.55+.45*seam;',
    '    float lp=exp(-fl.x*fl.x*.9)*exp(-fl.y*1.4);',                 // licht dat op de vloer valt
    '    bk=wood*(.45+.9*lp);',
    '    bk+=vec3(.10,.08,.06)*exp(-fl.y*9.)*exp(-fl.x*fl.x*.6);',       // plint-reflectie
    '   }else{',
    '    float spot=spf(w1);',
    '    vec3 wall=vec3(.215,.192,.165)*(.78+.30*fbm(w1*5.5)+.07*vn(w1*85.));',
    '    wall*=.50+.95*spot;',
    '    float sd=max(abs(w1.x-.022)-.5-FW,abs(w1.y+.045)-PH*.5-FW);',  // slagschaduw van de lijst
    '    wall*=1.-.55*(1.-smoothstep(-.01,.085,sd));',
    '    float bb=smoothstep(FY+.075,FY+.068,w1.y);',                    // plint
    '    wall=mix(wall,vec3(.10,.085,.07)*(.6+.5*spot),bb);',
    '    bk=wall;',
    // zijkant van de lijst: de straal gaat voor langs de rand maar raakt de muur binnen de lijst
    '    float e1=max(abs(w1.x)-.5-FW,abs(w1.y)-PH*.5-FW);',
    '    float px1=h1*pk/gz;',
    '    float covS=smoothstep(px1,-px1,e1);',
    '    if(covS>0.){',
    '     bool xf=(abs(w.x)-.5)>(abs(w.y)-PH*.5);',
    '     float tS=xf?((sign(w.x)*(.5+FW)-uPos.x)/d.x):((sign(w.y)*(PH*.5+FW)-uPos.y)/d.y);',
    '     vec3 PS=uPos+d*tS;float dep=clamp(-PS.z/FD,0.,1.);',
    '     float along=xf?PS.y:PS.x;',
    '     vec3 sw=vec3(.12,.080,.048)*(.75+.5*fbm(vec2(along*60.,dep*3.)));',
    '     vec3 sg=vec3(.66,.50,.24)*(.7+.5*fbm(vec2(along*120.,1.)));',
    '     sw=mix(sw,sg,smoothstep(.22,.10,dep)+.35*smoothstep(.06,.0,abs(dep-.55)));',
    '     sw*=1.-.45*dep;',                                               // naar de muur toe donkerder
    '     float lit=xf?(w.x<0.?1.2:.85):(w.y>0.?1.35:.55);',
    '     sw*=lit*(.55+.7*spf(PS.xy));',
    '     bk=mix(bk,sw,covS);',
    '    }',
    '   }',
    '   bk=mix(bk,voidc,smoothstep(uFogD*1.3,uFogD*5.5,hb));',
    '   col=bk;',
    '  }',
    '  if(covF>0.){',
    '   float spot=spf(w);',
    '   vec3 fc=vec3(0.);',
    '   if(e>-px){',
    // lijst: donker hout met vergulde binnenrand en buitenrand
    '    float fe=e/FW;',
    '    vec3 fr=vec3(.080,.053,.034)*(.8+.4*fbm(w*80.));',
    '    float gold=smoothstep(.22,.12,fe)*smoothstep(-.02,.04,fe)+smoothstep(.80,.92,fe)*smoothstep(1.,.95,fe)+.30*exp(-pow((fe-.55)/.07,2.));',
    '    vec3 gcol=vec3(.64,.48,.22)*(.65+.55*fbm(w*140.));',
    '    float lit=ex>ey?(w.x<0.?1.15:.78):(w.y>0.?1.25:.62);',      // licht van linksboven
    '    fc=mix(fr,gcol,clamp(gold,0.,1.))*lit*(.6+.6*spot);',
    '   }',
    '   if(e<px){',
    '    vec2 uv=vec2(w.x+.5,.5-w.y/PH);',
    '    vec3 pc=paint(uv);',
    '    pc*=.84+.26*spot;',
    '    float inner=smoothstep(-.030,0.,e);pc*=1.-.35*inner;',   // schaduw van de lijst op het doek
    // licht op de vlek / schedel, rest dimmen
    '    vec4 mm=mk(uv);',
    '    float foc=smoothstep(.02,.5,mm.g);',
    '    pc*=1.-.48*uSpot*(1.-foc)-.50*uAha*(1.-foc);',
    '    pc*=1.+.10*uAha*foc;',
    '    fc=e>-px?mix(fc,pc,smoothstep(px,-px,e)):pc;',
    '   }',
    '   fc=mix(fc,voidc,smoothstep(uFogD*1.3,uFogD*5.5,h0));',
    '   col=mix(col,fc,covF);',
    '  }',
    ' }',
    // ping: twee dunne lichtringen rond de schedel op het aha-moment
    ' if(uRing.z>0.||uRing.w>0.){',
    '  float r=length(s-uRing.xy);',
    '  float k1=uRing.z,k2=uRing.w,ring=0.;',
    '  if(k1>0.&&k1<1.)ring+=exp(-pow((r-mix(.10,.62,k1))/(.010+.008*k1),2.))*pow(1.-k1,1.5);',
    '  if(k2>0.&&k2<1.)ring+=.7*exp(-pow((r-mix(.10,.62,k2))/(.008+.008*k2),2.))*pow(1.-k2,1.5);',
    '  col+=vec3(1.,.88,.62)*ring*.42;',
    ' }',
    // zachte schouder: geen uitgebeten wit
    ' vec3 hi=max(col-.78,0.);col=col-hi+hi/(1.+3.5*hi);',
    // vignet + korrel
    ' vec2 vq=gl_FragCoord.xy/uRes-.5;col*=1.-.30*dot(vq,vq)*1.6;',
    ' col+=(h21(gl_FragCoord.xy+floor(uT*24.)*17.13)-.5)*.020;',
    ' gl_FragColor=vec4(clamp(col,0.,1.),1.);',
    '}'
  ].join('\n');

  /* ---------- maskers ---------- */
  function buildMask(img) {
    var M = 512, cv = document.createElement('canvas'); cv.width = M; cv.height = M;
    var cx = cv.getContext('2d', { willReadFrequently: true });
    function blur(a, r, passes) {
      var b = new Float32Array(a.length), x, y, s, n = 2 * r + 1;
      for (var p = 0; p < passes; p++) {
        for (y = 0; y < M; y++) { s = 0; var row = y * M;
          for (x = -r; x <= r; x++) s += a[row + cl(x, 0, M - 1)];
          for (x = 0; x < M; x++) { b[row + x] = s / n; s += a[row + cl(x + r + 1, 0, M - 1)] - a[row + cl(x - r, 0, M - 1)]; } }
        for (x = 0; x < M; x++) { s = 0;
          for (y = -r; y <= r; y++) s += b[cl(y, 0, M - 1) * M + x];
          for (y = 0; y < M; y++) { a[y * M + x] = s / n; s += b[cl(y + r + 1, 0, M - 1) * M + x] - b[cl(y - r, 0, M - 1) * M + x]; } }
      }
      return a;
    }
    function poly(pts, pad) {
      cx.fillStyle = '#000'; cx.fillRect(0, 0, M, M);
      cx.fillStyle = '#fff'; cx.strokeStyle = '#fff'; cx.lineWidth = pad || 0; cx.lineJoin = 'round';
      cx.beginPath(); pts.forEach(function (q, i) { cx[i ? 'lineTo' : 'moveTo'](q[0] / 820 * M, q[1] / 808 * M); }); cx.closePath(); cx.fill();
      if (pad) cx.stroke();
      var d = cx.getImageData(0, 0, M, M).data, o = new Float32Array(M * M);
      for (var i = 0; i < o.length; i++) o[i] = d[i * 4] / 255;
      return o;
    }
    // kleurmasker iets ingekrompen (geen donkere vloerrand), met een zachte rand van ~2 px
    var sm1 = blur(poly(SMEAR, 0), 1, 2);
    var sm2 = blur(poly(SMEAR, 6), 9, 3);
    // gordijn: groene delen boven de vloer (uit de pixels van het schilderij)
    var cur = new Float32Array(M * M);
    try {
      cx.drawImage(img, 0, 0, M, M);
      var px = cx.getImageData(0, 0, M, M).data;
      for (var i = 0; i < M * M; i++) {
        var r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2], y = (i / M | 0) / M;
        var gg = (g - Math.max(r, b)) / 255;
        cur[i] = cl((gg - .015) / .05, 0, 1) * cl((.70 - y) / .05, 0, 1);
      }
      cur = blur(cur, 3, 2);
      for (i = 0; i < M * M; i++) cur[i] = cl(cur[i] * 1.6 - .15, 0, 1);
    } catch (err) { cur = new Float32Array(M * M); }
    var glb = blur(poly(SMEAR, 1), 4, 2);     // zachte versie voor de schaduw
    var A = new Uint8Array(M * M * 4);
    for (i = 0; i < M * M; i++) {
      A[i * 4] = cl((sm1[i] - .42) * 2.4, 0, 1) * 255; A[i * 4 + 1] = cl(sm2[i] * 1.5, 0, 1) * 255;
      A[i * 4 + 2] = cur[i] * 255; A[i * 4 + 3] = glb[i] * 255;
    }
    return { w: M, h: M, a: A };
  }

  (window.ANIMATIES = window.ANIMATIES || {})['010'] = window.TL_ANIM = {
    duur: 13800,
    ondertitels: [
      { van: 300, tot: 2750, c: 'Wat is die vlek onderin?', zin: 0 },
      { van: 2750, tot: 4600, c: 'Hij zweeft, en scheef ook nog' },
      { van: 4650, tot: 7650, c: 'Loop eens naar de zijkant', zin: 1 },
      { van: 7650, tot: 10400, c: 'Ineens: een schedel!' },
      { van: 10400, tot: 13750, c: 'Van voren: gewoon een vlek' }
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
      if (!gl) {   // noodgeval: stilstaand schilderij
        var g2 = cv.getContext('2d');
        return {
          render: function () {
            if (box.clientWidth !== W || box.clientHeight !== H) sizeCanvas();
            var s = Math.max(cv.width / img.width, cv.height / img.height);
            g2.drawImage(img, (cv.width - img.width * s) / 2, (cv.height - img.height * s) / 2, img.width * s, img.height * s);
          },
          destroy: function () { cv.remove(); box.style.position = hadPos; }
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

      var aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
      // schilderij naar 1024x1024 (POT -> mipmaps; nodig als je schuin langs het doek kijkt)
      var tc = document.createElement('canvas'); tc.width = 1024; tc.height = 1024;
      tc.getContext('2d').drawImage(img, 0, 0, 1024, 1024);
      var t0 = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t0);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, tc);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      gl.generateMipmap(gl.TEXTURE_2D);
      tc.width = tc.height = 1;
      var mk = buildMask(img);
      var t1 = gl.createTexture();
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mk.w, mk.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, mk.a);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      var U = {};
      ['uTex', 'uMask', 'uRes', 'uShift', 'uPos', 'uF', 'uR', 'uU', 'uFov', 'uT', 'uFl', 'uSpot', 'uAha', 'uFogD', 'uAlive', 'uAx', 'uSkc', 'uRing'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uMask, 1);
      // as in uv-ruimte (v omlaag); loodrecht = naar rechtsonder
      var axu = [SK1[0] - SK0[0], SK1[1] - SK0[1]], al = Math.hypot(axu[0], axu[1]); axu = [axu[0] / al, axu[1] / al];
      gl.uniform4f(U.uAx, axu[0], axu[1], -axu[1], axu[0]);
      gl.uniform2f(U.uSkc, SKC[0], SKC[1]);

      function render(tMs) {
        if (box.clientWidth !== W || box.clientHeight !== H) sizeCanvas();
        var t = Math.max(0, +tMs || 0);
        var c = camAt(t);
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform2f(U.uRes, cv.width, cv.height);
        gl.uniform2f(U.uShift, 0, c.sh);
        gl.uniform3f(U.uPos, c.pos[0], c.pos[1], c.pos[2]);
        gl.uniform3f(U.uF, c.f[0], c.f[1], c.f[2]);
        gl.uniform3f(U.uR, c.r[0], c.r[1], c.r[2]);
        gl.uniform3f(U.uU, c.u[0], c.u[1], c.u[2]);
        gl.uniform1f(U.uFov, c.fov);
        gl.uniform1f(U.uFogD, c.d);
        gl.uniform1f(U.uT, t / 1000);
        gl.uniform1f(U.uFl, floatAmt(t));
        gl.uniform1f(U.uSpot, spotAmt(t));
        gl.uniform1f(U.uAha, ahaAmt(t));
        gl.uniform1f(U.uAlive, aliveAmt(t));
        var rc = project(c, SKV);
        gl.uniform4f(U.uRing, rc[0], rc[1], t > 7550 && t < 8750 ? lin(t, 7550, 8650) : 0, t > 7820 && t < 9000 ? lin(t, 7820, 8900) : 0);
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
