/* Tijdlijst - animatie 028 "Meisje met de parel" (Johannes Vermeer, 1665)
   Beat 1 (zin 0): het meisje leeft (knippert, kijkt even naar het krijtje, hoofd en doek bewegen,
   licht ademt) en een krijtje tekent hulplijnen over haar gezicht: ovaal, middenlijn, oog-, neus-
   en mondlijn, maatstreepjes, een maatlat en een lichtpijl - een studie van een gezicht.
   Beat 2 (zin 1): we stappen terug, het doek hangt in het museum onder een spot met een bordje
   "Model: ???"; een kwast schildert haar gezicht weg, het krijtje zet er een vraagteken in.
   Dan duikt de camera naar de parel, die "nee nee" schudt. Het gezicht komt terug, ze knippert,
   en we eindigen rustig levend op het hele doek.
   render(t) is een pure functie van t. */
(function () {
  'use strict';
  var PA = 692 / 820;            // beeldverhouding schilderij (b/h)

  /* ---------- helpers ---------- */
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lin(t, a, b) { return cl((t - a) / (b - a), 0, 1); }
  function sm(x) { return x * x * (3 - 2 * x); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function bump(t, a, b, c, d) { return sm(lin(t, a, b)) * (1 - sm(lin(t, c, d))); }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- camera: [t, u, v, zoom, hold]  (zoom 1 = schilderijhoogte = kaderhoogte) ---------- */
  var CAM = [
    [0,     .405, .432, 2.62],
    [1100,  .414, .440, 2.10],
    [3000,  .421, .445, 1.96],
    [5250,  .430, .450, 1.85],
    [6450,  .270, .470, 1.25, 1],
    [8750,  .276, .470, 1.22, 1],
    [9750,  .575, .500, 2.25, 1],
    [10500, .555, .495, 2.05],
    [11950, .440, .488, .905]
  ];
  var CAMT = (function () {
    var n = CAM.length, T = [];
    for (var i = 0; i < n; i++) {
      if (i === n - 1 || CAM[i][4]) { T.push([0, 0, 0]); continue; }
      if (i === 0) { var b0 = CAM[1], d0 = b0[0] - CAM[0][0], f0 = 1.45; T.push([f0 * (b0[1] - CAM[0][1]) / d0, f0 * (b0[2] - CAM[0][2]) / d0, f0 * (Math.log(b0[3]) - Math.log(CAM[0][3])) / d0]); continue; }
      var a = CAM[i - 1], b = CAM[i + 1], dt = b[0] - a[0];
      T.push([(b[1] - a[1]) / dt, (b[2] - a[2]) / dt, (Math.log(b[3]) - Math.log(a[3])) / dt]);
    }
    return T;
  })();
  function camAt(t) {
    var n = CAM.length;
    if (t <= CAM[0][0]) return [CAM[0][1], CAM[0][2], CAM[0][3]];
    if (t >= CAM[n - 1][0]) { var L = CAM[n - 1], e = (t - L[0]) / 1000; return [L[1], L[2], L[3] * (1 + .006 * Math.sin(e * 1.2))]; }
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

  /* ---------- tijdlijn ---------- */
  function blinkAt(t) {              // 0 open .. 1 dicht
    var B = [520, 11080], k = 0;
    for (var i = 0; i < B.length; i++) {
      var s = B[i], x;
      if (t < s || t > s + 340) continue;
      x = t - s;
      k = Math.max(k, x < 110 ? sm(x / 110) : x < 160 ? 1 : 1 - sm((x - 160) / 180));
    }
    return k;
  }
  // kwast: 5 rijen heen en weer over het gezicht (rij-ruimte: v' = v - (u-.42)*.163)
  var ROW0 = 6780, RD = 225, NR = 5, RY0 = .312, RDY = .071;
  var RX0 = [.29, .28, .28, .29, .32], RX1 = [.57, .62, .68, .71, .67];
  function rowP(t, i) { var x = lin(t, ROW0 + i * RD, ROW0 + (i + 1) * RD); return x * .72 + sm(x) * .28; }
  function retAt(t) { return sm(lin(t, 10000, 11050)); }
  function goneVis(t) { return sm(lin(t, 6800, 7900)) * (1 - retAt(t)); }
  function studyAt(t) { return sm(lin(t, 900, 1700)) * (1 - sm(lin(t, 5500, 6500))); }
  function sweepAt(t) { return lin(t, 4700, 5700); }
  function headAt(t) { var s = t / 1000; return .011 * Math.sin(s * .62 + .4) + .005 * Math.sin(s * 1.37 + 2) + .016 * bump(t, 10950, 11350, 11900, 12700); }
  function dartAt(t) {                // irissen kijken even naar het krijtje, en aan het eind even opzij
    var a = bump(t, 880, 1180, 1900, 2300), b = bump(t, 11650, 11900, 12250, 12550);
    return [-.0045 * a + .0035 * b, -.0022 * a + .0006 * b];
  }
  function lensAt(t) { return .30 * bump(t, 9250, 9800, 10450, 10950); }
  function swingAt(t) {               // parel schudt "nee nee": [dx, dy] in p
    var env = bump(t, 9700, 9850, 10350, 10700), a = .5 * Math.sin((t - 9700) / 1000 * Math.PI * 2 * 1.55) * env;
    return [.034 * Math.sin(a), .034 * (1 - Math.cos(a))];
  }
  function pearlGlint(t) {
    var s = t / 1000;
    return .2 + .14 * Math.pow(.5 + .5 * Math.sin(s * 2.1 + .4), 6) +
      .95 * (1 - sm(lin(t, 0, 750))) + 1.25 * bump(t, 9300, 9700, 10250, 10800) + .55 * bump(t, 12150, 12400, 12550, 12850);
  }
  var Q = [8020, 8220, 8420];        // de drie vraagtekens op het bordje

  /* ---------- oriëntatiepunten (p-ruimte: x = u*PA, y = v) ---------- */
  function P(u, v) { return [u * PA, v]; }
  var EYE_L = P(.345, .377), CATCH = P(.341, .371), LIP = P(.383, .528);
  var PC = [.618, .546], HL = [.612, .539];    // parel: midden en glimlicht (uv)

  /* ---------- krijtlijnen: punten in p-ruimte, met tijdvenster en groep ---------- */
  function ellipsePts(c, rx, ry, rot, a0, a1, n) {
    var o = [], cr = Math.cos(rot), sr = Math.sin(rot);
    for (var i = 0; i <= n; i++) { var a = lerp(a0, a1, i / n), x = rx * Math.cos(a), y = ry * Math.sin(a); o.push([c[0] + x * cr - y * sr, c[1] + x * sr + y * cr]); }
    return o;
  }
  function linePts(a, b, n, sag, ext) {
    var dx = b[0] - a[0], dy = b[1] - a[1], e = ext === undefined ? .05 : ext;
    a = [a[0] - dx * e, a[1] - dy * e]; b = [b[0] + dx * e, b[1] + dy * e]; dx = b[0] - a[0]; dy = b[1] - a[1];
    var o = [], L = Math.sqrt(dx * dx + dy * dy), nx = -dy / L, ny = dx / L;
    for (var i = 0; i <= n; i++) { var f = i / n, s = Math.sin(f * Math.PI) * (sag || 0); o.push([a[0] + dx * f + nx * s, a[1] + dy * f + ny * s]); }
    return o;
  }
  function curvePts(ctrl, n) {     // Catmull-Rom door de punten
    var o = [];
    for (var i = 0; i < ctrl.length - 1; i++) {
      var p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
      for (var j = 0; j < n; j++) {
        var t = j / n, t2 = t * t, t3 = t2 * t, pt = [0, 0];
        for (var k = 0; k < 2; k++) pt[k] = .5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
        o.push(pt);
      }
    }
    o.push(ctrl[ctrl.length - 1]);
    return o;
  }
  var SL = .1935;                   // helling van de ooglijn (hoofd iets gekanteld)
  function onSlope(x0, y0, x) { return [x, y0 + (x - x0) * SL]; }
  var OVAL = { c: [.421 * PA, .447], rx: .101, ry: .152, rot: .19 };
  function buildStrokes() {
    var S = [];
    function add(pts, t0, t1, grp, w) { S.push({ p: pts, t0: t0, t1: t1, g: grp, w: w || 1 }); }
    // ovaal van het gezicht (iets voorbij de rondte: geschetst)
    add(ellipsePts(OVAL.c, OVAL.rx, OVAL.ry, OVAL.rot, -2.0, -2.0 + Math.PI * 2.1, 90), 1000, 1950, 'o', 1.2);
    // middenlijn (driekwart: buigt mee met het gezicht)
    add(curvePts([[.372, .282], [.347, .33], [.334, .385], [.327, .44], [.327, .49], [.333, .54], [.354, .60]], 8), 1950, 2450, 'a');
    // ooglijn, neuslijn, mondlijn (evenwijdig)
    add(linePts(onSlope(EYE_L[0], EYE_L[1], .232), onSlope(EYE_L[0], EYE_L[1], .47), 30, .004), 2450, 2850, 'a');
    add(linePts(onSlope(.3274, .482, .25), onSlope(.3274, .482, .45), 26, .003), 2850, 3150, 'a', .85);
    add(linePts(onSlope(.3274, .527, .262), onSlope(.3274, .527, .435), 24, .003), 3150, 3420, 'a', .85);
    // maatstreepjes op de ooglijn: binnen- en buitenhoek van elk oog (ooglengte meten)
    [.322 * PA, .367 * PA, .421 * PA, .492 * PA].forEach(function (x, i) {
      var y = EYE_L[1] + (x - EYE_L[0]) * SL, nx = -SL / Math.sqrt(1 + SL * SL), ny = 1 / Math.sqrt(1 + SL * SL), h = .016;
      add(linePts([x - nx * h, y - ny * h], [x + nx * h, y + ny * h], 4, 0, .1), 3480 + i * 120, 3560 + i * 120, 'a', .95);
    });
    // boogje: de ooglengte past tussen de ogen
    add(linePts([.367 * PA, EYE_L[1] + (.367 * PA - EYE_L[0]) * SL - .022], [.421 * PA, EYE_L[1] + (.421 * PA - EYE_L[0]) * SL - .022], 14, .008, 0), 3900, 4020, 'a', .85);
    // maatlat links van het gezicht met streepjes bij voorhoofd, ogen, neus, mond, kin
    var bx = .205;
    add(linePts([bx, .288], [bx, .596], 30, 0, .03), 4030, 4330, 'a', .95);
    [.288, .372, .482, .527, .596].forEach(function (y, i) {
      add(linePts([bx - .012, y], [bx + .016, y + .002], 4, 0, .12), 4330 + i * 55, 4400 + i * 55, 'a', .95);
    });
    // lichtpijl: het licht valt van linksboven op haar gezicht
    var sun = [.098, .205];
    add(ellipsePts(sun, .011, .011, 0, -1.2, -1.2 + Math.PI * 2.1, 18), 4560, 4680, 'a', 1);
    for (var ri = 0; ri < 7; ri++) { var ra = ri / 7 * Math.PI * 2 + .3; add(linePts([sun[0] + Math.cos(ra) * .017, sun[1] + Math.sin(ra) * .017], [sun[0] + Math.cos(ra) * .027, sun[1] + Math.sin(ra) * .027], 3, 0, 0), 4680 + ri * 12, 4700 + ri * 12, 'a', .85); }
    add(linePts([.124, .226], [.262, .312], 18, -.004, 0), 4790, 4980, 'a', 1);
    add(linePts([.262, .312], [.236, .309], 4, 0, 0), 4980, 5030, 'a', 1);
    add(linePts([.262, .312], [.249, .290], 4, 0, 0), 5030, 5080, 'a', 1);
    // vraagteken in het lege gezicht (beat 2)
    var qc = [.343, .372], r = .05, hook = [];
    for (var i = 0; i <= 34; i++) { var a = lerp(3.55, -.95, i / 34); hook.push([qc[0] + r * Math.cos(a), qc[1] - r * Math.sin(a) * 1.08]); }
    var hEnd = hook[hook.length - 1];
    var stem = curvePts([hEnd, [qc[0] + .012, qc[1] + .072], [qc[0] + .001, qc[1] + .094], [qc[0], qc[1] + .113]], 7);
    add(hook.concat(stem.slice(1)), 8000, 8650, 'q', 1.9);
    add(ellipsePts([qc[0] + .001, qc[1] + .152], .006, .006, 0, 0, Math.PI * 2.3, 14), 8700, 8820, 'q', 2.2);
    // lengtes, jitter en druk (eenmalig)
    var R = rng(1665);
    S.forEach(function (s) {
      var L = [0];
      for (var j = 1; j < s.p.length; j++) { var dx = s.p[j][0] - s.p[j - 1][0], dy = s.p[j][1] - s.p[j - 1][1]; L.push(L[j - 1] + Math.sqrt(dx * dx + dy * dy)); }
      s.L = L; s.len = L[L.length - 1];
      s.j = s.p.map(function () { return [(R() - .5) * .0014, (R() - .5) * .0014]; });
      var ph = R() * 6.28, fq = 40 + R() * 50;
      s.pw = L.map(function (l) {      // drukprofiel: dun begin, dun eind, licht wisselend
        var f = l / s.len;
        return (.4 + .6 * sm(Math.min(1, f / .1))) * (.35 + .65 * sm(Math.min(1, (1 - f) / .12))) * (.82 + .18 * Math.sin(l * fq + ph));
      });
    });
    S.lastA = 0; S.q0 = -1;
    S.forEach(function (s, i) { if (s.g === 'a') S.lastA = i; if (s.g === 'q' && S.q0 < 0) S.q0 = i; });
    S.q1 = S.length - 1;
    return S;
  }
  function headOf(s, f) {          // punt op fractie f van de lengte
    var d = f * s.len, L = s.L;
    for (var i = 1; i < L.length; i++) if (L[i] >= d) { var k = (d - L[i - 1]) / Math.max(1e-9, L[i] - L[i - 1]); return [lerp(s.p[i - 1][0], s.p[i][0], k), lerp(s.p[i - 1][1], s.p[i][1], k)]; }
    return s.p[s.p.length - 1];
  }

  /* ---------- shaders ---------- */
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform sampler2D uTex,uM;',
    'uniform vec2 uRes,uDart,uSwing;uniform vec4 uCam;',
    'uniform float uT,uBl,uStudy,uSweep,uSwA,uRet,uHead,uLens;',
    'uniform float uR[5],uX0[5],uX1[5];',
    'const float PA=' + PA.toFixed(5) + ';',
    'const vec2 PC=vec2(' + PC[0] + ',' + PC[1] + ');',
    'float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
    'float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}',
    // ooglid zakt: de huid boven het oog wordt omlaag uitgerekt
    'vec2 lid(vec2 uv,vec2 c,vec3 e,float k,inout float lash){',
    ' float dx=(uv.x-c.x)/e.x;if(abs(dx)>=1.||k<=0.)return uv;',
    ' float s=sqrt(1.-dx*dx);',
    ' float up=c.y-e.y*s,lo=c.y+e.z*s,top=up-.020*s-.002,yl=mix(up,lo,k);',
    ' lash=max(lash,exp(-pow((uv.y-yl)/.0024,2.))*s*smoothstep(0.,.35,k));',
    ' if(uv.y<top||uv.y>yl)return uv;',
    ' float f=(uv.y-top)/max(yl-top,1e-5);',
    ' return vec2(uv.x,top+f*(up-top));}',
    'vec2 iris(vec2 q,vec2 c){vec2 d=(q-c)*vec2(PA,1.);return q-uDart*exp(-dot(d,d)/.00012);}',
    'vec3 paint(vec2 uv){',
    ' float T=uT;',
    ' vec4 m=texture2D(uM,uv);',
    ' vec2 q=uv;',
    // doek van de tulband zwaait mee, onderaan het meest
    ' float tw=m.g*smoothstep(.22,.80,uv.y);',
    ' q.x+=tw*(.0125*sin(T*1.15+uv.y*4.)+.0035*sin(T*2.3+uv.y*11.+1.));',
    ' q.y+=tw*.0028*sin(T*1.6+uv.x*8.);',
    // ademhaling: schouder komt iets omhoog
    ' q.y+=.0032*(.5+.5*sin(T*1.45-1.2))*smoothstep(.6,1.,uv.y)*(1.-m.g);',
    // parel: zwaait en zwelt (lens)
    ' vec2 pd=(uv-PC)*vec2(PA,1.);pd.y*=pd.y>0.?1.3:1.;',
    ' float pw=1.-smoothstep(.026,.046,length(pd));',
    ' q-=uSwing*pw;',
    ' q=PC+(q-PC)/(1.+uLens*pw);',
    // hoofd draait heel licht (om de hals)
    ' float hm=1.-smoothstep(.82,1.18,length((uv-vec2(.48,.34))/vec2(.25,.30)));',
    ' float a=uHead*hm;vec2 piv=vec2(.50,.64);vec2 dq=(q-piv)*vec2(PA,1.);',
    ' dq=vec2(dq.x*cos(a)-dq.y*sin(a),dq.x*sin(a)+dq.y*cos(a));q=piv+dq/vec2(PA,1.);',
    ' q.x-=.004*uHead/.02*hm*smoothstep(.62,.3,uv.y);',
    // ogen kijken even opzij
    ' q=iris(q,vec2(.343,.374));q=iris(q,vec2(.459,.394));',
    // knipperen
    ' float lash=0.;',
    ' q=lid(q,vec2(.345,.377),vec3(.021,.0125,.0115),uBl,lash);',
    ' q=lid(q,vec2(.455,.395),vec3(.036,.0145,.0115),uBl,lash);',
    ' vec3 col=texture2D(uTex,q).rgb;',
    ' col*=1.-.55*lash;',
    ' float l=lum(col);',
    // licht ademt (van links, zoals in het schilderij)
    ' float side=smoothstep(.75,.25,uv.x);',
    ' col*=1.+(.065*sin(T*1.1)+.03)*smoothstep(.2,.75,l)*(.3+.7*side);',
    // studie: rest van het doek iets terug, gezicht in het licht
    ' float fz=m.r;',
    ' vec3 grey=vec3(l)*vec3(1.04,.98,.9);',
    ' col=mix(col,mix(col,grey,.35)*.78,uStudy*(1.-.85*fz));',
    // lichtbaan van links naar rechts over het gezicht
    ' float band=exp(-pow((uv.x+(uv.y-.4)*.55-mix(.18,.78,uSweep))/.07,2.));',
    ' col+=vec3(1.,.9,.72)*band*uSwA*.20*smoothstep(.18,.7,l);',
    // gezicht wordt overgeschilderd (de parel blijft)
    ' vec4 m2=texture2D(uM,q);',
    ' float face=m2.r*(1.-m2.b);',
    ' if(face>.002&&uR[0]>0.&&uRet<1.){',
    '  vec2 sp=vec2(uv.x,uv.y-(uv.x-.42)*.163);',
    '  float br=vn(vec2(sp.x*5.,sp.y*210.));',
    '  float cov=0.,wet=0.;',
    '  for(int i=0;i<5;i++){',
    '   float p=uR[i];if(p<=0.)continue;',
    '   float fi=float(i);',
    '   float yc=' + RY0 + '+fi*' + RDY + ';',
    '   float dy=(sp.y-yc)/.047;',
    '   float rag=vn(vec2(sp.x*11.,fi*5.3))-.5;',
    '   float sd=1.-smoothstep(.78,1.08,abs(dy)+.22*rag+.08*(br-.5));',
    '   bool ltr=mod(fi,2.)<.5;',
    '   float hx=ltr?mix(uX0[i]-.03,uX1[i]+.03,p):mix(uX1[i]+.03,uX0[i]-.03,p);',
    '   float d=(ltr?sp.x-hx:hx-sp.x)+.012*dy*dy+.006*(br-.5);',
    '   float c=smoothstep(.006,-.008,d)*sd;',
    '   cov=max(cov,c);',
    '   wet=max(wet,c*exp(d/.045)*step(p,.999));',
    '  }',
    '  float rn=vn(uv*6.+11.)*.65+vn(uv*15.+3.)*.35;',
    '  float thr=clamp((uv.x+(uv.y-.45)*.35-.28)/.42,0.,1.)*.62+rn*.38;',
    '  float back=smoothstep(thr-.24,thr+.24,uRet*1.5-.25);',
    '  cov*=1.-back;',
    '  vec3 fill=texture2D(uTex,vec2(.075+(uv.x-.3)*.2,uv.y),4.).rgb*.9;',
    '  fill*=.9+.2*br;',
    '  vec3 smear=texture2D(uTex,q,3.5).rgb;',
    '  fill=mix(fill,mix(fill,smear*.85,.6),wet);',
    '  fill+=vec3(.9,.8,.6)*.05*wet*smoothstep(.55,.8,br);',
    '  col=mix(col,fill,face*cov);',
    ' }',
    ' return col;}',
    // museummuur onder een spot + vergulde lijst
    'float boxD(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;return length(max(d,0.))+min(max(d.x,d.y),0.);}',
    'float spotL(vec2 p){',
    ' float sx=p.x-PA*.5;float w=.48+.32*max(p.y+.35,0.);float r=abs(sx)/w;',
    ' float cone=(1.-smoothstep(.86,1.02,r))*(.55+.45*exp(-r*r*2.2));',
    ' float pool=exp(-pow(sx/.55,2.)-pow((p.y+.08)/.22,2.));',
    ' return (cone*(1.-.55*smoothstep(-.1,1.25,p.y))+.45*pool)*smoothstep(-.9,-.3,p.y);}',
    'vec3 wall(vec2 p,float dO){',
    ' float F=.044;',
    ' vec2 c=vec2(PA*.5,.5);',
    ' float sp=spotL(p);',
    ' if(dO<F){',
    '  vec2 d=p-c;vec2 h=vec2(PA*.5,.5);',
    '  float pr=dO/F;',                              // 0 binnenrand .. 1 buitenrand
    '  vec2 aa=abs(d)-h;bool vert=aa.x>aa.y;',
    '  float along=vert?p.y:p.x;',
    '  vec3 gold=vec3(.66,.47,.20);',
    '  float tz=clamp((pr-.40)/.52,0.,1.);float n=tz*2.-1.;',  // bolle rand: -1 binnen .. 1 buiten
    '  float lit=vert?(.34+.30*(1.-n*n)+(d.x<0.?.08:0.)):(d.y<0.?.55+.45*n:.42-.3*n);',
    '  lit*=step(.40,pr)*step(pr,.93);',
    '  float rip=.5+.5*sin((dO+.0008*sin(along*240.))*1600.);',
    '  float slip=step(pr,.16);',
    '  float flt=step(.16,pr)*step(pr,.40);',
    '  vec3 fc=gold*(.10+.75*lit)+vec3(1.,.88,.6)*pow(max(lit,0.),7.)*.9;',
    '  fc+=gold*flt*(.28+.18*rip);',
    '  fc+=gold*slip*(.18+.35*pr/.16);',
    '  fc*=1.-.65*step(.93,pr);',
    '  fc*=.35+.95*sp;',
    '  fc*=.9+.2*vn(vec2(along*90.,pr*4.));',
    '  return fc;}',
    ' vec3 b=vec3(.050,.060,.060);',
    ' float n=vn(p*13.)*.45+vn(p*41.+2.)*.33+vn(p*150.+5.)*.22;',
    ' b*=.86+.24*n;',
    ' b+=vec3(.44,.36,.25)*sp*(.85+.25*n);',
    ' float sh=boxD(p,c+vec2(.006,.032),vec2(PA*.5,.5)+F);',
    ' b*=1.-.6*(1.-smoothstep(-.01,.055,sh));',
    ' return b;}',
    'void main(){',
    ' vec2 s=vec2(gl_FragCoord.x/uRes.x,1.-gl_FragCoord.y/uRes.y);',
    ' vec2 p=uCam.xy+(s-.5)*uCam.zw;',
    ' vec2 uv=vec2(p.x/PA,p.y);',
    ' float dO=boxD(p,vec2(PA*.5,.5),vec2(PA*.5,.5));',
    ' float px=uCam.w/uRes.y;',
    ' vec3 col=vec3(0.);',
    ' if(dO<px)col=paint(clamp(uv,0.,1.));',
    ' if(dO>-px){vec3 w=wall(p,max(dO,0.));col=mix(col,w,smoothstep(-px,px,dO));}',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');

  /* ---------- maskers (uv-ruimte) ---------- */
  var FACE = [[.318, .312], [.34, .297], [.40, .293], [.45, .301], [.49, .313], [.52, .336], [.55, .37], [.58, .41], [.61, .445], [.64, .466], [.67, .50], [.685, .552], [.64, .576], [.60, .586], [.56, .60], [.505, .624], [.48, .642], [.462, .612], [.452, .592], [.42, .598], [.385, .594], [.355, .58], [.33, .558], [.315, .53], [.305, .50], [.30, .46], [.298, .42], [.298, .38], [.302, .34]];
  var TASSEL = [[.725, .19], [.79, .17], [.83, .28], [.862, .40], [.90, .52], [.928, .62], [.935, .72], [.915, .795], [.80, .805], [.758, .78], [.748, .66], [.742, .55], [.734, .42], [.724, .30]];
  function buildMasks() {
    var MW = 512, MH = Math.round(512 / PA);
    var cv = document.createElement('canvas'); cv.width = MW; cv.height = MH;
    var cx = cv.getContext('2d', { willReadFrequently: true });
    function poly(p) { cx.beginPath(); p.forEach(function (q, i) { cx[i ? 'lineTo' : 'moveTo'](q[0] * MW, q[1] * MH); }); cx.closePath(); cx.fill(); }
    function shape(f) { cx.fillStyle = '#000'; cx.fillRect(0, 0, MW, MH); cx.fillStyle = '#fff'; f(); var d = cx.getImageData(0, 0, MW, MH).data, o = new Float32Array(MW * MH); for (var i = 0; i < o.length; i++) o[i] = d[i * 4] / 255; return o; }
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
    var face = blur(shape(function () { poly(FACE); }), 2, 2);
    var tas = blur(shape(function () { poly(TASSEL); }), 7, 2);
    var prl = blur(shape(function () { cx.beginPath(); cx.ellipse(.618 * MW, .547 * MH, .022 * MW, .026 * MH, 0, 0, 7); cx.fill(); }), 2, 2);
    var A = new Uint8Array(MW * MH * 4);
    for (var i = 0; i < MW * MH; i++) { A[i * 4] = face[i] * 255; A[i * 4 + 1] = tas[i] * 255; A[i * 4 + 2] = prl[i] * 255; A[i * 4 + 3] = 255; }
    return { w: MW, h: MH, a: A };
  }

  /* ---------- krijtje (overlay, px-ruimte) ---------- */
  function drawChalk(g, x, y, L, ang, vis, lift, t) {
    g.save(); g.globalAlpha = vis; g.translate(x, y);
    if (lift < .3) {                  // krijtstof rond de punt (vast patroon per 70 ms, dus puur in t)
      var r = rng(1000 + Math.floor(t / 70));
      g.fillStyle = 'rgba(250,244,228,.55)';
      for (var i = 0; i < 7; i++) { var a = r() * 6.28, d = (2 + r() * 7) * L / 60; g.fillRect(Math.cos(a) * d, Math.sin(a) * d, L * .012 + r() * L * .012, L * .012); }
    }
    g.rotate(ang);
    var w = L * .19;
    var sx = L * .56 + lift * L * .1, sy = w * 1.2 + lift * L * .14;       // zachte schaduw op het doek
    g.save(); g.translate(sx, sy); g.scale(1, .16);
    var sg = g.createRadialGradient(0, 0, 0, 0, 0, L * .55);
    sg.addColorStop(0, 'rgba(10,6,3,' + (.22 * (1 - .5 * lift)).toFixed(3) + ')'); sg.addColorStop(1, 'rgba(10,6,3,0)');
    g.fillStyle = sg; g.beginPath(); g.arc(0, 0, L * .55, 0, 7); g.fill(); g.restore();
    function body() {
      g.beginPath(); g.moveTo(L * .07, -w * .38); g.lineTo(L, -w * .5); g.lineTo(L, w * .5); g.lineTo(L * .07, w * .38);
      g.quadraticCurveTo(-L * .02, w * .1, 0, 0); g.quadraticCurveTo(-L * .005, -w * .3, L * .07, -w * .38); g.closePath();
    }
    body();
    var gr = g.createLinearGradient(0, -w * .5, 0, w * .5);
    gr.addColorStop(0, '#fbf8ef'); gr.addColorStop(.3, '#fffef9'); gr.addColorStop(.65, '#e2dccb'); gr.addColorStop(1, '#9d947f');
    g.fillStyle = gr; g.fill();
    g.save(); body(); g.clip();
    var R = rng(28);
    for (var j = 0; j < 22; j++) { g.fillStyle = 'rgba(' + (R() < .5 ? '140,128,108' : '255,255,255') + ',' + (.15 + R() * .25).toFixed(2) + ')'; g.fillRect(L * (.1 + R() * .85), w * (R() - .5), L * (.02 + R() * .05), w * .06); }
    g.restore();
    g.strokeStyle = 'rgba(70,58,44,.45)'; g.lineWidth = Math.max(.7, L * .012); body(); g.stroke();
    g.beginPath(); g.ellipse(L, 0, w * .16, w * .5, 0, 0, 7); g.fillStyle = '#d4ccb8'; g.fill(); g.stroke();
    g.restore();
  }

  /* ---------- platte kwast (overlay, px-ruimte): punt op (x,y), bh = breedte van de haren ---------- */
  function drawBrush(g, x, y, bh, dir, vis, lift, wob) {
    var bl = bh * .7, fl = bh * .62, hl = bh * 3.1;
    function shape() {             // silhouet in lokale ruimte (steel naar -y)
      g.beginPath(); g.moveTo(-bh * .5, 0); g.quadraticCurveTo(0, bh * .07, bh * .5, 0);
      g.lineTo(bh * .41, -bl); g.lineTo(bh * .38, -bl - fl); g.lineTo(bh * .17, -bl - fl * 1.15);
      g.quadraticCurveTo(bh * .22, -bl - fl - hl * .5, bh * .1, -bl - fl - hl); g.arc(0, -bl - fl - hl, bh * .1, 0, Math.PI, true);
      g.quadraticCurveTo(-bh * .22, -bl - fl - hl * .5, -bh * .17, -bl - fl * 1.15);
      g.lineTo(-bh * .38, -bl - fl); g.lineTo(-bh * .41, -bl); g.closePath();
    }
    g.save(); g.globalAlpha = vis; g.translate(x, y); g.rotate(dir * .62 + wob);
    // schaduw op het doek
    var so = bh * (.16 + .4 * lift);
    g.save(); g.translate(so * .5, so); g.globalAlpha = vis * (.32 - .16 * lift); g.fillStyle = '#040302'; shape(); g.fill(); g.restore();
    // haren: punt nat en donker, naar de huls toe licht
    g.beginPath(); g.moveTo(-bh * .5, 0); g.quadraticCurveTo(0, bh * .07, bh * .5, 0); g.lineTo(bh * .41, -bl); g.lineTo(-bh * .41, -bl); g.closePath();
    var hg = g.createLinearGradient(0, 0, 0, -bl);
    hg.addColorStop(0, '#120f0b'); hg.addColorStop(.45, '#2b2219'); hg.addColorStop(.8, '#8c7250'); hg.addColorStop(1, '#b89a6e');
    g.fillStyle = hg; g.fill();
    g.lineWidth = Math.max(.6, bh * .018);
    for (var i = 1; i < 9; i++) {
      var f = i / 9 - .5;
      g.strokeStyle = i % 2 ? 'rgba(20,14,8,.45)' : 'rgba(225,200,160,.28)';
      g.beginPath(); g.moveTo(f * bh * .98, bh * .02); g.lineTo(f * bh * .8, -bl); g.stroke();
    }
    g.fillStyle = 'rgba(255,245,225,.18)'; g.fillRect(-bh * .46, -bh * .07, bh * .92, bh * .035);   // natte glans
    // huls (metaal)
    g.beginPath(); g.moveTo(-bh * .41, -bl); g.lineTo(bh * .41, -bl); g.lineTo(bh * .38, -bl - fl); g.lineTo(bh * .17, -bl - fl * 1.15); g.lineTo(-bh * .17, -bl - fl * 1.15); g.lineTo(-bh * .38, -bl - fl); g.closePath();
    var mg = g.createLinearGradient(-bh * .41, 0, bh * .41, 0);
    mg.addColorStop(0, '#4d4a44'); mg.addColorStop(.3, '#f2efe6'); mg.addColorStop(.55, '#b1ab9e'); mg.addColorStop(1, '#3e3b36');
    g.fillStyle = mg; g.fill();
    g.strokeStyle = 'rgba(40,36,30,.55)'; g.lineWidth = Math.max(.6, bh * .025);
    for (var c = 0; c < 2; c++) { var yy = -bl - fl * (.55 + c * .14); g.beginPath(); g.moveTo(-bh * .39, yy); g.lineTo(bh * .39, yy); g.stroke(); }
    // steel (rood gelakt, iets bol)
    g.beginPath(); g.moveTo(bh * .17, -bl - fl * 1.15); g.quadraticCurveTo(bh * .22, -bl - fl - hl * .5, bh * .1, -bl - fl - hl); g.arc(0, -bl - fl - hl, bh * .1, 0, Math.PI, true);
    g.quadraticCurveTo(-bh * .22, -bl - fl - hl * .5, -bh * .17, -bl - fl * 1.15); g.closePath();
    var sg = g.createLinearGradient(-bh * .2, 0, bh * .2, 0);
    sg.addColorStop(0, '#33100a'); sg.addColorStop(.28, '#8e3324'); sg.addColorStop(.42, '#d98a70'); sg.addColorStop(.6, '#7a2a1c'); sg.addColorStop(1, '#260904');
    g.fillStyle = sg; g.fill();
    g.restore();
  }

  (window.ANIMATIES = window.ANIMATIES || {})['028'] = window.TL_ANIM = {
    duur: 13000,
    ondertitels: [
      { van: 100, tot: 3300, c: 'Dit is geen echt portret', zin: 0 },
      { van: 3300, tot: 6550, c: 'Gewoon een studie van een gezicht' },
      { van: 6700, tot: 9150, c: 'Wie was zij? Geen idee.', zin: 1 },
      { van: 9150, tot: 12950, c: 'Zelfs de parel zegt niks' }
    ],
    maak: function (box, img) {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var cv = document.createElement('canvas'), ov = document.createElement('canvas');
      var hadPos = box.style.position;
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      box.appendChild(cv); box.appendChild(ov);
      var og = ov.getContext('2d');
      var W = 0, H = 0, A = 4 / 3;
      var gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false }) ||
               cv.getContext('experimental-webgl', { preserveDrawingBuffer: false });
      function sizeCanvases() {
        W = Math.max(1, box.clientWidth); H = Math.max(1, box.clientHeight); A = W / H;
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        cv.style.cssText = 'position:absolute;left:0;top:0;width:' + W + 'px;height:' + H + 'px;display:block';
        ov.width = cv.width; ov.height = cv.height;
        ov.style.cssText = cv.style.cssText + ';pointer-events:none';
      }
      sizeCanvases();
      if (!gl) {                         // noodpad: stil schilderij op een vage vulling van zichzelf
        var g2 = cv.getContext('2d'), bl = document.createElement('canvas');
        bl.width = 24; bl.height = 18; bl.getContext('2d').drawImage(img, 0, img.height * .1, img.width, img.width * .75, 0, 0, 24, 18);
        return {
          render: function () {
            if (box.clientWidth !== W || box.clientHeight !== H) sizeCanvases();
            g2.imageSmoothingEnabled = true; g2.drawImage(bl, 0, 0, cv.width, cv.height);
            g2.fillStyle = 'rgba(0,0,0,.35)'; g2.fillRect(0, 0, cv.width, cv.height);
            var s = Math.min(cv.width / img.width, cv.height / img.height);
            g2.drawImage(img, (cv.width - img.width * s) / 2, (cv.height - img.height * s) / 2, img.width * s, img.height * s);
          },
          destroy: function () { cv.remove(); ov.remove(); box.style.position = hadPos; }
        };
      }
      function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
      var pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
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
      ['uTex', 'uM', 'uRes', 'uCam', 'uT', 'uBl', 'uStudy', 'uSweep', 'uSwA', 'uRet', 'uHead', 'uLens', 'uDart', 'uSwing', 'uR', 'uX0', 'uX1'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uM, 1);
      gl.uniform1fv(U.uX0, new Float32Array(RX0)); gl.uniform1fv(U.uX1, new Float32Array(RX1));
      var RB = new Float32Array(NR);
      var STR = buildStrokes();
      // krijtkorrel: patroon met gaatjes, vast aan het schilderij
      var gc = document.createElement('canvas'); gc.width = gc.height = 64;
      (function () {
        var gx = gc.getContext('2d'), id = gx.createImageData(64, 64), R = rng(77);
        for (var i = 0; i < 64 * 64; i++) {
          var v = R(), a = v < .16 ? 30 + R() * 50 : v < .3 ? 140 : 205 + R() * 50, w = 238 + R() * 17;
          id.data[i * 4] = w; id.data[i * 4 + 1] = w - 8; id.data[i * 4 + 2] = w - 30; id.data[i * 4 + 3] = a;
        }
        gx.putImageData(id, 0, 0);
      })();
      var grain = og.createPattern(gc, 'repeat');
      var PX = new Float32Array(512), PY = new Float32Array(512), PWb = new Float32Array(512);

      // ---- krijtlijnen tekenen (px, met oorsprong op het schilderij zodat de korrel meebeweegt) ----
      function groupAlpha(g, t) {
        if (g === 'a') return 1 - sm(lin(t, 5600, 6400));
        if (g === 'o') return lerp(1, .6, sm(lin(t, 5600, 6400))) * (1 + .4 * sm(lin(t, 7500, 8200))) * (1 - sm(lin(t, 9950, 10600)));
        return 1 - sm(lin(t, 9950, 10600));
      }
      function drawStrokes(t, k, ox, oy) {
        var sc = ov.height / 480;
        og.setTransform(1, 0, 0, 1, ox, oy);
        og.lineCap = 'round'; og.lineJoin = 'round';
        for (var si = 0; si < STR.length; si++) {
          var s = STR[si];
          if (t < s.t0) continue;
          var ga = Math.min(1, groupAlpha(s.g, t)); if (ga <= .003) continue;
          var f = lin(t, s.t0, s.t1); f = f < 1 ? 1 - (1 - f) * (1 - f) * .3 - .7 * (1 - f) : 1;   // licht afremmend
          var d = f * s.len, L = s.L, n = 1, fr = 1;
          if (d <= 0) continue;
          while (n < L.length - 1 && L[n] < d) n++;
          fr = cl((d - L[n - 1]) / Math.max(1e-9, L[n] - L[n - 1]), 0, 1);
          var hw = 1.55 * sc * s.w * (1 + .25 * sm(lin(k / sc, 600, 1300)));
          for (var i = 0; i <= n; i++) {
            var x = s.p[i][0] + s.j[i][0], y = s.p[i][1] + s.j[i][1], w = s.pw[i];
            if (i === n && fr < 1) { x = lerp(s.p[i - 1][0] + s.j[i - 1][0], x, fr); y = lerp(s.p[i - 1][1] + s.j[i - 1][1], y, fr); w = lerp(s.pw[i - 1], w, fr); }
            PX[i] = x * k; PY[i] = y * k; PWb[i] = w * hw;
          }
          // donkere rand voor contrast
          og.globalAlpha = .26 * ga; og.strokeStyle = '#1a120a'; og.lineWidth = hw * 1.8 + 2 * sc;
          og.beginPath(); og.moveTo(PX[0] + .7 * sc, PY[0] + .9 * sc);
          for (i = 1; i <= n; i++) og.lineTo(PX[i] + .7 * sc, PY[i] + .9 * sc);
          og.stroke();
          // krijtlijf: veelhoek met wisselende dikte, gevuld met korrel
          og.beginPath();
          for (i = 0; i <= n; i++) {
            var a = Math.max(0, i - 1), b = Math.min(n, i + 1), dx = PX[b] - PX[a], dy = PY[b] - PY[a], dl = Math.sqrt(dx * dx + dy * dy) || 1;
            og[i ? 'lineTo' : 'moveTo'](PX[i] - dy / dl * PWb[i], PY[i] + dx / dl * PWb[i]);
          }
          for (i = n; i >= 0; i--) {
            a = Math.max(0, i - 1); b = Math.min(n, i + 1); dx = PX[b] - PX[a]; dy = PY[b] - PY[a]; dl = Math.sqrt(dx * dx + dy * dy) || 1;
            og.lineTo(PX[i] + dy / dl * PWb[i], PY[i] - dx / dl * PWb[i]);
          }
          og.closePath();
          og.globalAlpha = .95 * ga; og.fillStyle = grain; og.fill();
        }
        og.globalAlpha = 1; og.setTransform(1, 0, 0, 1, 0, 0);
      }
      function penAt(t) {                     // krijtje: punt in p-ruimte + zichtbaarheid
        var vis = bump(t, 820, 1000, 5080, 5400) + bump(t, 7820, 8000, 8820, 9100);
        if (vis <= 0) return null;
        var pos = null, lift = 0;
        for (var i = 0; i < STR.length; i++) {
          var s = STR[i];
          if (t >= s.t0 && t <= s.t1) { var f = lin(t, s.t0, s.t1); f = 1 - (1 - f) * (1 - f) * .3 - .7 * (1 - f); pos = headOf(s, f); break; }
          var nx = STR[i + 1];
          if (nx && t > s.t1 && t < nx.t0 && nx.t0 - s.t1 < 700) { var k2 = sm(lin(t, s.t1, nx.t0)), a = s.p[s.p.length - 1], b = nx.p[0]; pos = [lerp(a[0], b[0], k2), lerp(a[1], b[1], k2)]; lift = Math.sin(k2 * Math.PI); break; }
        }
        if (!pos) {
          if (t < STR[0].t0) { var e = 1 - sm(lin(t, 820, 1000)); pos = [STR[0].p[0][0] + .05 * e, STR[0].p[0][1] + .04 * e]; lift = e; }
          else if (t < 7000) { var s2 = STR[STR.lastA], e2 = sm(lin(t, s2.t1, 5400)); pos = [s2.p[s2.p.length - 1][0] + .06 * e2, s2.p[s2.p.length - 1][1] + .05 * e2]; lift = e2; }
          else if (t < 8000) { var s3 = STR[STR.q0], e3 = 1 - sm(lin(t, 7820, 8000)); pos = [s3.p[0][0] + .06 * e3, s3.p[0][1] - .05 * e3]; lift = e3; }
          else { var s4 = STR[STR.q1], e4 = sm(lin(t, s4.t1, 9100)); pos = [s4.p[s4.p.length - 1][0] + .06 * e4, s4.p[s4.p.length - 1][1] + .05 * e4]; lift = e4; }
        }
        return { p: pos, vis: vis, lift: lift };
      }
      // ---- kwast: positie van de punt (p-ruimte) ----
      function rowXY(i, p) {
        var ltr = i % 2 === 0, x0 = RX0[i] - .03, x1 = RX1[i] + .03;
        var u = ltr ? lerp(x0, x1, p) : lerp(x1, x0, p), vr = RY0 + i * RDY;
        return [u, vr + (u - .42) * .163];
      }
      function brushAt(t) {
        var vis = bump(t, 6450, 6700, 7900, 8150);
        if (vis <= 0) return null;
        var uv, lift = 0, dir = 1;
        if (t < ROW0) { var e = 1 - sm(lin(t, 6450, ROW0)), s = rowXY(0, 0); uv = [s[0] - .10 * e, s[1] - .12 * e]; lift = e; }
        else if (t >= ROW0 + NR * RD) { var e2 = sm(lin(t, ROW0 + NR * RD, 8150)), s2 = rowXY(NR - 1, 1); uv = [s2[0] + .08 * e2, s2[1] - .10 * e2]; lift = e2; }
        else {
          var i = Math.min(NR - 1, Math.floor((t - ROW0) / RD)), p = rowP(t, i), a = rowXY(i, p);
          dir = i % 2 === 0 ? 1 : -1;
          if (i > 0 && p < .22) { var b = rowXY(i - 1, 1), k = sm(p / .22); a = [a[0], lerp(b[1], a[1], k)]; lift = Math.sin(k * Math.PI) * .4; }
          uv = a;
        }
        return { p: [uv[0] * PA, uv[1]], vis: vis, lift: lift, dir: dir };
      }
      // ---- museumbordje ----
      var CARD = { x0: -.282, x1: -.062, y0: .392, y1: .502 };
      function drawCard(t, toX, toY, k) {
        var e = sm(lin(t, 6150, 6650)); if (e <= 0) return;
        var dy = (1 - e) * .035 * k;
        var x0 = toX(CARD.x0), x1 = toX(CARD.x1), y0 = toY(CARD.y0) + dy, y1 = toY(CARD.y1) + dy;
        var cw = x1 - x0, ch = y1 - y0, pad = cw * .075;
        og.save(); og.globalAlpha = e;
        og.fillStyle = 'rgba(0,0,0,.35)'; og.fillRect(x0 + cw * .025, y0 + ch * .07, cw, ch);
        var gr = og.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, '#f4eee1'); gr.addColorStop(1, '#d9d0bd');
        og.fillStyle = gr; og.fillRect(x0, y0, cw, ch);
        og.strokeStyle = 'rgba(60,50,35,.35)'; og.lineWidth = Math.max(1, cw * .006); og.strokeRect(x0, y0, cw, ch);
        og.fillStyle = '#5a5040'; og.textBaseline = 'alphabetic';
        og.font = '700 ' + (cw * .105).toFixed(1) + 'px Georgia,serif';
        og.fillText('Vermeer, 1665', x0 + pad, y0 + ch * .3);
        og.fillStyle = 'rgba(41,36,29,.35)'; og.fillRect(x0 + pad, y0 + ch * .42, cw - 2 * pad, Math.max(1, ch * .012));
        og.fillStyle = '#29241d';
        var fs = cw * .145; og.font = '400 ' + fs.toFixed(1) + 'px Georgia,serif';
        var mx = x0 + pad, my = y0 + ch * .82;
        og.fillText('Model:', mx, my);
        var qx = mx + og.measureText('Model: ').width, qf = cw * .19;
        og.font = '700 ' + qf.toFixed(1) + 'px Georgia,serif';
        var qw = og.measureText('?').width * 1.08, typed = 0;
        for (var i = 0; i < 3; i++) {
          var a = lin(t, Q[i], Q[i] + 120); if (a <= 0) continue; typed = i + 1;
          var pop = 1 + .55 * Math.sin(Math.PI * lin(t, Q[i], Q[i] + 260));
          og.save(); og.translate(qx + qw * (i + .5), my - qf * .32); og.scale(pop, pop); og.globalAlpha = e * a;
          og.fillStyle = '#9d2a1c'; og.textAlign = 'center'; og.fillText('?', 0, qf * .32); og.restore();
        }
        if (typed < 3 && Math.floor(t / 260) % 2 === 0) { og.fillStyle = '#29241d'; og.fillRect(qx + qw * typed + 1, my - fs * .8, Math.max(1, cw * .009), fs * .95); }
        og.restore();
      }

      function render(tMs) {
        if (box.clientWidth !== W || box.clientHeight !== H) sizeCanvases();
        var t = Math.max(0, +tMs || 0);
        var c = camAt(t), z = c[2];
        var vh = 1 / z, vw = A / z, cxp = c[0] * PA, cyv = c[1];
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform2f(U.uRes, cv.width, cv.height);
        gl.uniform4f(U.uCam, cxp, cyv, vw, vh);
        gl.uniform1f(U.uT, t / 1000);
        var bl = blinkAt(t), ret = retAt(t), lens = lensAt(t), sw = swingAt(t), dart = dartAt(t), sw0 = sweepAt(t);
        gl.uniform1f(U.uBl, bl);
        gl.uniform1f(U.uStudy, studyAt(t));
        gl.uniform1f(U.uSweep, sw0);
        gl.uniform1f(U.uSwA, Math.sin(Math.PI * sw0));
        gl.uniform1f(U.uRet, ret);
        gl.uniform1f(U.uHead, headAt(t));
        gl.uniform1f(U.uLens, lens);
        gl.uniform2f(U.uDart, dart[0], dart[1]);
        gl.uniform2f(U.uSwing, sw[0] / PA, sw[1]);
        for (var ri = 0; ri < NR; ri++) RB[ri] = rowP(t, ri);
        gl.uniform1fv(U.uR, RB);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // ---- overlay ----
        var OW = ov.width, OH = ov.height, k = OH * z;           // px per p-eenheid
        var ox = OW / 2 - cxp * k, oy = OH / 2 - cyv * k;
        var toX = function (x) { return ox + x * k; }, toY = function (y) { return oy + y * k; };
        og.setTransform(1, 0, 0, 1, 0, 0);
        og.clearRect(0, 0, OW, OH);
        var gone = goneVis(t);
        og.globalCompositeOperation = 'lighter';
        function glow(x, y, r, a, col) {
          var g = og.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, 'rgba(' + col + ',' + a.toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + col + ',0)');
          og.fillStyle = g; og.fillRect(x - r, y - r, 2 * r, 2 * r);
        }
        var eyeA = (.16 + .2 * Math.pow(.5 + .5 * Math.sin(t / 1000 * 1.7 + 1), 4)) * (1 - bl) * (1 - gone);
        if (eyeA > .01) glow(toX(CATCH[0] - dart[0] * PA), toY(CATCH[1] - dart[1]), .006 * k, eyeA, '255,252,240');
        var lipA = (.08 + .12 * Math.pow(.5 + .5 * Math.sin(t / 1000 * 1.3 + 2.2), 3)) * (1 - gone);
        if (lipA > .01) glow(toX(LIP[0]), toY(LIP[1]), .009 * k, lipA, '255,240,230');
        // parel: zachte gloed + één dunne horizontale streep, precies op haar eigen glimlicht
        var pg = pearlGlint(t), pa = Math.min(1, pg);
        var hx = toX((PC[0] + (HL[0] - PC[0]) * (1 + lens)) * PA + sw[0]), hy = toY(PC[1] + (HL[1] - PC[1]) * (1 + lens) + sw[1]);
        glow(hx, hy, .026 * k * (.5 + .5 * Math.min(1.6, pg)), .42 * pa, '255,246,228');
        glow(hx, hy, .006 * k * (1 + .3 * pg), .65 * pa, '255,255,250');
        var sl = .034 * k * (.4 + .6 * Math.min(1.6, pg));
        og.save(); og.translate(hx, hy); og.scale(1, .06);
        var sg = og.createRadialGradient(0, 0, 0, 0, 0, sl);
        sg.addColorStop(0, 'rgba(255,250,238,' + (.6 * pa).toFixed(3) + ')'); sg.addColorStop(.4, 'rgba(255,246,228,' + (.16 * pa).toFixed(3) + ')'); sg.addColorStop(1, 'rgba(255,246,228,0)');
        og.fillStyle = sg; og.fillRect(-sl, -sl, 2 * sl, 2 * sl);
        og.restore();
        og.globalCompositeOperation = 'source-over';
        // krijtlijnen
        drawStrokes(t, k, ox, oy);
        // bordje
        drawCard(t, toX, toY, k);
        // kwast
        var br = brushAt(t);
        if (br) drawBrush(og, toX(br.p[0]), toY(br.p[1]) - br.lift * .02 * k, RDY * 1.3 * k, br.dir, br.vis, br.lift, .07 * Math.sin(t * .013));
        // krijtje
        var pen = penAt(t);
        if (pen) {
          var Lc = cl(.085 * k, 46 * OH / 480, 78 * OH / 480);
          var wob = Math.sin(t * .017) * .05 + Math.cos(t * .011) * .03;
          drawChalk(og, toX(pen.p[0]), toY(pen.p[1]) - pen.lift * Lc * .12, Lc, .72 + wob - .1 * pen.lift, pen.vis, pen.lift, t);
        }
      }
      return {
        render: render,
        destroy: function () {
          gl.deleteTexture(t0); gl.deleteTexture(t1);
          gl.deleteBuffer(buf); gl.deleteProgram(pr);
          var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
          cv.remove(); ov.remove(); box.style.position = hadPos;
        }
      };
    }
  };
})();
