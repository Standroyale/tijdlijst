/* Tijdlijst - animatie 007 "Mona Lisa" (Leonardo da Vinci, 1503)
   Zij hangt levend aan de muur van het Louvre (ogen kijken rond, ze knippert, ademt, het landschap
   achter haar glinstert). Het wordt nacht, een deur gaat open: in de lichtbundel sluipt de schaduw van
   een werkman met pet naar de lijst, rukt haar van de haken en draagt haar weg. Een lege muur met vier
   haken blijft over. Dagen vliegen voorbij (zonlicht schuift over de muur, 1911 rolt naar 1913),
   kranten links en rechts van de lege plek. GEVONDEN! Een drager brengt haar terug; persfotografen
   van 1913 met statiefcamera's en flitspoeder, dan een flits ... en het publiek van nu, met telefoons.
   Tot slot weer rust. Eén WebGL-pass (muur, lijst, levend schilderij, schaduwen, licht) + een lichte
   Canvas2D-laag (jaartal, kranten, publiek, flitsen). render(t) is een pure functie van t. */
(function () {
  'use strict';
  var PA = 550 / 820;                 // beeldverhouding schilderij
  var PH = .335, PW = PH * PA, FW = .048, PC0 = -.035;   // wereld: y omlaag, 1 = boxhoogte
  var HX = PW + FW;                   // halve lijstbreedte
  var XR = 1.18, YR = .62;            // muur-extent in wereldeenheden

  /* ---------- helpers ---------- */
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lin(t, a, b) { return cl((t - a) / (b - a), 0, 1); }
  function sm(x) { return x * x * (3 - 2 * x); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function keys(K, t) {               // stuksgewijs, zacht tussen sleutels
    if (t <= K[0][0]) return K[0][1];
    for (var i = 0; i < K.length - 1; i++) if (t <= K[i + 1][0]) return lerp(K[i][1], K[i + 1][1], sm((t - K[i][0]) / (K[i + 1][0] - K[i][0])));
    return K[K.length - 1][1];
  }
  function backOut(k) { var c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); }

  /* ---------- camera: Hermite-spline [t, x, y, zoom] ---------- */
  var CAM = [
    [0,     -.006, -.192, 3.22],
    [1300,  -.008, -.120, 1.75],
    [2500,  -.150, -.035, 1.04],
    [3400,  -.060, -.030, 1.00],
    [4200,   .050, -.030, 1.00],
    [5000,   .000, -.060, 1.08],
    [6100,   .000, -.045, 1.02],
    [7400,   .000, -.035, 1.00],
    [9000,   .000, -.030, 1.00],
    [10600,  .000, -.035, 1.04],
    [12600,  .000, -.036, 1.17]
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

  /* ---------- het schilderij: hangen, opgetild, weggedragen, terug ---------- */
  function picAt(t) {
    var x = 0, y = PC0, r = 0, s = 1, lf = 0;
    if (t < 7400) {
      var j = lin(t, 2400, 2720);
      if (j > 0 && j < 1) {                                                                  // handen rukken aan de lijst
        var env = Math.sin(j * Math.PI);
        r += .010 * Math.sin(j * Math.PI * 5) * env; y += .007 * Math.sin(j * Math.PI * 4) * env;
      }
      var a = lin(t, 2700, 3050);
      if (a > 0) { var ab = backOut(a); y -= .06 * ab; r -= .022 * sm(a); lf = sm(a); }        // van de haken getild
      var k = lin(t, 3050, 4400);
      if (k > 0) {
        var e = Math.pow(sm(k), 1.3);
        x = 1.35 * e; y += .011 * Math.sin(k * Math.PI * 6) * Math.min(1, k * 4); r += .075 * sm(k); s = 1 + .06 * sm(k); lf = 1;
      }
    } else {
      var k2 = lin(t, 7400, 8000), e2 = 1 - Math.pow(1 - k2, 3);
      x = -1.35 * (1 - e2);
      var dn = sm(lin(t, 7900, 8180));
      y = PC0 - .06 * (1 - dn) + .010 * Math.sin(k2 * Math.PI * 6) * (1 - k2); r = .06 * (1 - e2); lf = 1 - dn; s = 1 + .05 * (1 - e2);
      var st = t - 8180; if (st > 0) r += .018 * Math.exp(-st / 260) * Math.sin(st / 70);   // slingert uit op de haken
    }
    return { x: x, y: y, r: r, s: s, lf: lf };
  }
  // schaduw van de dief (werkman met pet) en later van de drager (blootshoofds).
  // atlas: 0/1 sluipen (2 beenstanden), 2/3 dragen met pet, 4/5 dragen zonder pet
  function thiefAt(t, P) {
    var walk = Math.floor(t / 170) % 2, hold = function () { return P.x - HX * P.s - .192; };
    if (t < 4500) {
      var a = sm(lin(t, 1450, 1900)) * (1 - sm(lin(t, 3950, 4400)));
      if (a <= 0) return null;
      var e = lin(t, 1400, 2400), x, y, pose;
      if (t < 2400) { x = lerp(-1.75, hold(), 1 - Math.pow(1 - e, 1.6)); y = .10 + .013 * Math.abs(Math.sin(t * .0185)); pose = walk; }
      else { x = hold(); y = .10 + (P.y - PC0); pose = t > 3050 ? 2 + walk : 3; if (t > 3050) y += .008 * Math.abs(Math.sin(t * .0185)); }
      return { x: x, y: y, s: 1, a: a * .97, pose: pose };
    }
    if (t > 7350 && t < 8650) {
      var b = sm(lin(t, 7380, 7560)) * (1 - sm(lin(t, 8200, 8600)));
      if (b <= 0) return null;
      var xx = hold(), yy = .10 + (P.y - PC0), ps = t < 7980 ? 4 + walk : 5;
      if (t > 8180) { xx -= .30 * sm(lin(t, 8180, 8600)); ps = 4 + walk; }
      else if (t < 7980) yy += .008 * Math.abs(Math.sin(t * .0185));
      return { x: xx, y: yy, s: 1, a: b * .85, pose: ps };
    }
    return null;
  }

  /* ---------- tijdlijn van gezicht en licht ---------- */
  var LOOKX = [[0, 0], [350, 0], [650, .85], [1250, .85], [1500, 0], [1750, -1], [4300, -1], [4700, 0], [8200, 0], [8480, -.85], [8850, .9], [9300, -.7], [9750, .8], [10250, -.3], [10800, 0], [12000, 0], [12350, .55], [12800, .55]];
  var LOOKY = [[0, 0], [8300, 0], [8600, -.6], [10400, -.6], [10900, 0]];
  var BLINKS = [1650, 3000, 8380, 9620, 11650];
  function blinkAt(t) { var b = 0; for (var i = 0; i < BLINKS.length; i++) { var k = (t - BLINKS[i]) / 190; if (k > 0 && k < 1) b = Math.max(b, Math.sin(k * Math.PI)); } return b; }
  function smileAt(t) { return sm(lin(t, 8700, 9400)) * (1 - .55 * sm(lin(t, 10600, 11800))); }
  function dimAt(t) { return .70 * sm(lin(t, 1050, 1750)) * (1 - sm(lin(t, 4400, 5000))); }
  function doorAt(t) { return sm(lin(t, 1250, 1850)) * (1 - sm(lin(t, 4050, 4650))); }
  function ghostAt(t) { return 1 - sm(lin(t, 7650, 8100)); }
  function glowAt(t) { return sm(lin(t, 8250, 9100)) * (1 - .82 * sm(lin(t, 10500, 12000))); }
  function sweepAt(t) {     // dagen vliegen voorbij: zonlicht door een raam schuift over de muur
    var str = sm(lin(t, 5250, 5650)) * (1 - sm(lin(t, 7150, 7600)));
    var tp = lin(t, 5250, 7600), ph = 1.1 * tp + 5.2 * tp * tp, f = ph - Math.floor(ph);
    return [-1.55 + 3.1 * f, str, f];
  }

  /* ---------- publiek: 1913 (pers met statief en flitspoeder) en nu (telefoons) ---------- */
  var SPW = 240, SPH = 400;              // sprite-maat publiek
  // [x (schermfractie), hoogte (fractie van boxhoogte), vertraging, variant, spiegel]
  var OLD = [
    [.095, .70, 40, 0, 0], [.245, .72, 0, 1, 1], [.765, .72, 70, 1, 0], [.905, .68, 20, 0, 1],
    [.345, .46, 90, 2, 0], [.43, .44, 30, 4, 1], [.515, .47, 110, 3, 0], [.60, .45, 50, 2, 1], [.68, .46, 80, 4, 0]
  ];
  var NEW = [
    [.075, .74, 20, 2, 0], [.205, .62, 110, 4, 0], [.80, .63, 70, 0, 0], [.93, .72, 40, 1, 1],
    [.34, .47, 60, 3, 0], [.415, .46, 0, 0, 1], [.50, .45, 90, 3, 1], [.595, .47, 30, 5, 0], [.675, .46, 120, 1, 0]
  ];
  // telefoon/flitspoeder-positie per variant in sprite-px (null = geen)
  var OLD_SRC = [null, [157, 46], null, null, null];
  var NEW_SRC = [[176, 108], [121, 128], [194, 90], null, [64, 104], null];
  var MAGF = [[8450, 1], [8800, 2], [9130, 1]];       // magnesiumflitsen [tijd, index in OLD]
  var WHITE = 9400;                                    // grote flits: 1913 -> nu
  var PHF = (function () {
    var r = rng(1913), out = [], tt = 9520, ids = [];
    for (var i = 0; i < NEW.length; i++) if (NEW_SRC[NEW[i][3]]) ids.push(i);
    while (tt < 10420) { out.push([tt, ids[(r() * ids.length) | 0]]); tt += 60 + r() * 150; }
    return out;
  })();
  function magK(t, ft) { var k = (t - ft) / 320; return k >= 0 && k < 1 ? (1 - k) * (1 - k) : 0; }
  function phK(t, ft) { var k = (t - ft) / 170; return k >= 0 && k < 1 ? (1 - k) * (1 - k) : 0; }
  function whiteK(t) { if (t < 9330 || t > 10000) return 0; return t < WHITE ? sm(lin(t, 9330, WHITE)) : Math.exp(-(t - WHITE) / 160); }
  function oldUp(t, C) { return t >= WHITE ? 0 : sm(lin(t, 8150 + C[2], 8500 + C[2])); }
  function newUp(t, C) { return t < WHITE - 20 ? 0 : sm(lin(t, WHITE - 20 + C[2] * .5, WHITE + 230 + C[2] * .5)) * (1 - sm(lin(t, 10480 + C[2] * .4, 10830 + C[2] * .4))); }
  // bron in schermfracties (rotatie/deinen genegeerd)
  function srcPos(C, src, up, A) {
    var hw = C[1] * (SPW / SPH) / A;
    return [C[0] + (C[4] ? -1 : 1) * (src[0] / SPW - .5) * hw, 1 + 4 / 480 + (1 - up) * C[1] * .95 - C[1] * (1 - src[1] / SPH)];
  }

  /* ---------- shaders ---------- */
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform sampler2D uTex,uWall,uFrame,uShad,uMask;',
    'uniform vec2 uRes,uWR;uniform vec4 uCam,uPic,uLook,uShd,uLite,uSwp,uExt;uniform float uT;',
    'const float PW=' + PW.toFixed(5) + ',PH=' + PH.toFixed(5) + ',FW=' + FW.toFixed(5) + ',PC0=' + PC0.toFixed(5) + ';',
    'float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
    'float sdBox(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}',
    // ogen: iris schuift binnen de oogkas
    'vec2 eyeW(vec2 u,vec2 E){vec2 e=(u-E)/vec2(.026,.011);float w=1.-smoothstep(.40,1.,length(e));',
    ' return u-vec2(uLook.x*.0072,uLook.y*.0022)*w;}',
    // mondhoeken iets omhoog
    'vec2 mouthW(vec2 u,vec2 C,float sx){vec2 e=(u-C)/vec2(.017,.010);float w=exp(-dot(e,e));',
    ' return u+vec2(sx*.0012,.0030)*uLook.w*w;}',
    // knipperen: ooglid (donkerder huid van boven het oog) zakt in een boog, zachte rand, smalle wimperlijn
    'vec3 lid(vec3 c,vec2 u,vec2 E,float hw){',
    ' vec2 e=(u-E)/vec2(hw,.0105);',
    ' float ins=1.-smoothstep(.55,1.15,length(e*vec2(1.,1.1)));',
    ' float b=uLook.z;float ly=-1.1+1.50*b+.55*(1.-e.x*e.x)*b;',
    ' float cov=smoothstep(ly+.24,ly-.24,e.y)*ins*step(.002,b);',
    ' vec3 sk=texture2D(uTex,vec2(u.x,E.y-.0165-.004*e.y),1.6).rgb*.82;',
    ' sk*=.97-.14*smoothstep(-.7,.0,e.y-ly);',
    ' vec3 r=mix(c,sk,cov);',
    ' float lash=exp(-pow((e.y-ly)/.13,2.))*ins*smoothstep(.25,.7,b);',
    ' return mix(r,vec3(.22,.12,.06),lash*.55);}',
    'vec3 paint(vec2 u){',
    ' float T=uT;',
    ' vec4 mk=texture2D(uMask,u);',
    ' u.y+=.0032*sin(T*1.7)*mk.b;',                                                   // ademen
    ' u+=mk.r*vec2(.0011*sin(u.y*34.+T*.8),.0007*sin(u.x*27.-T*.6));',              // landschap leeft
    ' u.x+=mk.g*.0020*sin(u.y*320.+T*2.6+3.*sin(u.x*30.));',                         // water rimpelt
    ' u=eyeW(u,vec2(.402,.231));u=eyeW(u,vec2(.503,.231));',
    ' u=mouthW(u,vec2(.411,.309),1.);u=mouthW(u,vec2(.491,.306),-1.);',
    ' vec3 c=texture2D(uTex,u).rgb;',
    ' c=lid(c,u,vec2(.4025,.2315),.029);c=lid(c,u,vec2(.511,.2320),.026);',
    ' float mist=vn(u*vec2(5.,15.)+vec2(T*.07,0.))*vn(u*vec2(9.,24.)-vec2(T*.05,0.));',
    ' c=mix(c,vec3(.74,.78,.64),mk.r*mist*.20);',
    ' c+=mk.g*vec3(.07,.08,.06)*pow(.5+.5*sin(u.x*95.-T*1.8+sin(u.y*420.)*2.),8.);',
    ' return c;}',
    'void main(){',
    ' vec2 s=vec2(gl_FragCoord.x/uRes.x,1.-gl_FragCoord.y/uRes.y);',
    ' vec2 p=uCam.xy+(s-.5)*vec2(uCam.w,1.)/uCam.z;',
    ' float px=1.2/(uRes.y*uCam.z);',
    ' float T=uT;',
    ' vec3 alb=texture2D(uWall,(p+uWR)/(2.*uWR)).rgb;',
    ' vec2 hb=vec2(PW+FW,PH+FW);',
    // de lege plek: niet verbleekt behang (dieper rood) met een stofrand; verdwijnt als ze terug is
    ' if(uExt.w>.001){',
    '  float gd=sdBox(p-vec2(0.,PC0),hb);',
    '  float gin=1.-smoothstep(-.006,.006,gd);',
    '  float gn=vn(p*vec2(14.,40.))*.55+vn(p*vec2(60.,18.))*.45;',
    '  alb=mix(alb,alb*vec3(1.06,.80,.82)*(.84+.14*gn),gin*uExt.w);',
    '  float edge=exp(-pow((gd+.003)/.0045,2.));',
    '  float topE=edge*smoothstep(.02,-.02,p.y-(PC0-PH-FW));',
    '  alb=mix(alb,vec3(.56,.42,.34),(edge*.16+topE*.30)*uExt.w*(.7+.3*gn));',
    ' }',
    ' float cr=cos(uPic.z),sr=sin(uPic.z);mat2 RI=mat2(cr,-sr,sr,cr);',
    ' vec2 q=RI*(p-uPic.xy)/uPic.w;',
    ' float fd=sdBox(q,hb)*uPic.w;',
    // slagschaduw van de lijst op de muur (groter en zachter als hij van de muur af is)
    ' float lf=uLite.w;',
    ' vec2 qs=RI*(p-uPic.xy-vec2(.011,.022)*(1.+lf*3.))/uPic.w;',
    ' float sdd=sdBox(qs,hb)*uPic.w;float bl=.010+.035*lf;',
    ' float psh=(1.-smoothstep(-bl,bl*2.5,sdd))*(.60-.22*lf);',
    // museumlicht van boven, 's nachts koel en donker
    ' vec2 lp=(p-vec2(0.,-.28))*vec2(.80,1.15);',
    ' float amb=.60+.50*exp(-dot(lp,lp)*2.3);',
    ' amb*=1.-.75*uLite.x;',
    ' vec3 tint=mix(vec3(1.),vec3(.45,.60,1.12),uLite.x);',
    // dagen: raamlicht schuift over de muur, nachten ertussen
    ' float win=0.;',
    ' if(uSwp.y>.001){',
    '  float day=sin(3.14159*uSwp.z);',
    '  vec2 wq=p-vec2(uSwp.x+p.y*.45,-.03);',
    '  float rc=(1.-smoothstep(.16,.22,abs(wq.x)))*(1.-smoothstep(.29,.36,abs(wq.y)));',
    '  float mu=(1.-.9*(1.-smoothstep(.010,.020,abs(wq.x))))*(1.-.9*(1.-smoothstep(.010,.020,abs(wq.y+.05))));',
    '  win=rc*mu*day*uSwp.y;',
    '  amb*=mix(1.,.38+.42*day,uSwp.y);',
    '  tint=mix(tint,mix(vec3(.62,.72,1.05),vec3(1.05,.98,.9),day),uSwp.y);',
    ' }',
    // schaduw van dief/drager (atlas) en het warme licht door de open deur links
    ' float sa=0.;',
    ' if(uShd.w>.001){vec2 tq=(p-uShd.xy)/vec2(uShd.z*.8,uShd.z)+.5;',
    '  if(tq.x>0.&&tq.x<1.&&tq.y>0.&&tq.y<1.)sa=texture2D(uShad,(tq+uExt.xy)/vec2(3.,2.)).a*uShd.w;}',
    ' float dr=0.;',
    ' if(uExt.z>.001){float R=mix(-1.45,-.02,uExt.z)+.30*p.y+.02*sin(p.y*9.+T*.7);',
    '  dr=smoothstep(R+.05,R-.09,p.x)*(.45+.55*smoothstep(.8,-1.1,p.x))*(.72+.28*smoothstep(-.55,.4,p.y))*smoothstep(0.,.3,uExt.z);}',
    ' vec3 L=amb*tint*(1.-.5*sa)+vec3(1.,.74,.44)*.78*dr*(1.-sa);',
    ' vec3 col=alb*L*(1.-psh*step(0.,fd))+(alb*vec3(1.3,1.05,.7)+vec3(.16,.12,.06))*win;',
    // roemgloed rond de lijst
    ' if(uLite.y>.001){',
    '  vec2 dc=(p-uPic.xy)*vec2(1.,.8);float a=atan(dc.y,dc.x);float og=max(fd,0.);',
    '  float rays=pow(.5+.5*sin(a*13.+T*.55),5.)*(.6+.4*vn(vec2(a*3.,T*.8)))*exp(-og/.30);',
    '  col+=uLite.y*(vec3(1.,.74,.36)*exp(-og/.07)*.45+vec3(1.,.82,.50)*rays*.15+vec3(.5,.3,.12)*exp(-og/.5)*.18)*step(0.,fd);',
    ' }',
    // het schilderij in zijn lijst
    ' float inF=1.-smoothstep(-px,px,fd);',
    ' if(inF>0.){',
    '  vec2 fuv=(q+hb)/(2.*hb);',
    '  vec4 fr=texture2D(uFrame,fuv);',
    '  vec2 puv=(q+vec2(PW,PH))/(2.*vec2(PW,PH));',
    '  vec3 pc=paint(clamp(puv,.002,.998));',
    '  float id=sdBox(q,vec2(PW,PH));',
    '  pc*=1.-.42*exp(min(id,0.)/.011)*step(id,0.);',
    '  float gl1=exp(-pow((q.x*.9+q.y*.55+.06)/.05,2.))*.030+exp(-pow((q.x*.9+q.y*.55-.17)/.018,2.))*.022;',
    '  pc+=vec3(gl1)*(1.-uLite.x*.6);',
    '  vec3 pcol=mix(pc,fr.rgb,fr.a);',
    '  pcol*=L*1.06+.22*uLite.y;',
    // flitsweerkaatsing op het vernis: laag op het paneel, aan de kant van de flits (nooit op haar gezicht)
    '  vec2 gq=(q-vec2(uSwp.w*PW*.55,PH*.62))/vec2(.11,.06);',
    '  pcol+=uLite.z*(.06+.25*exp(-dot(gq,gq)))*vec3(1.,.98,.95)*(1.-fr.a*.6);',
    '  col=mix(col,pcol,inF);',
    ' }',
    ' col=col*(1.+uLite.z*.30)+uLite.z*.06*vec3(1.,.97,.92);',
    ' float vg=length((s-.5)*vec2(1.,.85));col*=1.-.30*smoothstep(.42,.92,vg);',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');

  /* ---------- bakken (eenmalig) ---------- */
  function dab(c, x, y, len, ang, w, col, bend) {
    var dx = Math.cos(ang) * len / 2, dy = Math.sin(ang) * len / 2;
    c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x - dx, y - dy);
    c.quadraticCurveTo(x - dy * bend, y + dx * bend, x + dx, y + dy); c.stroke();
  }
  function poly(c, pts, X, Y) { c.beginPath(); pts.forEach(function (q, i) { c[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1])); }); c.closePath(); }
  function limbs(c, pts, w0, w1) {   // gelede ledemaat, dikker bij de romp
    for (var i = 0; i < pts.length - 1; i++) { c.lineWidth = lerp(w0, w1, i / Math.max(1, pts.length - 2)); c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[i + 1][0], pts[i + 1][1]); c.stroke(); }
  }
  function ell(c, x, y, rx, ry, a) { c.beginPath(); c.ellipse(x, y, rx, ry, a || 0, 0, 7); c.fill(); }
  function rrect(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }

  // maskers in schilderij-uv: r = landschap, g = water, b = borst (ademen)
  var FIG = [[.50, .093], [.43, .105], [.37, .14], [.335, .20], [.315, .27], [.305, .35], [.31, .42], [.27, .47], [.22, .52], [.16, .56], [.08, .60], [0, .63], [0, 1], [1, 1], [1, .59], [.94, .55], [.87, .50], [.80, .47], [.735, .44], [.70, .38], [.685, .31], [.665, .24], [.64, .17], [.60, .12], [.56, .10]];
  function buildMask() {
    var MW = 256, MH = 384, cv = document.createElement('canvas'); cv.width = MW; cv.height = MH;
    var c = cv.getContext('2d', { willReadFrequently: true });
    var X = function (u) { return u * MW; }, Y = function (v) { return v * MH; };
    function grab(draw, r) {
      c.fillStyle = '#000'; c.fillRect(0, 0, MW, MH); c.fillStyle = '#fff'; draw();
      var d = c.getImageData(0, 0, MW, MH).data, o = new Float32Array(MW * MH);
      for (var i = 0; i < o.length; i++) o[i] = d[i * 4] / 255;
      return blur(o, MW, MH, r, 2);
    }
    var land = grab(function () { c.fillRect(0, 0, MW, MH); c.fillStyle = '#000'; poly(c, FIG, X, Y); c.fill(); }, 3);
    var water = grab(function () {
      c.beginPath(); c.ellipse(X(.15), Y(.365), .14 * MW, .016 * MH, 0, 0, 7); c.fill();
      c.beginPath(); c.ellipse(X(.84), Y(.272), .13 * MW, .014 * MH, 0, 0, 7); c.fill();
    }, 3);
    var chest = grab(function () {
      var g = c.createRadialGradient(X(.5), Y(.60), 0, X(.5), Y(.60), .30 * MW);
      g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, MW, MH);
    }, 2);
    var A = new Uint8Array(MW * MH * 4);
    for (var i = 0; i < MW * MH; i++) {
      var yv = Math.floor(i / MW) / MH, fadeTop = cl((yv - .39) / .08, 0, 1);
      A[i * 4] = land[i] * 255; A[i * 4 + 1] = water[i] * land[i] * 255; A[i * 4 + 2] = chest[i] * fadeTop * (1 - land[i]) * 255; A[i * 4 + 3] = 255;
    }
    return { w: MW, h: MH, a: A };
  }
  function blur(a, MW, MH, r, passes) {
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

  // vergulde lijst (profiel: donkere rand, goud, kralenrand, groef, goud, donkere binnenrand)
  function bakeFrame() {
    var S = 900, LW = 2 * (PW + FW) * S, LH = 2 * (PH + FW) * S, b = FW * S;
    var cv = document.createElement('canvas'); cv.width = 512; cv.height = 1024;
    var c = cv.getContext('2d'), r = rng(1503);
    c.scale(512 / LW, 1024 / LH);
    var stops = [[0, [40, 26, 10]], [.07, [92, 62, 22]], [.16, [196, 150, 62]], [.26, [236, 200, 112]], [.34, [170, 124, 44]], [.42, [120, 84, 30]], [.50, [70, 46, 16]], [.58, [150, 108, 40]], [.70, [226, 188, 98]], [.80, [196, 150, 64]], [.88, [86, 58, 22]], [.95, [44, 30, 12]], [1, [120, 92, 44]]];
    function prof(k) { for (var i = 0; i < stops.length - 1; i++) if (k <= stops[i + 1][0]) { var f = (k - stops[i][0]) / (stops[i + 1][0] - stops[i][0]), A = stops[i][1], B = stops[i + 1][1]; return 'rgb(' + [0, 1, 2].map(function (j) { return Math.round(lerp(A[j], B[j], f)); }).join(',') + ')'; } return 'rgb(120,92,44)'; }
    for (var i = 0; i < b; i += .7) { c.strokeStyle = prof(i / b); c.lineWidth = 1.3; c.strokeRect(i + .5, i + .5, LW - 2 * i - 1, LH - 2 * i - 1); }
    var bi = b * .37;
    function beads(x0, y0, x1, y1) {
      var L = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(L / 7.5);
      for (var k = 0; k <= n; k++) { var f = k / n, x = lerp(x0, x1, f), y = lerp(y0, y1, f);
        c.fillStyle = 'rgba(60,36,10,.55)'; c.beginPath(); c.arc(x + .8, y + .8, 2.8, 0, 7); c.fill();
        c.fillStyle = 'rgb(' + (205 + r() * 30 | 0) + ',' + (160 + r() * 30 | 0) + ',72)'; c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,240,190,.7)'; c.beginPath(); c.arc(x - .7, y - .7, .9, 0, 7); c.fill(); }
    }
    beads(bi, bi, LW - bi, bi); beads(bi, LH - bi, LW - bi, LH - bi); beads(bi, bi, bi, LH - bi); beads(LW - bi, bi, LW - bi, LH - bi);
    c.lineCap = 'round';
    for (i = 0; i < 1600; i++) {
      var side = (r() * 4) | 0, d = r() * b, x, y, an;
      if (side === 0) { x = r() * LW; y = d; an = 0; } else if (side === 1) { x = r() * LW; y = LH - d; an = 0; }
      else if (side === 2) { x = d; y = r() * LH; an = Math.PI / 2; } else { x = LW - d; y = r() * LH; an = Math.PI / 2; }
      var q = r();
      c.globalAlpha = .18 + .25 * r();
      dab(c, x, y, 4 + r() * 12, an + (r() - .5) * .2, .8 + r() * 1.6, q < .15 ? '#7a3018' : q < .45 ? '#3a2408' : q < .8 ? '#e8c878' : '#a8782c', .1);
    }
    c.globalAlpha = 1;
    [[b * .5, b * .5], [LW - b * .5, b * .5], [b * .5, LH - b * .5], [LW - b * .5, LH - b * .5]].forEach(function (p) {
      c.fillStyle = 'rgba(40,24,8,.6)'; c.beginPath(); c.arc(p[0] + 1, p[1] + 1, b * .36, 0, 7); c.fill();
      for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4; c.fillStyle = k % 2 ? '#c99a40' : '#ecc97a';
        c.beginPath(); c.ellipse(p[0] + Math.cos(a) * b * .17, p[1] + Math.sin(a) * b * .17, b * .15, b * .07, a, 0, 7); c.fill(); }
      c.fillStyle = '#f6dd98'; c.beginPath(); c.arc(p[0], p[1], b * .09, 0, 7); c.fill();
      c.fillStyle = '#6a4614'; c.beginPath(); c.arc(p[0] + 1, p[1] + 1, b * .04, 0, 7); c.fill();
    });
    c.globalCompositeOperation = 'source-atop';
    function shade(pts, col) { c.beginPath(); pts.forEach(function (p, k) { c[k ? 'lineTo' : 'moveTo'](p[0], p[1]); }); c.closePath(); c.fillStyle = col; c.fill(); }
    shade([[0, 0], [LW, 0], [LW - b, b], [b, b]], 'rgba(255,236,180,.16)');
    shade([[0, 0], [b, b], [b, LH - b], [0, LH]], 'rgba(255,230,170,.06)');
    shade([[LW, 0], [LW, LH], [LW - b, LH - b], [LW - b, b]], 'rgba(20,10,0,.22)');
    shade([[0, LH], [LW, LH], [LW - b, LH - b], [b, LH - b]], 'rgba(20,10,0,.34)');
    c.globalCompositeOperation = 'source-over';
    c.strokeStyle = 'rgba(20,12,4,.8)'; c.lineWidth = 2; c.strokeRect(1, 1, LW - 2, LH - 2);
    c.strokeStyle = 'rgba(255,230,160,.55)'; c.lineWidth = 1; c.strokeRect(b - 1.5, b - 1.5, LW - 2 * b + 3, LH - 2 * b + 3);
    c.clearRect(b, b, LW - 2 * b, LH - 2 * b);
    return cv;
  }

  // de muur van het Louvre: diep rood, buren-schilderijen en vier haken (de lege plek tekent de shader)
  function bakeWall() {
    var TH = 900, TW = Math.round(TH * XR / YR);
    var cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
    var c = cv.getContext('2d'), r = rng(1911);
    var X = function (x) { return (x + XR) / (2 * XR) * TW; }, Y = function (y) { return (y + YR) / (2 * YR) * TH; }, U = TH / (2 * YR);
    var pick = function (a) { return a[(r() * a.length) | 0]; };
    c.lineCap = 'round';
    c.fillStyle = '#521e19'; c.fillRect(0, 0, TW, TH);
    for (var i = 0; i < 70; i++) {
      var mx = r() * TW, my = r() * TH, mr = 60 + r() * 160, rg0 = c.createRadialGradient(mx, my, 0, mx, my, mr);
      rg0.addColorStop(0, r() < .5 ? 'rgba(120,44,34,.22)' : 'rgba(30,8,6,.22)'); rg0.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = rg0; c.fillRect(mx - mr, my - mr, 2 * mr, 2 * mr);
    }
    var wallC = ['#5a231d', '#4e1d18', '#632921', '#481a16', '#5d2620', '#55221c'];
    var N = Math.round(TW * TH / 260);
    for (i = 0; i < N; i++) {
      var x = r() * TW, y = r() * TH;
      c.globalAlpha = .18 + .22 * r();
      dab(c, x, y, 26 + r() * 40, (r() < .6 ? Math.PI / 2 : 0) + (r() - .5) * .5, 7 + r() * 8, pick(wallC), .2);
    }
    c.globalAlpha = 1;
    var DS = 62;
    for (var gy = 0, row = 0; gy < TH + DS; gy += DS * .8, row++) for (var gx = (row % 2) * DS / 2; gx < TW + DS; gx += DS) {
      c.globalAlpha = .075 + .03 * r();
      c.fillStyle = '#b0503a';
      for (var pt = 0; pt < 4; pt++) { var pa = pt * Math.PI / 2; c.beginPath(); c.ellipse(gx + Math.cos(pa) * 7, gy + Math.sin(pa) * 9, 4, 7, pa + Math.PI / 2, 0, 7); c.fill(); }
      c.beginPath(); c.arc(gx, gy, 3, 0, 7); c.fill();
      c.globalAlpha = .05; c.strokeStyle = '#b0503a'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(gx, gy + 16); c.quadraticCurveTo(gx + 14, gy + DS * .4, gx + DS / 2, gy + DS * .4); c.moveTo(gx, gy + 16); c.quadraticCurveTo(gx - 14, gy + DS * .4, gx - DS / 2, gy + DS * .4); c.stroke();
    }
    c.globalAlpha = 1;
    function band(y0, y1, cols, n) { c.fillStyle = cols[0]; c.fillRect(0, Y(y0), TW, Y(y1) - Y(y0)); for (var k = 0; k < n; k++) dab(c, r() * TW, lerp(Y(y0), Y(y1), r()), 14 + r() * 24, (r() - .5) * .06, 1.5 + r() * 2, pick(cols), .02); }
    band(-.60, -.555, ['#6b4a1c', '#8c6a2a', '#a07a30', '#5e4019', '#c19a48'], 900);
    c.fillStyle = 'rgba(20,8,4,.5)'; c.fillRect(0, Y(-.555), TW, 3);
    band(.47, .62, ['#2a1610', '#341c12', '#24120c', '#3c2216', '#2e1a10'], 1400);
    c.fillStyle = '#8c6a2a'; c.fillRect(0, Y(.47) - 2, TW, 3);
    function softShadow(x0, y0, x1, y1, a) { for (var k = 0; k < 9; k++) { var e = k * 2.2; c.fillStyle = 'rgba(15,4,2,' + (a / 9).toFixed(3) + ')'; c.fillRect(X(x0) + 6 - e, Y(y0) + 9 - e, X(x1) - X(x0) + 2 * e, Y(y1) - Y(y0) + 2 * e); } }
    function neighbour(x0, y0, x1, y1, seed, kind) {
      var rr = rng(seed);
      softShadow(x0, y0, x1, y1, .55);
      var fw = .034;
      var g = c.createLinearGradient(X(x0), Y(y0), X(x1), Y(y1));
      g.addColorStop(0, '#a77c32'); g.addColorStop(.5, '#d9b462'); g.addColorStop(1, '#7a5420');
      c.fillStyle = g; c.fillRect(X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0));
      c.strokeStyle = '#3a2408'; c.lineWidth = 2; c.strokeRect(X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0));
      c.strokeStyle = 'rgba(255,230,160,.5)'; c.strokeRect(X(x0) + fw * U * .45, Y(y0) + fw * U * .45, X(x1) - X(x0) - fw * U * .9, Y(y1) - Y(y0) - fw * U * .9);
      var ix0 = X(x0 + fw), iy0 = Y(y0 + fw), iw = X(x1 - fw) - ix0, ih = Y(y1 - fw) - iy0;
      c.save(); c.beginPath(); c.rect(ix0, iy0, iw, ih); c.clip();
      var bg = c.createLinearGradient(0, iy0, 0, iy0 + ih);
      if (kind === 0) { bg.addColorStop(0, '#3e3a26'); bg.addColorStop(.55, '#2a2a1c'); bg.addColorStop(1, '#16120a'); }
      else { bg.addColorStop(0, '#1c140c'); bg.addColorStop(1, '#0e0a06'); }
      c.fillStyle = bg; c.fillRect(ix0, iy0, iw, ih);
      var blobs = kind === 0 ? [['rgba(140,120,70,.35)', .3, .35, .5], ['rgba(70,80,50,.5)', .7, .6, .4], ['rgba(170,110,60,.35)', .45, .7, .25]]
                             : [['rgba(190,140,100,.45)', .5, .32, .16], ['rgba(90,30,22,.55)', .5, .7, .38], ['rgba(150,110,70,.25)', .3, .55, .2]];
      blobs.forEach(function (bl) { var cx = ix0 + iw * bl[1], cy = iy0 + ih * bl[2], rad = Math.max(iw, ih) * bl[3]; var rg = c.createRadialGradient(cx, cy, 0, cx, cy, rad); rg.addColorStop(0, bl[0]); rg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = rg; c.fillRect(ix0, iy0, iw, ih); });
      for (var k = 0; k < 500; k++) { c.globalAlpha = .12 + .12 * rr(); dab(c, ix0 + rr() * iw, iy0 + rr() * ih, 6 + rr() * 14, rr() * 3, 1.5 + rr() * 2, ['#2a2214', '#4a3e26', '#1a140c', '#5a4a30', '#6a3424'][(rr() * 5) | 0], .2); }
      c.globalAlpha = 1;
      var vg = c.createLinearGradient(ix0, iy0, ix0, iy0 + ih); vg.addColorStop(0, 'rgba(255,220,150,.10)'); vg.addColorStop(1, 'rgba(0,0,0,.25)'); c.fillStyle = vg; c.fillRect(ix0, iy0, iw, ih);
      c.restore();
    }
    neighbour(-1.06, -.40, -.565, .20, 7, 0);
    neighbour(.575, -.34, 1.08, .26, 11, 1);
    // vier ijzeren haken
    function hook(x, y, up) {
      var hx2 = X(x), hy2 = Y(y), s = .05 * U;
      c.fillStyle = 'rgba(15,4,2,.5)'; c.beginPath(); c.ellipse(hx2 + s * .25, hy2 + s * .35, s * .32, s * .26, 0, 0, 7); c.fill();
      c.strokeStyle = 'rgba(15,4,2,.45)'; c.lineWidth = s * .2; c.beginPath();
      c.moveTo(hx2 + s * .3, hy2 + s * .3); c.lineTo(hx2 + s * .3, hy2 + s * (up ? -.35 : .95)); c.quadraticCurveTo(hx2 + s * .3, hy2 + s * (up ? -.75 : 1.35), hx2 + s * .75, hy2 + s * (up ? -.6 : 1.15)); c.stroke();
      c.strokeStyle = '#1b1612'; c.lineWidth = s * .2; c.beginPath();
      c.moveTo(hx2, hy2); c.lineTo(hx2, hy2 + s * (up ? -.6 : .6)); c.quadraticCurveTo(hx2, hy2 + s * (up ? -1.0 : 1.0), hx2 + s * .42, hy2 + s * (up ? -.85 : .85)); c.stroke();
      c.strokeStyle = 'rgba(200,170,130,.55)'; c.lineWidth = s * .06; c.beginPath(); c.moveTo(hx2 - s * .05, hy2); c.lineTo(hx2 - s * .05, hy2 + s * (up ? -.55 : .55)); c.stroke();
      c.fillStyle = '#231c17'; c.beginPath(); c.arc(hx2, hy2, s * .26, 0, 7); c.fill();
      c.fillStyle = 'rgba(220,190,150,.6)'; c.beginPath(); c.arc(hx2 - s * .08, hy2 - s * .08, s * .09, 0, 7); c.fill();
    }
    hook(-.165, PC0 - .30, false); hook(.165, PC0 - .30, false);
    hook(-.165, PC0 + .24, true); hook(.165, PC0 + .24, true);
    return cv;
  }

  // schaduw-silhouetten (profiel naar rechts) in een 3x2-atlas: sluipen, dragen met pet, dragen zonder pet
  function bakeShadows() {
    var CW = 320, CH = 400, cv = document.createElement('canvas'); cv.width = CW * 3; cv.height = CH * 2;
    var c = cv.getContext('2d', { willReadFrequently: true });
    for (var pose = 0; pose < 6; pose++) {
      c.save(); c.translate((pose % 3) * CW, Math.floor(pose / 3) * CH);
      c.beginPath(); c.rect(0, 0, CW, CH); c.clip();
      c.scale(CW / 400, CH / 500);
      c.fillStyle = '#000'; c.strokeStyle = '#000'; c.lineCap = 'round'; c.lineJoin = 'round';
      var stride = pose % 2 === 0, carry = pose >= 2, cap = pose < 4;
      if (!carry) { c.translate(200, 330); c.rotate(.07); c.translate(-200, -330); }   // sluipend: voorovergebogen
      ell(c, 178, 108, 29, 36, -.12);                                                       // hoofd
      c.beginPath(); c.moveTo(201, 100); c.lineTo(217, 121); c.lineTo(203, 127); c.fill();  // neus
      c.beginPath(); c.moveTo(198, 130); c.quadraticCurveTo(208, 142, 196, 148); c.lineTo(184, 140); c.fill();  // kin
      if (cap) {
        ell(c, 174, 80, 39, 18, -.08);
        c.beginPath(); c.moveTo(186, 80); c.quadraticCurveTo(224, 77, 238, 92); c.quadraticCurveTo(212, 97, 186, 96); c.fill();
      } else {
        ell(c, 170, 86, 31, 15, -.2);
        c.beginPath(); c.moveTo(148, 92); c.quadraticCurveTo(143, 118, 156, 134); c.lineTo(166, 108); c.fill();
      }
      c.fillRect(162, 136, 30, 48);                                                         // nek
      c.beginPath(); c.moveTo(128, 194); c.quadraticCurveTo(176, 170, 224, 190); c.lineTo(234, 262); c.lineTo(222, 342); c.lineTo(140, 342); c.lineTo(126, 262); c.closePath(); c.fill();  // kiel
      if (stride) { limbs(c, [[197, 330], [226, 412], [252, 505]], 42, 30); limbs(c, [[158, 330], [136, 416], [106, 505]], 42, 30); }
      else { limbs(c, [[186, 330], [198, 416], [196, 505]], 42, 30); limbs(c, [[164, 330], [172, 416], [160, 505]], 42, 30); }
      var hands;
      if (carry) {
        limbs(c, [[214, 202], [262, 236], [302, 168]], 34, 24); limbs(c, [[200, 224], [246, 290], [300, 264]], 34, 24);
        hands = [[308, 164, -.9], [307, 262, -.2]];
      } else {
        limbs(c, [[214, 202], [252, 254], [288, 226]], 34, 24); limbs(c, [[198, 224], [214, 292], [254, 296]], 34, 24);
        hands = [[294, 222, -.5], [262, 294, 0]];
      }
      hands.forEach(function (h) {
        ell(c, h[0], h[1], 17, 12, h[2]);
        for (var f = 0; f < 3; f++) { c.lineWidth = 7; c.beginPath(); c.moveTo(h[0] + 4, h[1] - 6 + f * 6); c.lineTo(h[0] + 20, h[1] - 10 + f * 8); c.stroke(); }
      });
      c.restore();
    }
    var d = c.getImageData(0, 0, cv.width, cv.height), a = new Float32Array(cv.width * cv.height);
    for (var i = 0; i < a.length; i++) a[i] = d.data[i * 4 + 3] / 255;
    blur(a, cv.width, cv.height, 2, 2);
    for (i = 0; i < a.length; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 0; d.data[i * 4 + 3] = Math.round(a[i] * 255); }
    c.putImageData(d, 0, 0);
    return cv;
  }

  // krant met haar gezicht (gerasterde foto), kop in het Nederlands ('|' = nieuwe regel), jaartal
  function bakePaper(img, kop, jaar, seed) {
    var PWp = 240, PHp = 320, pad = 16, cv = document.createElement('canvas'); cv.width = PWp + pad * 2; cv.height = PHp + pad * 2;
    var c = cv.getContext('2d'), r = rng(seed);
    for (var i = 0; i < 8; i++) { var e = i * 2; c.fillStyle = 'rgba(10,4,2,.07)'; c.fillRect(pad + 5 - e, pad + 8 - e, PWp + 2 * e, PHp + 2 * e); }
    c.translate(pad, pad);
    c.fillStyle = '#e8dec4'; c.fillRect(0, 0, PWp, PHp);
    c.lineCap = 'round';
    c.save(); c.beginPath(); c.rect(0, 0, PWp, PHp); c.clip();
    for (i = 0; i < 260; i++) { c.globalAlpha = .25; dab(c, r() * PWp, r() * PHp, 8 + r() * 16, r() * 3, 2 + r() * 3, ['#ddd0b0', '#f1e9d4', '#d6c7a2'][(r() * 3) | 0], .2); }
    c.restore();
    c.globalAlpha = 1;
    var eg = c.createRadialGradient(PWp / 2, PHp / 2, PHp * .3, PWp / 2, PHp / 2, PHp * .75); eg.addColorStop(0, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(120,90,40,.28)'); c.fillStyle = eg; c.fillRect(0, 0, PWp, PHp);
    c.fillStyle = '#1e1912'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.font = 'bold 27px Georgia, "Times New Roman", serif'; c.fillText('AVONDBLAD', PWp / 2, 36);
    c.fillRect(12, 43, PWp - 24, 2); c.fillRect(12, 47, PWp - 24, 1);
    c.font = 'bold 11px Georgia, serif'; c.textAlign = 'left'; c.fillText(String(jaar), 14, 59); c.textAlign = 'right'; c.fillText('Parijs', PWp - 14, 59); c.textAlign = 'center';
    c.fillRect(12, 64, PWp - 24, 1);
    var lines = kop.split('|'), fs = lines.length > 1 ? 32 : 40, mw = 0;
    c.font = 'bold ' + fs + 'px Georgia, "Times New Roman", serif';
    lines.forEach(function (l) { mw = Math.max(mw, c.measureText(l).width); });
    if (mw > PWp - 22) { fs = Math.floor(fs * (PWp - 22) / mw); c.font = 'bold ' + fs + 'px Georgia, "Times New Roman", serif'; }
    lines.forEach(function (l, li) { c.fillText(l, PWp / 2, 70 + fs * .92 + li * fs * 1.04); });
    var py0 = 80 + fs * (1 + 1.04 * (lines.length - 1)) + 4, pw = 118, ph = Math.min(150, PHp - 60 - py0), px0 = (PWp - pw) / 2;
    // gerasterde foto (bronuitsnede met dezelfde verhouding: geen vervorming)
    c.fillStyle = '#efe6cf'; c.fillRect(px0, py0, pw, ph);
    var cell = 2.9, nx = Math.floor(pw / cell), ny = Math.floor(ph / cell);
    var sw = .44 * img.width, shh = sw * ph / pw;
    var sc = document.createElement('canvas'); sc.width = nx; sc.height = ny;
    var sg = sc.getContext('2d', { willReadFrequently: true });
    sg.drawImage(img, .28 * img.width, .055 * img.height, sw, shh, 0, 0, nx, ny);
    var ok = true, dd = null; try { dd = sg.getImageData(0, 0, nx, ny).data; } catch (er) { ok = false; }
    if (ok) {
      c.fillStyle = '#1d1812';
      for (var yy = 0; yy < ny; yy++) for (var xx = 0; xx < nx; xx++) {
        var o = (yy * nx + xx) * 4, L = (.3 * dd[o] + .59 * dd[o + 1] + .11 * dd[o + 2]) / 255;
        var rad = Math.sqrt(cl(1 - L * 1.25, 0, 1)) * cell * .62;
        if (rad > .25) { c.beginPath(); c.arc(px0 + (xx + .5) * cell, py0 + (yy + .5) * cell, rad, 0, 7); c.fill(); }
      }
    } else { c.globalAlpha = .8; c.drawImage(img, .28 * img.width, .055 * img.height, sw, shh, px0, py0, pw, ph); c.globalAlpha = 1; }
    c.strokeStyle = '#2a241a'; c.lineWidth = 1; c.strokeRect(px0, py0, pw, ph);
    c.fillStyle = 'rgba(40,34,26,.55)';
    function cols(x0, x1, y0, y1) { for (var y = y0; y < y1; y += 6.5) { var ww = (x1 - x0) * (.7 + .3 * r()); c.fillRect(x0, y, ww, 2.6); } }
    cols(12, px0 - 8, py0, py0 + ph); cols(px0 + pw + 8, PWp - 12, py0, py0 + ph);
    cols(12, PWp / 2 - 6, py0 + ph + 10, PHp - 10); cols(PWp / 2 + 6, PWp - 12, py0 + ph + 10, PHp - 10);
    return cv;
  }

  // publiek van achteren: old = 1913 (statiefcamera met doek, flitspoeder, bolhoed, pet, dameshoed), anders nu (telefoons)
  function bakeCrowd(img, v, old) {
    var cv = document.createElement('canvas'); cv.width = SPW; cv.height = SPH;
    var c = cv.getContext('2d'), ink = '#0a0706';
    c.fillStyle = ink; c.strokeStyle = ink; c.lineCap = 'round'; c.lineJoin = 'round';
    function back(x, nar) {          // schouders en hoofd van achteren
      var k = nar || 1;
      c.beginPath(); c.moveTo(x - 132 * k, SPH + 10); c.bezierCurveTo(x - 126 * k, 330, x - 94 * k, 298, x - 46 * k, 292); c.lineTo(x + 46 * k, 292); c.bezierCurveTo(x + 94 * k, 298, x + 126 * k, 330, x + 132 * k, SPH + 10); c.closePath(); c.fill();
      c.fillRect(x - 17, 250, 34, 52); ell(c, x, 238, 32, 40);
    }
    function hand(x, y, a) { ell(c, x, y, 14, 11, a); }
    function phone(x, y, rot, sc, land) {
      c.save(); c.translate(x, y); c.rotate(rot); c.scale(sc * 1.3, sc * 1.3);
      var w = land ? 74 : 46, h = land ? 46 : 74, sw = w - 7, sh2 = h - 7;
      c.fillStyle = '#17161c'; rrect(c, -w / 2, -h / 2, w, h, 7); c.fill();
      c.fillStyle = '#6a2a20'; c.fillRect(-sw / 2, -sh2 / 2, sw, sh2);                     // muur op het scherm
      var pH = sh2 * (land ? .80 : .72), pW = pH * PA;
      c.fillStyle = '#c29a48'; c.fillRect(-pW / 2 - 2.5, -pH / 2 - 2.5, pW + 5, pH + 5);
      c.drawImage(img, -pW / 2, -pH / 2, pW, pH);
      var g = c.createLinearGradient(-sw / 2, -sh2 / 2, sw / 2, sh2 / 2);
      g.addColorStop(0, 'rgba(255,255,255,.24)'); g.addColorStop(.45, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(-sw / 2, -sh2 / 2, sw, sh2);
      c.restore(); c.fillStyle = ink; c.strokeStyle = ink;
    }
    function fingers(x, y, dir) { c.lineWidth = 6; for (var f = 0; f < 3; f++) { c.beginPath(); c.moveTo(x - 8 + f * 8, y); c.lineTo(x - 9 + f * 8 + dir * 2, y - 12); c.stroke(); } }
    function bowler(x) { c.beginPath(); c.ellipse(x, 216, 33, 34, 0, Math.PI, 0); c.fill(); ell(c, x, 216, 47, 8); }
    if (old) {
      if (v === 0) {                 // statiefcamera, lens naar rechts, fotograaf met het hoofd onder het doek
        c.lineWidth = 7; c.beginPath(); c.moveTo(150, 204); c.lineTo(112, SPH + 4); c.moveTo(154, 204); c.lineTo(200, SPH + 4); c.stroke();
        c.lineWidth = 6; c.beginPath(); c.moveTo(152, 204); c.lineTo(160, SPH + 4); c.stroke();
        c.fillRect(124, 134, 44, 74);                                                          // achterstandaard
        c.beginPath(); c.moveTo(166, 140); c.lineTo(206, 152); c.lineTo(206, 192); c.lineTo(166, 202); c.closePath(); c.fill();   // balg
        for (var b = 0; b < 4; b++) { c.strokeStyle = 'rgba(60,40,30,.9)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(172 + b * 9, 143 + b * 2.6); c.lineTo(172 + b * 9, 201 - b * 2.6); c.stroke(); }
        c.strokeStyle = ink; c.fillStyle = ink;
        c.fillRect(204, 146, 9, 52); c.fillRect(212, 160, 20, 24); ell(c, 232, 172, 4, 12);    // lensplank en objectief
        c.beginPath(); c.moveTo(130, 132); c.quadraticCurveTo(70, 128, 52, 178); c.lineTo(34, 300); c.lineTo(122, 300); c.lineTo(126, 210); c.closePath(); c.fill();   // doek
        c.beginPath(); c.moveTo(-40, SPH + 10); c.bezierCurveTo(-36, 336, -6, 300, 36, 292); c.lineTo(104, 292); c.bezierCurveTo(140, 300, 160, 340, 164, SPH + 10); c.closePath(); c.fill();   // rug
      } else if (v === 1) {          // flitspoeder omhoog, bolhoed
        back(112); bowler(112);
        limbs(c, [[156, 304], [186, 214], [158, 124]], 28, 20); hand(158, 122, 0);
        c.lineWidth = 6; c.beginPath(); c.moveTo(157, 120); c.lineTo(157, 62); c.stroke();
        c.beginPath(); c.moveTo(120, 52); c.lineTo(196, 52); c.lineTo(188, 62); c.lineTo(128, 62); c.closePath(); c.fill();   // poederbakje
        c.beginPath(); c.moveTo(122, 54); c.lineTo(132, 26); c.lineTo(184, 26); c.lineTo(194, 54); c.closePath(); c.globalAlpha = .55; c.fill(); c.globalAlpha = 1;   // reflector
      } else if (v === 2) { back(120); bowler(120); }
      else if (v === 3) {            // pet
        back(120); c.beginPath(); c.ellipse(120, 214, 39, 24, 0, Math.PI, 0); c.fill(); ell(c, 120, 214, 43, 9); ell(c, 120, 196, 30, 10);
      } else {                       // dame met grote hoed en veer (1913)
        back(120, .86); ell(c, 120, 268, 20, 14);
        c.beginPath(); c.ellipse(120, 208, 34, 30, 0, Math.PI, 0); c.fill(); ell(c, 120, 210, 74, 12);
        c.beginPath(); c.moveTo(138, 186); c.quadraticCurveTo(186, 128, 222, 158); c.quadraticCurveTo(190, 150, 150, 196); c.closePath(); c.fill();
      }
    } else {
      if (v === 0) {                 // knot, rechterarm gebogen omhoog
        back(110); ell(c, 110, 192, 17, 15);
        limbs(c, [[158, 306], [208, 232], [180, 152]], 33, 24); phone(176, 108, -.10, 1, false); hand(180, 146, -.4); fingers(178, 146, 0);
      } else if (v === 1) {          // lang haar, twee handen, liggende telefoon
        back(120);
        c.beginPath(); c.moveTo(86, 226); c.quadraticCurveTo(80, 300, 92, 318); c.lineTo(148, 318); c.quadraticCurveTo(160, 300, 154, 226); c.fill();
        limbs(c, [[78, 306], [50, 236], [94, 150]], 31, 23); limbs(c, [[162, 306], [192, 236], [148, 150]], 31, 23);
        phone(121, 128, .05, 1, true); hand(96, 148, .3); hand(146, 150, -.3);
      } else if (v === 2) {          // muts, elleboog wijd, kleinere telefoon
        back(118); c.beginPath(); c.ellipse(118, 220, 37, 34, 0, Math.PI, 0); c.fill(); c.fillRect(80, 214, 76, 13); ell(c, 118, 184, 10, 10);
        limbs(c, [[164, 304], [222, 228], [196, 128]], 33, 24); phone(194, 90, .16, .86, false); hand(196, 124, -.2); fingers(196, 124, 1);
      } else if (v === 3) {          // kort krullend haar, geen telefoon
        back(120); for (var k = 0; k < 7; k++) ell(c, 120 + Math.cos(k * .9) * 26, 214 + Math.sin(k * .9) * 14 - 6, 12, 11);
      } else if (v === 4) {          // pet achterstevoren, linkerarm omhoog
        back(130); ell(c, 130, 212, 35, 18); ell(c, 130, 222, 24, 8);
        limbs(c, [[84, 306], [42, 232], [66, 146]], 33, 24); phone(64, 104, -.18, .95, false); hand(66, 140, .4); fingers(66, 140, -1);
      } else {                       // paardenstaart, geen telefoon
        back(118); ell(c, 132, 214, 12, 20, .5); c.lineWidth = 16; c.beginPath(); c.moveTo(136, 222); c.quadraticCurveTo(150, 258, 140, 290); c.stroke();
      }
    }
    // warm randlicht van de gloed op de bovenranden
    var rb = document.createElement('canvas'); rb.width = SPW; rb.height = SPH;
    var rc = rb.getContext('2d');
    rc.fillStyle = 'rgb(255,186,112)'; rc.fillRect(0, 0, SPW, SPH);
    rc.globalCompositeOperation = 'destination-in'; rc.drawImage(cv, 0, 0);
    rc.globalCompositeOperation = 'destination-out'; rc.drawImage(cv, 1.5, 4.5);
    c.save(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = .55;
    try { c.filter = 'blur(1px)'; } catch (er) { }
    c.drawImage(rb, 0, 0); c.restore();
    return cv;
  }
  function bakeFlash() {
    var S = 128, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    var c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.09, 'rgba(255,253,244,.9)'); g.addColorStop(.30, 'rgba(255,240,214,.28)'); g.addColorStop(1, 'rgba(255,235,200,0)');
    c.fillStyle = g; c.fillRect(0, 0, S, S);
    c.globalCompositeOperation = 'lighter';
    var h = c.createLinearGradient(0, 0, S, 0); h.addColorStop(0, 'rgba(255,255,255,0)'); h.addColorStop(.5, 'rgba(255,255,255,.8)'); h.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = h; c.fillRect(0, 63, S, 2);
    var v = c.createLinearGradient(0, 16, 0, S - 16); v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(.5, 'rgba(255,255,255,.7)'); v.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = v; c.fillRect(63, 16, 2, S - 32);
    return cv;
  }
  function bakePuff() {
    var S = 128, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    var c = cv.getContext('2d'), r = rng(77);
    for (var i = 0; i < 9; i++) {
      var x = 64 + (r() - .5) * 46, y = 64 + (r() - .5) * 34, rad = 20 + r() * 22, g = c.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, 'rgba(228,222,210,.42)'); g.addColorStop(.6, 'rgba(210,204,192,.18)'); g.addColorStop(1, 'rgba(200,195,185,0)');
      c.fillStyle = g; c.fillRect(0, 0, S, S);
    }
    return cv;
  }
  var PAPERS = [   // [aankomst, eind-x, eind-y, eind-hoek, krant-index, schaal] (schermfracties); naast de lege plek
    [5450, .135, .27, -.10, 0, 1], [5800, .865, .29, .09, 1, 1], [6100, .145, .585, .07, 2, 1], [6400, .855, .60, -.08, 3, 1], [6850, .50, .585, .03, 4, 1.12]
  ];

  (window.ANIMATIES = window.ANIMATIES || {})['007'] = window.TL_ANIM = {
    duur: 13000,
    ondertitels: [
      { van: 250, tot: 2500, c: 'Louvre, 1911. Iemand heeft plannen.', zin: 0 },
      { van: 2500, tot: 5050, c: 'Een oud-medewerker neemt haar mee' },
      { van: 5150, tot: 7600, c: 'Twee jaar lang: lege muur', zin: 1 },
      { van: 7600, tot: 10300, c: 'Ze is terug. Iedereen flipt.' },
      { van: 10300, tot: 12950, c: 'Beroemd dankzij een dief' }
    ],
    maak: function (box, img) {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var cv = document.createElement('canvas'), ov = document.createElement('canvas');
      var hadPos = box.style.position;
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      box.appendChild(cv); box.appendChild(ov);
      var og = ov.getContext('2d');
      var W = 0, H = 0, A = 1;
      function sizeCanvases() {
        W = Math.max(1, box.clientWidth); H = Math.max(1, box.clientHeight); A = W / H;
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        cv.style.cssText = 'position:absolute;left:0;top:0;width:' + W + 'px;height:' + H + 'px;display:block';
        ov.width = Math.round(W * dpr); ov.height = Math.round(H * dpr);
        ov.style.cssText = cv.style.cssText + ';pointer-events:none';
      }
      sizeCanvases();
      var gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false }) ||
               cv.getContext('experimental-webgl', { preserveDrawingBuffer: false });
      if (!gl) {   // noodgeval: stilstaand schilderij op een rode muur
        var g2 = cv.getContext('2d');
        return {
          render: function () {
            if (box.clientWidth !== W || box.clientHeight !== H) sizeCanvases();
            g2.fillStyle = '#4a1b17'; g2.fillRect(0, 0, cv.width, cv.height);
            var s = Math.min(cv.width / img.width, cv.height / img.height) * .9;
            g2.drawImage(img, (cv.width - img.width * s) / 2, (cv.height - img.height * s) / 2, img.width * s, img.height * s);
          },
          destroy: function () { cv.remove(); ov.remove(); box.style.position = hadPos; }
        };
      }
      function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
      var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
      var pr = gl.createProgram();
      gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr);
      var buf = gl.createBuffer();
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
      var tc = document.createElement('canvas'); tc.width = 1024; tc.height = 1024;
      tc.getContext('2d').drawImage(img, 0, 0, 1024, 1024);
      var M = buildMask();
      var T0 = tex(0, tc, 0, 0, true), T1 = tex(1, bakeWall(), 0, 0, false), T2 = tex(2, bakeFrame(), 0, 0, true),
          T3 = tex(3, bakeShadows(), 0, 0, false), T4 = tex(4, M.a, M.w, M.h, false);
      tc = null;
      var U = {};
      ['uTex', 'uWall', 'uFrame', 'uShad', 'uMask', 'uRes', 'uWR', 'uCam', 'uPic', 'uLook', 'uShd', 'uLite', 'uSwp', 'uExt', 'uT'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uWall, 1); gl.uniform1i(U.uFrame, 2); gl.uniform1i(U.uShad, 3); gl.uniform1i(U.uMask, 4);
      gl.uniform2f(U.uWR, XR, YR);

      // overlay-sprites
      var HEADS = ['GESTOLEN!', 'WAAR IS ZE?', 'POLITIE TAST|IN HET DUISTER', 'NOG STEEDS WEG', 'GEVONDEN!'];
      var YEARS = [1911, 1911, 1912, 1912, 1913];
      var paperSpr = HEADS.map(function (h, i) { return bakePaper(img, h, YEARS[i], 300 + i); });
      var oldSpr = [0, 1, 2, 3, 4].map(function (v) { return bakeCrowd(img, v, true); });
      var newSpr = [0, 1, 2, 3, 4, 5].map(function (v) { return bakeCrowd(img, v, false); });
      var flashSpr = bakeFlash(), puffSpr = bakePuff();
      var SERIF = '"Times New Roman", Times, Georgia, serif';

      // flitssterkte voor de shader + x van de sterkste bron (-1..1) voor de weerkaatsing
      function flashInfo(t) {
        var tot = 0, best = 0, bx = 0, i, f, C, s;
        for (i = 0; i < MAGF.length; i++) { f = magK(t, MAGF[i][0]); if (f > 0) { C = OLD[MAGF[i][1]]; s = srcPos(C, OLD_SRC[1], oldUp(t, C), A); tot += f; if (f > best) { best = f; bx = s[0]; } } }
        f = whiteK(t); if (f > 0) { tot += f; if (f > best) { best = f; bx = .5; } }
        for (i = 0; i < PHF.length; i++) { f = phK(t, PHF[i][0]) * .7; if (f > 0) { C = NEW[PHF[i][1]]; s = srcPos(C, NEW_SRC[C[3]], newUp(t, C), A); tot += f; if (f > best) { best = f; bx = s[0]; } } }
        return [Math.min(1, tot), cl((bx - .5) * 2, -1, 1)];
      }

      function txt(s, x, y, fs) { og.fillStyle = 'rgba(20,6,4,.55)'; og.fillText(s, x + fs * .04, y + fs * .05); og.fillStyle = '#f2e3c2'; og.fillText(s, x, y); }
      function drawYear(t, c3, OW, OH) {
        var a = sm(lin(t, 5000, 5450)) * (1 - sm(lin(t, 7080, 7360)));
        if (a <= 0) return;
        var f = sm(lin(t, 5800, 6200)) + sm(lin(t, 6400, 6800));
        var z = c3[2], cxs = ((0 - c3[0]) * z / A + .5) * OW, cys = ((-.165 - c3[1]) * z + .5) * OH;
        var fs = .125 * z * OH, step = fs * 1.25;
        og.save(); og.globalAlpha = a;
        og.font = 'bold ' + fs.toFixed(1) + 'px ' + SERIF;
        og.textBaseline = 'middle'; og.textAlign = 'left';
        var w3 = og.measureText('191').width, wd = og.measureText('0').width, x0 = cxs - (w3 + wd) / 2;
        txt('191', x0, cys, fs);
        og.save(); og.beginPath(); og.rect(x0 + w3 - 2, cys - fs * .55, wd + fs * .12, fs * 1.1); og.clip();
        var d0 = Math.floor(f), fr = f - d0;
        txt(String(1 + d0), x0 + w3, cys - fr * step, fs);
        if (fr > 0) txt(String(2 + d0), x0 + w3, cys + (1 - fr) * step, fs);
        og.restore();
        og.restore();
      }
      // klein jaartal boven de lijst: 1913 rolt door naar NU als de telefoons komen
      function drawTag(t, c3, OW, OH) {
        var a = sm(lin(t, 8300, 8650)) * (1 - sm(lin(t, 10450, 10850)));
        if (a <= 0) return;
        var z = c3[2], cxs = ((0 - c3[0]) * z / A + .5) * OW, cys = ((PC0 - PH - FW - .052 - c3[1]) * z + .5) * OH;
        var fs = .058 * z * OH, f = sm(lin(t, 9330, 9620)), step = fs * 1.2;
        og.save(); og.globalAlpha = a; og.font = 'bold ' + fs.toFixed(1) + 'px ' + SERIF; og.textAlign = 'center'; og.textBaseline = 'middle';
        og.beginPath(); og.rect(cxs - fs * 2.2, cys - fs * .62, fs * 4.4, fs * 1.24); og.clip();
        if (f < 1) txt('1913', cxs, cys - f * step, fs);
        if (f > 0) txt('NU', cxs, cys + (1 - f) * step, fs);
        og.restore();
      }
      function drawPapers(t, OW, OH) {
        for (var i = 0; i < PAPERS.length; i++) {
          var P = PAPERS[i], k = lin(t, P[0], P[0] + 520);
          if (k <= 0) continue;
          var ex = lin(t, 7120 + i * 40, 7520 + i * 40);
          if (ex >= 1) continue;
          var e = 1 - Math.pow(1 - k, 3), sc = e * (1 + .10 * Math.sin(k * Math.PI));
          var x = lerp(.5, P[1], e), y = lerp(.42, P[2], e), rot = P[3] + (1 - e) * (1 - e) * Math.PI * 4;
          if (ex > 0) {
            var dx = P[1] - .5, dy = P[2] - .45; if (Math.abs(dx) < .05) { dx = .45; dy = -.35; }
            var dl = Math.hypot(dx, dy) || 1, ee = ex * ex; x += dx / dl * ee * 1.0; y += dy / dl * ee * .8 - ee * .15; rot += ee * (dx > 0 ? 2.2 : -2.2);
          }
          var spr = paperSpr[P[4]], ph = .30 * OH * sc * P[5], pw = ph * spr.width / spr.height;
          og.save(); og.translate(x * OW, y * OH); og.rotate(rot);
          og.drawImage(spr, -pw / 2, -ph / 2, pw, ph);
          og.restore();
        }
      }
      function drawSet(t, L, spr, upF, OW, OH) {
        for (var i = 0; i < L.length; i++) {
          var C = L[i], up = upF(t, C);
          if (up <= 0) continue;
          var s = spr[C[3]], h = C[1] * OH, w = h * SPW / SPH;
          var bob = Math.sin(t * .0065 + i * 1.7) * .006 * OH + Math.abs(Math.sin(t * .011 + i)) * .005 * OH;
          og.save(); og.translate(C[0] * OW, OH + 4 * OH / 480 + (1 - up) * h * .95 + bob);
          if (C[4]) og.scale(-1, 1);
          og.rotate(.035 * Math.sin(t * .004 + i * 2.1));
          og.drawImage(s, -w / 2, -h, w, h);
          og.restore();
        }
      }
      function drawCrowd(t, OW, OH) {
        var i, f, C, s, R;
        if (t < WHITE) {
          drawSet(t, OLD, oldSpr, oldUp, OW, OH);
          // rookwolkjes van het flitspoeder stijgen op
          for (i = 0; i < MAGF.length; i++) {
            var k = (t - MAGF[i][0]) / 1300; if (k <= 0 || k >= 1) continue;
            C = OLD[MAGF[i][1]]; s = srcPos(C, OLD_SRC[1], oldUp(t, C), A);
            R = (.09 + .16 * Math.sqrt(k)) * OH;
            og.save(); og.globalAlpha = .9 * (1 - k) * Math.min(1, k * 10);
            og.drawImage(puffSpr, s[0] * OW - R + (C[4] ? -1 : 1) * k * .03 * OW, s[1] * OH - R - k * .16 * OH, 2 * R, 2 * R);
            og.restore();
          }
        } else drawSet(t, NEW, newSpr, newUp, OW, OH);
        og.save(); og.globalCompositeOperation = 'lighter';
        for (i = 0; i < MAGF.length; i++) {
          f = magK(t, MAGF[i][0]); if (f <= 0) continue;
          C = OLD[MAGF[i][1]]; s = srcPos(C, OLD_SRC[1], oldUp(t, C), A);
          R = .34 * OH * (.6 + .4 * f); og.globalAlpha = f;
          og.drawImage(flashSpr, s[0] * OW - R, s[1] * OH - R, 2 * R, 2 * R);
        }
        for (i = 0; i < PHF.length; i++) {
          f = phK(t, PHF[i][0]); if (f <= 0) continue;
          C = NEW[PHF[i][1]]; s = srcPos(C, NEW_SRC[C[3]], newUp(t, C), A);
          R = .15 * OH * (.6 + .4 * f) * C[1] / .6; og.globalAlpha = f;
          og.drawImage(flashSpr, s[0] * OW - R, s[1] * OH - R, 2 * R, 2 * R);
        }
        og.restore();
        f = whiteK(t);
        if (f > 0) { og.save(); og.globalAlpha = .88 * f; og.fillStyle = '#fffaf0'; og.fillRect(0, 0, OW, OH); og.restore(); }
      }

      function render(tMs) {
        if (box.clientWidth !== W || box.clientHeight !== H) sizeCanvases();
        var t = Math.max(0, +tMs || 0);
        var c3 = camAt(t), z = Math.max(1, c3[2]);
        var vw = A / z, vh = 1 / z;
        c3[0] = cl(c3[0], -XR + vw / 2 + .01, XR - vw / 2 - .01); c3[1] = cl(c3[1], -YR + vh / 2 + .01, YR - vh / 2 - .01); c3[2] = z;
        var P = picAt(t), th = thiefAt(t, P), sw = sweepAt(t), fi = flashInfo(t);
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform2f(U.uRes, cv.width, cv.height);
        gl.uniform4f(U.uCam, c3[0], c3[1], z, A);
        gl.uniform4f(U.uPic, P.x, P.y, P.r, P.s);
        gl.uniform4f(U.uLook, keys(LOOKX, t), keys(LOOKY, t), blinkAt(t), smileAt(t));
        if (th) gl.uniform4f(U.uShd, th.x, th.y, th.s, th.a); else gl.uniform4f(U.uShd, 0, 0, 1, 0);
        gl.uniform4f(U.uExt, th ? th.pose % 3 : 0, th ? Math.floor(th.pose / 3) : 0, doorAt(t), ghostAt(t));
        gl.uniform4f(U.uLite, dimAt(t), glowAt(t), fi[0], P.lf);
        gl.uniform4f(U.uSwp, sw[0], sw[1], sw[2], fi[1]);
        gl.uniform1f(U.uT, t / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        var OW = ov.width, OH = ov.height;
        var need = t > 4950 && t < 10950;
        ov.style.display = need ? 'block' : 'none';
        if (need) {
          og.clearRect(0, 0, OW, OH);
          drawYear(t, c3, OW, OH);
          drawPapers(t, OW, OH);
          drawTag(t, c3, OW, OH);
          if (t > 8100) drawCrowd(t, OW, OH);
        }
      }
      return {
        render: render,
        destroy: function () {
          [T0, T1, T2, T3, T4].forEach(function (x) { gl.deleteTexture(x); });
          gl.deleteBuffer(buf); gl.deleteShader(vs); gl.deleteShader(fs); gl.deleteProgram(pr);
          var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
          cv.remove(); ov.remove(); box.style.position = hadPos;
        }
      };
    }
  };
})();
