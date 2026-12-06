/* Tijdlijst - animatie 098 "American Gothic" (Grant Wood, 1930)
   Het schilderij leeft (wolken drijven, bomen wiegen, vitrage beweegt, ze ademen en knipperen).
   Beat 1: bovenin zakt een lijstje met de schilder (ronde bril, tuinbroek, penseel) naar beneden.
   De man krijgt een tandartsspiegel en een "HALLO ik ben de tandarts"-sticker, de vrouw een sticker
   "de zus van de schilder". Rode draadjes lopen van de schilder naar elk van hen - niet tussen hen.
   Beat 2: tussen hen verschijnt een hart met twee trouwringen, ze kijken er schuin naar, een rode
   verfstreep kruist het door, het hart breekt, en ze kijken en kantelen droogjes van elkaar weg.
   render(t) is een pure functie van t. */
(function () {
  'use strict';
  var PA = 678 / 820;            // beeldverhouding schilderij (b/h)

  /* ---------- helpers ---------- */
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lin(t, a, b) { return cl((t - a) / (b - a), 0, 1); }
  function sm(x) { return x * x * (3 - 2 * x); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function backOut(x) { var c = 1.9, y = x - 1; return x <= 0 ? 0 : x >= 1 ? 1 : 1 + (c + 1) * y * y * y + c * y * y; }
  function bounceOut(x) {
    var n = 7.5625, d = 2.75;
    if (x < 1 / d) return n * x * x;
    if (x < 2 / d) { x -= 1.5 / d; return n * x * x + .75; }
    if (x < 2.5 / d) { x -= 2.25 / d; return n * x * x + .9375; }
    x -= 2.625 / d; return n * x * x + .984375;
  }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- tijdlijn ---------- */
  var DUUR = 11800;
  var MED0 = 150, MED1 = 800;             // lijstje met de schilder zakt naar beneden
  var MIR0 = 650, MIR1 = 1150;            // tandartsspiegel valt op zijn voorhoofd
  var TAGM = 1450, TAGW = 3150;           // stickers ploppen erop
  var THM = 1650, THW = 3350;             // draadjes groeien naar de stickers
  var FLYM0 = 2550, FLYM1 = 3250, FLYW0 = 4650, FLYW1 = 5350;   // stickers vliegen naar de hoeken
  var RING0 = 5800;                       // hart + ringen
  var X0 = 6800, X1 = 7250;               // rode streep erdoor
  var CRACK = 7270, SPLIT = 7470;         // hart breekt, alles valt
  var FADE0 = 8900, FADE1 = 9600;         // overlays weg, rustig einde

  var BLINK_M = [320, 2200, 8450, 11300];
  var BLINK_W = [1100, 4300, 8450, 11000];
  function blink(t, list) {
    var k = 0;
    for (var i = 0; i < list.length; i++) { var x = (t - list[i]) / 200; if (x > 0 && x < 1) k = Math.max(k, Math.pow(Math.sin(Math.PI * x), .55)); }
    return k;
  }
  // hoofden kantelen droogjes van elkaar weg (om de nek)
  function headK(t) { return backOut(lin(t, 7550, 8250)) - sm(lin(t, 9150, 10300)); }
  var HEAD_W = -0.042, HEAD_M = 0.055;
  var NECK_W = [.240, .485], NECK_M = [.700, .415];
  // ogen: eerst schuin naar het hart (naar elkaar), daarna demonstratief weg
  function gaze(t) {
    var to = sm(lin(t, 6000, 6300)), aw = sm(lin(t, 7480, 7720)), bk = sm(lin(t, 9050, 9450));
    return [(-.0075 * to * (1 - aw) + .0085 * aw) * (1 - bk), (.0055 * to * (1 - aw) - .0085 * aw) * (1 - bk)];
  }

  /* ---------- camera: [t, u, v, vh] (vh = zichtbare fractie van de schilderijhoogte) ---------- */
  var CAM = [
    [0,     .500, .310, .62],
    [1350,  .630, .275, .48, 1],
    [2600,  .630, .270, .47, 1],
    [3350,  .360, .300, .48, 1],
    [4650,  .360, .305, .47, 1],
    [5450,  .500, .310, .62, 1],
    [7350,  .500, .310, .60, 1],
    [8150,  .475, .300, .50, 1],
    [8900,  .475, .300, .49, 1],
    [10700, .500, .500, 1.0]
  ];
  var CAMT = (function () {
    var n = CAM.length, T = [];
    for (var i = 0; i < n; i++) {
      if (i === 0 || i === n - 1 || CAM[i][4]) { T.push([0, 0, 0]); continue; }   // [4]=1: rustpunt (geen overshoot)
      var a = CAM[i - 1], b = CAM[i + 1], dt = b[0] - a[0];
      T.push([(b[1] - a[1]) / dt, (b[2] - a[2]) / dt, (Math.log(b[3]) - Math.log(a[3])) / dt]);
    }
    T[0] = [(CAM[1][1] - CAM[0][1]) / CAM[1][0] * .6, (CAM[1][2] - CAM[0][2]) / CAM[1][0] * .6, (Math.log(CAM[1][3]) - Math.log(CAM[0][3])) / CAM[1][0] * .6];
    return T;
  })();
  function camAt(t) {
    var n = CAM.length;
    if (t >= CAM[n - 1][0]) { var e = (t - CAM[n - 1][0]) / 1000; return [.5, .5, 1 / (1 + .012 * sm(cl(e, 0, 1)) * (1 + .3 * Math.sin(e * 1.4)))]; }
    if (t <= 0) t = 0;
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

  /* ---------- shaders ---------- */
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'uniform sampler2D uTex,uM1,uM2;',
    'uniform vec2 uRes,uHead,uBr,uGaze;uniform vec4 uCam,uBl;uniform float uT,uA;',
    'const float PA=' + PA.toFixed(5) + ';',
    'float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
    'vec2 rotAbout(vec2 p,vec2 c,float a){vec2 d=(p-c)*vec2(PA,1.);float ca=cos(a),sa=sin(a);',
    ' d=vec2(ca*d.x-sa*d.y,sa*d.x+ca*d.y);return c+d/vec2(PA,1.);}',
    'float eyeM(vec2 p,vec2 c,vec2 h){return 1.-smoothstep(.3,1.05,length((p-c)/h));}',
    // ooglid: huid van net boven het oog schuift omlaag over het oog, met een donkere wimperrand
    'vec3 lid(vec3 col,vec2 uv,vec2 c,vec2 h,float k){',
    ' if(k<=0.)return col;',
    ' vec2 e=(uv-c)/h;float r=length(e);',
    ' float ins=1.-smoothstep(.80,1.08,r);',
    ' if(ins<=0.)return col;',
    ' float line=-1.1+2.15*k;',
    ' float cover=smoothstep(line+.16,line-.10,e.y);',
    ' vec3 skin=texture2D(uTex,vec2(uv.x,c.y-h.y*(1.45-.12*e.y))).rgb;',
    ' skin*=1.-.10*smoothstep(line-.7,line,e.y);',
    ' col=mix(col,skin,cover*ins);',
    ' col=mix(col,col*vec3(.45,.38,.34),exp(-pow((e.y-line)/.16,2.))*ins*.75*smoothstep(.05,.25,k));',
    ' return col;}',
    'void main(){',
    ' vec2 s=vec2(gl_FragCoord.x/uRes.x,1.-gl_FragCoord.y/uRes.y);',
    ' vec2 uv=uCam.xy+(s-.5)*uCam.zw;',
    ' float T=uT;',
    // vulling buiten het doek: zacht, licht en warm, uit de bovenste band (lucht, bomen, huis) aan dezelfde kant
    ' vec2 fq=vec2(clamp(.5+(s.x-.5)*1.25,.02,.98),.06+s.y*.24)+vec2(.006*sin(T*.3),.004*cos(T*.23));',
    ' vec3 fill=texture2D(uTex,fq,5.).rgb;',
    ' fill=mix(mix(vec3(dot(fill,vec3(.3,.59,.11))),fill,.8),vec3(.84,.80,.70),.42);',
    ' vec2 ed=min(uv,1.-uv)*vec2(PA,1.);float edm=min(ed.x,ed.y);',
    ' float pxw=uCam.w/uRes.y;',
    ' float inside=smoothstep(-pxw,pxw,edm);',
    ' fill*=1.-.25*exp(min(edm,0.)/.02);',
    ' vec3 col=fill;',
    ' if(inside>0.){',
    '  vec2 q=clamp(uv,0.,1.);',
    '  vec4 m=texture2D(uM1,q);vec4 m2=texture2D(uM2,q);',
    '  vec2 p=q;',
    // hoofden kantelen (om de nek)
    '  p+=m2.g*(rotAbout(q,vec2(' + NECK_W[0] + ',' + NECK_W[1] + '),-uHead.x)-q)+m2.b*(rotAbout(q,vec2(' + NECK_M[0] + ',' + NECK_M[1] + '),-uHead.y)-q);',
    // ogen kijken opzij (in bronruimte, dus ze draaien netjes mee met het hoofd)
    '  p.x-=uGaze.x*(eyeM(p,vec2(.6465,.2365),vec2(.024,.0095))+eyeM(p,vec2(.745,.236),vec2(.023,.0095)));',
    '  p.x-=uGaze.y*(eyeM(p,vec2(.2335,.3255),vec2(.023,.009))+eyeM(p,vec2(.3075,.326),vec2(.020,.009)));',
    // ademen
    '  p.y+=(1.-p.y)*(m.r*uBr.x+m.g*uBr.y);',
    // bomen wiegen
    '  p+=m.a*vec2(.0026*sin(T*1.25+q.y*22.+q.x*9.)+.0012*sin(T*2.3+q.y*41.),.0011*sin(T*1.6+q.x*30.));',
    // vitrage in het gotische raam
    '  p.x+=m2.r*(.0020*sin(T*1.9+q.y*60.)+.0010*sin(T*3.1+q.y*23.))*(.6+.4*sin(T*.8));',
    '  p.y+=m2.r*.0008*sin(T*2.4+q.x*80.);',
    // lucht: drijvende wolken (drie verschoven fasen, zacht overgevloeid)
    '  float sk=m.b*m.b;',
    '  vec3 c0=texture2D(uTex,p).rgb;',
    '  if(sk>.003){',
    '   vec2 vel=vec2(.045,.003)*sk;float P=3.2;vec3 acc=vec3(0.);float ws=0.;',
    '   for(int i=0;i<3;i++){float f=fract(T/P+float(i)/3.);float w=sin(3.14159*f);w*=w;',
    '    acc+=texture2D(uTex,p-vel*(f-.5)).rgb*w;ws+=w;}',
    '   vec3 adv=acc/ws;',
    '   float wisp=smoothstep(.45,.85,vn(vec2(p.x*7.-T*.09,p.y*20.))*.65+vn(vec2(p.x*15.-T*.15,p.y*44.))*.35);',
    '   adv=mix(adv,adv*1.03+vec3(.035,.035,.03),wisp*.55);',
    '   c0=mix(c0,adv,m.b);',
    '  }',
    '  col=c0;',
    // knipperen (man: achter de brillenglazen; vrouw)
    '  col=lid(col,p,vec2(.652,.2365),vec2(.0195,.0080),uBl.x);',
    '  col=lid(col,p,vec2(.744,.2355),vec2(.0195,.0080),uBl.y);',
    '  col=lid(col,p,vec2(.2355,.3260),vec2(.0180,.0078),uBl.z);',
    '  col=lid(col,p,vec2(.3085,.3285),vec2(.0175,.0078),uBl.w);',
    '  col=mix(fill,col,inside);',
    ' }',
    ' float vg=length((s-.5)*vec2(1.,.9));col*=1.-.16*smoothstep(.45,.85,vg);',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');

  /* ---------- maskers (schilderij-coordinaten) ---------- */
  var WOMAN = [[.135, .215], [.175, .195], [.24, .19], [.30, .205], [.335, .235], [.35, .29], [.352, .35], [.345, .42], [.338, .47], [.36, .52], [.375, .56], [.38, .63], [.37, .75], [.35, .9], [.33, 1.06], [-.06, 1.06], [-.06, .58], [.04, .55], [.12, .52], [.135, .46], [.128, .40], [.12, .32], [.122, .25]];
  var MAN = [[.585, .10], [.69, .083], [.78, .103], [.815, .17], [.84, .215], [.842, .30], [.81, .34], [.80, .37], [.88, .39], [.98, .41], [1.06, .43], [1.06, 1.06], [.42, 1.06], [.395, .80], [.398, .55], [.405, .42], [.50, .40], [.585, .37], [.582, .32], [.565, .26], [.56, .18]];
  var SKY = [[-.02, -.02], [1.02, -.02], [1.02, .255], [.98, .25], [.96, .272], [.885, .279], [.875, .325], [.845, .325], [.84, .30], [.845, .22], [.815, .15], [.79, .105], [.69, .082], [.60, .098], [.583, .14], [.575, .19], [.44, .033], [.25, .188], [.21, .182], [.15, .183], [.10, .195], [.05, .20], [-.02, .20]];
  var TREES_L = [[-.02, .205], [.05, .19], [.10, .182], [.16, .178], [.21, .182], [.25, .193], [.24, .245], [.14, .262], [-.02, .265]];
  var TREES_R = [[.835, .33], [.86, .322], [.884, .33], [.887, .45], [.835, .42]];
  var TREES_R2 = [[.965, .262], [.99, .248], [1.02, .25], [1.02, .30], [.965, .29]];
  // hoofdmaskers: ruim aan de kant waar het hoofd naartoe kantelt, zodat de schedel er niet uit valt
  var HEAD_WP = [[.105, .25], [.12, .21], [.17, .192], [.24, .186], [.30, .202], [.336, .232], [.352, .29], [.354, .35], [.347, .42], [.33, .47], [.30, .50], [.17, .50], [.13, .46], [.112, .40], [.102, .32]];
  var HEAD_MP = [[.588, .098], [.69, .072], [.80, .088], [.845, .15], [.865, .215], [.862, .30], [.83, .345], [.79, .39], [.75, .42], [.63, .42], [.595, .37], [.588, .32], [.576, .26], [.572, .18]];
  var CURTAIN = [[.406, .254], [.406, .15], [.418, .115], [.44, .097], [.462, .115], [.474, .15], [.474, .254]];

  function buildMasks() {
    var MW = 512, MH = Math.round(512 / PA);
    var cv = document.createElement('canvas'); cv.width = MW; cv.height = MH;
    var cx = cv.getContext('2d', { willReadFrequently: true });
    function shape(polys, cut) {
      cx.fillStyle = '#000'; cx.fillRect(0, 0, MW, MH);
      cx.fillStyle = '#fff';
      polys.forEach(function (p) { cx.beginPath(); p.forEach(function (q, i) { cx[i ? 'lineTo' : 'moveTo'](q[0] * MW, q[1] * MH); }); cx.closePath(); cx.fill(); });
      if (cut) { cx.fillStyle = '#000'; cut.forEach(function (p) { cx.beginPath(); p.forEach(function (q, i) { cx[i ? 'lineTo' : 'moveTo'](q[0] * MW, q[1] * MH); }); cx.closePath(); cx.fill(); }); }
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
    var wom = blur(shape([WOMAN]), 14, 3);
    var man = blur(shape([MAN]), 14, 3);
    var hw = blur(shape([HEAD_WP]), 6, 2);
    var hm = blur(shape([HEAD_MP]), 6, 2);
    var sky = blur(shape([SKY]), 5, 2);
    var tre = blur(shape([TREES_L, TREES_R, TREES_R2], [WOMAN, MAN]), 3, 2);
    var cur = blur(shape([CURTAIN]), 2, 2);
    var A = new Uint8Array(MW * MH * 4), B = new Uint8Array(MW * MH * 4);
    for (var i = 0; i < MW * MH; i++) {
      A[i * 4] = wom[i] * 255; A[i * 4 + 1] = man[i] * 255; A[i * 4 + 2] = sky[i] * 255; A[i * 4 + 3] = tre[i] * 255;
      B[i * 4] = cur[i] * 255; B[i * 4 + 1] = hw[i] * 255; B[i * 4 + 2] = hm[i] * 255; B[i * 4 + 3] = 255;
    }
    return { w: MW, h: MH, a: A, b: B };
  }

  /* ---------- sprites (eenmalig gebakken) ---------- */
  var HAND = '"Segoe Print","Bradley Hand","Marker Felt","Chalkboard SE","Comic Sans MS",cursive';
  var BLOCK = '"Arial Black","Arial Rounded MT Bold","Helvetica Neue",Arial,sans-serif';
  var RED = '#b4432f', INK = '#26304f';
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fitFont(g, txt, maxW, size, fam, weight) {
    g.font = (weight || '') + ' ' + size + 'px ' + fam;
    while (size > 10 && g.measureText(txt).width > maxW) { size -= 2; g.font = (weight || '') + ' ' + size + 'px ' + fam; }
    return size;
  }
  // papier-/verfkorrel: vlekjes en korte penseelhaaltjes, alleen binnen wat er al getekend is
  function grain(g, w, h, seed, n, amt) {
    var r = rng(seed);
    g.save(); g.globalCompositeOperation = 'source-atop';
    for (var i = 0; i < n; i++) {
      var dark = r() < .55;
      g.fillStyle = (dark ? 'rgba(70,45,20,' : 'rgba(255,250,235,') + (amt * (.4 + r() * .6)).toFixed(3) + ')';
      g.fillRect(r() * w, r() * h, .8 + r() * 1.8, .8 + r() * 1.8);
    }
    g.lineCap = 'round';
    for (i = 0; i < n / 5; i++) {
      var x = r() * w, y = r() * h, L = 6 + r() * 16, a = -.25 + r() * .5;
      g.strokeStyle = (r() < .5 ? 'rgba(80,50,25,' : 'rgba(255,248,230,') + (amt * .7 * (.3 + r() * .7)).toFixed(3) + ')';
      g.lineWidth = .7 + r() * 1.6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
    }
    g.restore();
  }
  function pin(g, x, y, R) {                // rode punaise
    g.save();
    g.fillStyle = 'rgba(30,10,5,.35)'; g.beginPath(); g.ellipse(x + R * .25, y + R * .35, R * 1.05, R * .9, 0, 0, 7); g.fill();
    var gr = g.createRadialGradient(x - R * .35, y - R * .4, R * .1, x, y, R);
    gr.addColorStop(0, '#e98a72'); gr.addColorStop(.5, '#b3392a'); gr.addColorStop(1, '#6e1c14');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,240,225,.75)'; g.beginPath(); g.ellipse(x - R * .35, y - R * .38, R * .28, R * .18, -.6, 0, 7); g.fill();
    g.restore();
  }
  function drawTooth(g, x, y, s) {           // kies met twee wortels, glans en contour
    g.save(); g.translate(x, y); g.scale(s, s);
    g.beginPath();
    g.moveTo(-40, -30);
    g.bezierCurveTo(-46, -58, -18, -62, -10, -46);
    g.bezierCurveTo(-4, -38, 4, -38, 10, -46);
    g.bezierCurveTo(18, -62, 46, -58, 40, -30);
    g.bezierCurveTo(36, -6, 34, 6, 30, 26);
    g.bezierCurveTo(26, 50, 14, 56, 10, 36);
    g.bezierCurveTo(7, 18, 2, 10, 0, 10);
    g.bezierCurveTo(-2, 10, -7, 18, -10, 36);
    g.bezierCurveTo(-14, 56, -26, 50, -30, 26);
    g.bezierCurveTo(-34, 6, -36, -6, -40, -30);
    g.closePath();
    var gr = g.createLinearGradient(-40, -60, 40, 50);
    gr.addColorStop(0, '#fffdf6'); gr.addColorStop(.55, '#efeadf'); gr.addColorStop(1, '#c8c4b8');
    g.fillStyle = gr; g.fill();
    g.lineWidth = 5; g.strokeStyle = '#5f6672'; g.lineJoin = 'round'; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.95)';
    g.beginPath(); g.ellipse(-22, -36, 7, 12, -.5, 0, 7); g.fill();
    g.strokeStyle = 'rgba(95,102,114,.35)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-12, -20); g.quadraticCurveTo(0, -12, 12, -20); g.stroke();
    g.restore();
  }
  // Grant Wood als mini-portret: rond gezicht, ronde bril, tuinbroek, penseel in de hand (eenheid: straal 50)
  function drawPainter(g, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = 'round'; g.lineJoin = 'round';
    // hemd + schouders
    g.beginPath(); g.moveTo(-56, 60); g.lineTo(-52, 38); g.bezierCurveTo(-48, 24, -32, 19, -16, 16); g.lineTo(16, 16);
    g.bezierCurveTo(32, 19, 48, 24, 52, 38); g.lineTo(56, 60); g.closePath();
    var sg = g.createLinearGradient(-50, 16, 50, 60); sg.addColorStop(0, '#e6e2d2'); sg.addColorStop(1, '#a9aca4');
    g.fillStyle = sg; g.fill();
    // tuinbroek: borststuk + bandjes
    g.fillStyle = '#4a6688';
    g.beginPath(); g.moveTo(-18, 31); g.lineTo(18, 31); g.lineTo(21, 60); g.lineTo(-21, 60); g.closePath(); g.fill();
    g.strokeStyle = '#4a6688'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(-15, 33); g.lineTo(-31, 19); g.moveTo(15, 33); g.lineTo(31, 19); g.stroke();
    g.strokeStyle = 'rgba(230,215,170,.55)'; g.lineWidth = 1; g.setLineDash([2.2, 2]);
    g.beginPath(); g.moveTo(-15, 35); g.lineTo(15, 35); g.lineTo(17, 58); g.moveTo(-15, 35); g.lineTo(-17, 58); g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#d3a64e'; g.beginPath(); g.arc(-15, 33, 2.4, 0, 7); g.arc(15, 33, 2.4, 0, 7); g.fill();
    // verfvlekjes op de tuinbroek
    g.fillStyle = '#c4532f'; g.beginPath(); g.arc(-8, 47, 1.8, 0, 7); g.fill();
    g.fillStyle = '#e2b94a'; g.beginPath(); g.arc(6, 52, 1.6, 0, 7); g.fill();
    // nek + kraag
    g.fillStyle = '#c99a74'; g.fillRect(-7, 6, 14, 13);
    g.fillStyle = '#f4f1e6';
    g.beginPath(); g.moveTo(-10, 13); g.lineTo(0, 21); g.lineTo(-3, 24); g.lineTo(-14, 18); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(10, 13); g.lineTo(0, 21); g.lineTo(3, 24); g.lineTo(14, 18); g.closePath(); g.fill();
    // oren + hoofd (licht van links, zoals in het schilderij)
    g.save(); g.translate(0, 1.5); g.scale(.88, .88);
    g.fillStyle = '#d6a47c';
    g.beginPath(); g.ellipse(-18.5, -4, 3.6, 6, 0, 0, 7); g.ellipse(18.5, -4, 3.6, 6, 0, 0, 7); g.fill();
    var hg = g.createRadialGradient(-7, -12, 2, 0, -4, 25);
    hg.addColorStop(0, '#f3d0aa'); hg.addColorStop(.6, '#e0b089'); hg.addColorStop(1, '#bf8a66');
    g.fillStyle = hg; g.beginPath(); g.ellipse(0, -5, 18.5, 21.5, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(214,118,96,.2)';
    g.beginPath(); g.ellipse(-10, 3, 4.5, 3, 0, 0, 7); g.ellipse(10, 3, 4.5, 3, 0, 0, 7); g.fill();
    // haar, opzij gekamd met scheiding
    g.fillStyle = '#a77d4c';
    g.beginPath(); g.moveTo(-18.8, -8); g.bezierCurveTo(-21, -25, -9, -31, 1, -30.5); g.bezierCurveTo(12, -30, 20.5, -24, 18.8, -8);
    g.bezierCurveTo(17, -17, 10, -22, -4, -21.5); g.bezierCurveTo(-11, -21, -15.5, -16, -18.8, -8); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(214,176,118,.7)'; g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(-6, -27); g.quadraticCurveTo(6, -27, 15, -19); g.moveTo(-8, -24.5); g.quadraticCurveTo(4, -25, 13, -17); g.stroke();
    // wenkbrauwen, ogen, bril
    g.strokeStyle = '#7d5a37'; g.lineWidth = 1.7;
    g.beginPath(); g.moveTo(-13, -12.5); g.lineTo(-4, -13.3); g.moveTo(4, -13.3); g.lineTo(13, -12.5); g.stroke();
    g.fillStyle = '#2b231d'; g.beginPath(); g.arc(-8, -5.6, 1.6, 0, 7); g.arc(8, -5.6, 1.6, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(-8, -6, 6, 0, 7); g.arc(8, -6, 6, 0, 7); g.fill();
    g.strokeStyle = '#3b2e25'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(-8, -6, 6, 0, 7); g.moveTo(14, -6); g.arc(8, -6, 6, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(-2.2, -6.5); g.quadraticCurveTo(0, -8.5, 2.2, -6.5); g.moveTo(-14, -7); g.lineTo(-18.5, -8); g.moveTo(14, -7); g.lineTo(18.5, -8); g.stroke();
    // neus + mond (een klein, tevreden lachje)
    g.strokeStyle = '#a77251'; g.lineWidth = 1.3;
    g.beginPath(); g.moveTo(.5, -3); g.quadraticCurveTo(3, 3, -.5, 4.2); g.stroke();
    g.strokeStyle = '#94564a'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(-5.5, 9.5); g.quadraticCurveTo(0, 12.2, 5.5, 9.5); g.stroke();
    g.restore();
    // penseel in de hand, met rode verf
    g.strokeStyle = '#6a4328'; g.lineWidth = 3.6;
    g.beginPath(); g.moveTo(41, 50); g.lineTo(31.5, 4); g.stroke();
    g.strokeStyle = '#b7b4aa'; g.lineWidth = 4.2;
    g.beginPath(); g.moveTo(31.5, 5); g.lineTo(30.4, -1); g.stroke();
    g.fillStyle = '#2d2219';
    g.beginPath(); g.moveTo(28.4, -1); g.quadraticCurveTo(28.6, -9, 30, -12); g.quadraticCurveTo(32, -9, 32.4, -1.5); g.closePath(); g.fill();
    g.fillStyle = '#c24a2c';
    g.beginPath(); g.moveTo(28.6, -5); g.quadraticCurveTo(29, -10, 30, -12); g.quadraticCurveTo(31.5, -9, 32, -5.5); g.closePath(); g.fill();
    var fg = g.createRadialGradient(35, 34, 1, 37, 37, 8); fg.addColorStop(0, '#ecc19b'); fg.addColorStop(1, '#bf8b66');
    g.fillStyle = fg; g.beginPath(); g.ellipse(37.5, 37, 6.5, 7.5, -.3, 0, 7); g.fill();
    g.restore();
  }
  function painterBadge(g, x, y, R) {        // rond portretje met gouden randje (voor op stickers)
    g.save();
    g.fillStyle = 'rgba(40,25,10,.3)'; g.beginPath(); g.arc(x + 2, y + 3, R * 1.06, 0, 7); g.fill();
    g.beginPath(); g.arc(x, y, R, 0, 7); g.save(); g.clip();
    var bg = g.createLinearGradient(0, y - R, 0, y + R); bg.addColorStop(0, '#c9d6d0'); bg.addColorStop(1, '#ece3c8');
    g.fillStyle = bg; g.fillRect(x - R, y - R, 2 * R, 2 * R);
    drawPainter(g, x, y + R * .06, R / 50 * 1.08);
    g.restore();
    var rg = g.createLinearGradient(x - R, y - R, x + R, y + R); rg.addColorStop(0, '#f1d58f'); rg.addColorStop(.5, '#b98a3c'); rg.addColorStop(1, '#7c5822');
    g.strokeStyle = rg; g.lineWidth = R * .11; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke();
    g.restore();
  }
  // "HALLO ik ben"-naamsticker (groot, voor de close-ups)
  function bakeTag(kind) {
    var TW = 440, TH = 320, cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
    var g = cv.getContext('2d');
    var x = 18, y = 16, w = TW - 36, h = TH - 40, rad = 26;
    g.save();
    g.shadowColor = 'rgba(20,14,6,.42)'; g.shadowBlur = 16; g.shadowOffsetY = 7;
    rrect(g, x, y, w, h, rad); g.fillStyle = '#f7f1e3'; g.fill();
    g.restore();
    g.save(); rrect(g, x, y, w, h, rad); g.clip();
    g.fillStyle = RED; g.fillRect(x, y, w, 96);
    g.fillRect(x, y + h - 22, w, 22);
    var hg = g.createLinearGradient(0, y, 0, y + 96); hg.addColorStop(0, 'rgba(255,235,210,.16)'); hg.addColorStop(1, 'rgba(0,0,0,.10)');
    g.fillStyle = hg; g.fillRect(x, y, w, 96);
    var cg = g.createLinearGradient(x, 0, x + w, 0); cg.addColorStop(0, 'rgba(255,250,235,.10)'); cg.addColorStop(.3, 'rgba(255,255,255,0)'); cg.addColorStop(.85, 'rgba(0,0,0,0)'); cg.addColorStop(1, 'rgba(40,20,0,.10)');
    g.fillStyle = cg; g.fillRect(x, y, w, h);
    g.restore();
    g.fillStyle = '#fbf3e6'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    fitFont(g, 'HALLO', w - 60, 58, BLOCK, '900');
    g.fillText('HALLO', TW / 2, y + 62);
    g.font = '700 25px ' + BLOCK.replace('"Arial Black",', '');
    g.fillText('ik ben', TW / 2, y + 88);
    var bodyY = y + 96, bodyH = h - 118;
    if (kind === 'm') drawTooth(g, x + 70, bodyY + bodyH / 2 + 4, .95);
    else painterBadge(g, x + 70, bodyY + bodyH / 2 + 2, 52);
    g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'middle';
    var tx = x + 132, tw = w - 146;
    if (kind === 'm') {
      fitFont(g, 'de tandarts', tw, 50, HAND, '700');
      g.fillText('de tandarts', tx, bodyY + bodyH / 2 + 4);
    } else {
      var fs = Math.min(fitFont(g, 'de zus van', tw, 42, HAND, '700'), fitFont(g, 'de schilder', tw, 42, HAND, '700'));
      g.font = '700 ' + fs + 'px ' + HAND;
      g.fillText('de zus van', tx, bodyY + bodyH / 2 - fs * .55);
      g.fillText('de schilder', tx, bodyY + bodyH / 2 + fs * .6);
    }
    grain(g, TW, TH, kind === 'm' ? 11 : 22, 900, .07);
    pin(g, TW / 2, y + 12, 13);
    return cv;
  }
  // compacte sticker (icoon + een groot woord) voor als ze in de hoek hangen
  function bakeMini(kind) {
    var TW = 300, TH = 124, cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
    var g = cv.getContext('2d'), x = 10, y = 10, w = TW - 20, h = TH - 22;
    g.save(); g.shadowColor = 'rgba(20,14,6,.42)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
    rrect(g, x, y, w, h, 18); g.fillStyle = '#f7f1e3'; g.fill(); g.restore();
    g.save(); rrect(g, x, y, w, h, 18); g.clip();
    g.fillStyle = RED; g.fillRect(x, y, w, 15); g.fillRect(x, y + h - 9, w, 9);
    g.restore();
    var ic = kind === 'm' ? x + 54 : x + w - 56, cy = y + h / 2 + 3;
    if (kind === 'm') drawTooth(g, ic, cy, .55);
    else painterBadge(g, ic, cy, 31);
    var word = kind === 'm' ? 'tandarts' : 'zus';
    g.fillStyle = INK; g.textBaseline = 'middle'; g.textAlign = 'center';
    var tx0 = kind === 'm' ? x + 88 : x + 14, tw = w - 104;
    fitFont(g, word, tw, kind === 'm' ? 56 : 68, HAND, '700');
    g.fillText(word, tx0 + tw / 2, cy + 2);
    grain(g, TW, TH, kind === 'm' ? 33 : 44, 400, .07);
    pin(g, kind === 'm' ? x + 16 : x + w - 16, y + h / 2, 10);
    return cv;
  }
  // gouden ovale lijst met de schilder en een bordje "de schilder"
  var MEDW = 260, MEDH = 340;
  function bakeMedal() {
    var cv = document.createElement('canvas'); cv.width = MEDW; cv.height = MEDH;
    var g = cv.getContext('2d'), cx = 130, cy = 140, rx = 108, ry = 128;
    // bordje (achter de lijst)
    g.save(); g.shadowColor = 'rgba(20,12,4,.4)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
    rrect(g, 34, 272, 192, 54, 10); g.fillStyle = '#efe5cc'; g.fill(); g.restore();
    var pg = g.createLinearGradient(34, 272, 226, 326); pg.addColorStop(0, '#f2d892'); pg.addColorStop(1, '#8a6528');
    g.strokeStyle = pg; g.lineWidth = 5; rrect(g, 34, 272, 192, 54, 10); g.stroke();
    g.fillStyle = '#4a3220'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitFont(g, 'de schilder', 172, 36, HAND, '700');
    g.fillText('de schilder', 130, 300);
    // lijst
    g.save(); g.shadowColor = 'rgba(20,12,4,.45)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
    g.fillStyle = '#9a7130'; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.fill(); g.restore();
    var fg = g.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
    fg.addColorStop(0, '#f6dd98'); fg.addColorStop(.35, '#c89a48'); fg.addColorStop(.7, '#8f6726'); fg.addColorStop(1, '#5e4116');
    g.fillStyle = fg; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(60,40,10,.6)'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, rx - 9, ry - 9, 0, 0, 7); g.stroke();
    for (var i = 0; i < 30; i++) {                 // parelrand
      var a = i / 30 * Math.PI * 2, px = cx + Math.cos(a) * (rx - 5), py = cy + Math.sin(a) * (ry - 5);
      var lit = .5 + .5 * Math.cos(a + 2.3);
      g.fillStyle = 'rgba(' + Math.round(150 + 100 * lit) + ',' + Math.round(110 + 105 * lit) + ',' + Math.round(40 + 110 * lit) + ',.9)';
      g.beginPath(); g.arc(px, py, 3.4, 0, 7); g.fill();
    }
    // portret
    g.save(); g.beginPath(); g.ellipse(cx, cy, rx - 16, ry - 16, 0, 0, 7); g.clip();
    var bg = g.createLinearGradient(0, cy - ry, 0, cy + ry); bg.addColorStop(0, '#bccfcf'); bg.addColorStop(.6, '#e3dcc2'); bg.addColorStop(1, '#cdbf98');
    g.fillStyle = bg; g.fillRect(0, 0, MEDW, MEDH);
    drawPainter(g, cx, cy + 10, 1.72);
    var vg = g.createRadialGradient(cx, cy, ry * .55, cx, cy, ry);
    vg.addColorStop(0, 'rgba(40,25,10,0)'); vg.addColorStop(1, 'rgba(40,25,10,.38)');
    g.fillStyle = vg; g.fillRect(0, 0, MEDW, MEDH);
    g.restore();
    grain(g, MEDW, MEDH, 77, 1400, .08);
    return cv;
  }
  // tandartsspiegel (voorhoofdsreflector): bol, glanzend, met gaatje; licht van links
  function bakeMirror() {
    var S = 220, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    var g = cv.getContext('2d'), c = S / 2, R = S * .42;
    g.save(); g.shadowColor = 'rgba(20,10,0,.45)'; g.shadowBlur = 12; g.shadowOffsetX = 4; g.shadowOffsetY = 5;
    g.fillStyle = '#4d535b'; g.beginPath(); g.arc(c, c, R, 0, 7); g.fill(); g.restore();
    var rim = g.createLinearGradient(c - R, c - R, c + R, c + R); rim.addColorStop(0, '#efe9dc'); rim.addColorStop(.45, '#9a9a94'); rim.addColorStop(1, '#3f3f3c');
    g.fillStyle = rim; g.beginPath(); g.arc(c, c, R, 0, 7); g.fill();
    var gr = g.createRadialGradient(c - R * .42, c - R * .3, R * .05, c, c, R * .9);
    gr.addColorStop(0, '#fffaf0'); gr.addColorStop(.25, '#e2e1d8'); gr.addColorStop(.6, '#a5aca8'); gr.addColorStop(.9, '#6c726f'); gr.addColorStop(1, '#565b59');
    g.fillStyle = gr; g.beginPath(); g.arc(c, c, R * .86, 0, 7); g.fill();
    g.fillStyle = 'rgba(160,190,195,.3)'; g.beginPath(); g.ellipse(c + R * .2, c + R * .35, R * .5, R * .2, -.2, 0, 7); g.fill();
    g.fillStyle = '#1e1d1b'; g.beginPath(); g.arc(c, c, R * .12, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,250,240,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(c, c, R * .13, 3.4, 5.0); g.stroke();
    grain(g, S, S, 55, 500, .06);
    return cv;
  }
  function heartPath(g, s) {
    g.beginPath();
    g.moveTo(0, s * .38);
    g.bezierCurveTo(-s * .15, s * .22, -s * .52, s * .02, -s * .5, -s * .2);
    g.bezierCurveTo(-s * .48, -s * .44, -s * .14, -s * .5, 0, -s * .24);
    g.bezierCurveTo(s * .14, -s * .5, s * .48, -s * .44, s * .5, -s * .2);
    g.bezierCurveTo(s * .52, s * .02, s * .15, s * .22, 0, s * .38);
    g.closePath();
  }
  var ZIG = [[0, -.26], [-.06, -.14], [.05, -.04], [-.05, .07], [.04, .17], [-.02, .27], [0, .4]];
  function bakeHeart(part) {                 // part: 0 heel, -1 linkerhelft, 1 rechterhelft
    var S = 260, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    var g = cv.getContext('2d'), s = S * .86;
    g.translate(S / 2, S / 2 + S * .04);
    if (part) {
      g.beginPath(); g.moveTo(0, -S); g.lineTo(part * S, -S); g.lineTo(part * S, S); g.lineTo(0, S);
      for (var i = ZIG.length - 1; i >= 0; i--) g.lineTo(ZIG[i][0] * s, ZIG[i][1] * s);
      g.closePath(); g.clip();
    }
    g.save(); g.shadowColor = 'rgba(40,10,0,.42)'; g.shadowBlur = 14; g.shadowOffsetX = 4; g.shadowOffsetY = 6;
    heartPath(g, s); g.fillStyle = '#a8302b'; g.fill(); g.restore();
    var gr = g.createRadialGradient(-s * .2, -s * .2, s * .02, 0, 0, s * .55);
    gr.addColorStop(0, '#e27b67'); gr.addColorStop(.45, '#bf3e32'); gr.addColorStop(1, '#842020');
    heartPath(g, s); g.fillStyle = gr; g.fill();
    g.lineWidth = s * .022; g.strokeStyle = '#6b1a16'; g.stroke();
    g.setTransform(1, 0, 0, 1, 0, 0);
    grain(g, S, S, part ? 60 + part : 61, 700, .09);
    g.translate(S / 2, S / 2 + S * .04);
    g.fillStyle = 'rgba(255,238,220,.6)'; g.beginPath(); g.ellipse(-s * .28, -s * .22, s * .065, s * .032, -.7, 0, 7); g.fill();
    if (part) { g.strokeStyle = 'rgba(60,10,8,.8)'; g.lineWidth = s * .02; g.beginPath(); ZIG.forEach(function (z, i) { g[i ? 'lineTo' : 'moveTo'](z[0] * s, z[1] * s); }); g.stroke(); }
    return cv;
  }
  function ringStroke(g, cx, cy, R, w, a0, a1) {
    var gr = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    gr.addColorStop(0, '#f6e3a6'); gr.addColorStop(.3, '#d8ae4e'); gr.addColorStop(.6, '#a57a26'); gr.addColorStop(.8, '#e0bd6a'); gr.addColorStop(1, '#7c5718');
    g.lineWidth = w; g.strokeStyle = '#664612'; g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke();
    g.lineWidth = w * .78; g.strokeStyle = gr; g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke();
    g.lineWidth = w * .18; g.strokeStyle = 'rgba(255,250,230,.8)'; g.beginPath(); g.arc(cx, cy, R - w * .12, Math.max(a0, 3.5), Math.min(a1, 4.6)); g.stroke();
  }
  function bakeRings(which) {                // 0: twee in elkaar, 1: losse ring
    var S = 300, H = 200, cv = document.createElement('canvas'); cv.width = which ? 200 : S; cv.height = H;
    var g = cv.getContext('2d'), R = 62, w = 17;
    g.save(); g.shadowColor = 'rgba(30,20,0,.4)'; g.shadowBlur = 10; g.shadowOffsetX = 3; g.shadowOffsetY = 5;
    if (which) { ringStroke(g, 100, 100, R, w, 0, 7); g.restore(); grain(g, 200, H, 91, 200, .07); return cv; }
    var a = [S / 2 - 40, 100], b = [S / 2 + 40, 100];
    ringStroke(g, a[0], a[1], R, w, 0, 7);
    ringStroke(g, b[0], b[1], R, w, 0, 7);
    g.restore();
    g.save(); g.beginPath(); g.rect(S / 2 - 26, 0, 52, 100); g.clip();
    ringStroke(g, a[0], a[1], R, w, 0, 7);
    g.restore();
    grain(g, S, H, 92, 300, .07);
    return cv;
  }
  function bakeStar() {
    var S = 128, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    var g = cv.getContext('2d'), c = S / 2;
    var gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.12, 'rgba(255,250,225,.8)'); gr.addColorStop(.4, 'rgba(255,240,190,.18)'); gr.addColorStop(1, 'rgba(255,240,190,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(255,255,250,.95)';
    for (var k = 0; k < 2; k++) {
      g.save(); g.translate(c, c); g.rotate(k * Math.PI / 2);
      g.beginPath(); g.moveTo(-c, 0); g.quadraticCurveTo(0, -3, c, 0); g.quadraticCurveTo(0, 3, -c, 0); g.fill();
      g.restore();
    }
    return cv;
  }
  // rode verfstreep: punten langs een licht gebogen lijn met wisselende dikte + losse haren van het penseel
  function strokePts(x0, y0, x1, y1, bend, seed) {
    var r = rng(seed), pts = [];
    for (var i = 0; i <= 24; i++) {
      var f = i / 24, nx = -(y1 - y0), ny = x1 - x0, L = Math.sqrt(nx * nx + ny * ny);
      var b = Math.sin(f * Math.PI) * bend + (r() - .5) * .006;
      pts.push([lerp(x0, x1, f) + nx / L * b, lerp(y0, y1, f) + ny / L * b, .75 + .35 * Math.sin(f * Math.PI) - .25 * f]);
    }
    var dx = x1 - x0, dy = y1 - y0, dl = Math.sqrt(dx * dx + dy * dy);
    pts.n = [-dy / dl, dx / dl];
    return pts;
  }
  function bristles(seed) {
    var r = rng(seed), out = [], cols = ['#a52d25', '#b8382c', '#8a2019', '#c8503f', '#9c2a22', '#b33a2e'];
    for (var i = 0; i < 6; i++) out.push({ off: (i / 5 - .5) * .075 + (r() - .5) * .012, w: .014 + r() * .026, a: .55 + r() * .4, col: cols[i], s: r() * .08, e: r() * .14, d: r() * .1 });
    return out;
  }
  var XS1 = strokePts(-.40, -.36, .40, .38, .03, 5), XS2 = strokePts(.40, -.38, -.38, .36, -.025, 9);
  var BR1 = bristles(13), BR2 = bristles(17);

  /* ---------- plaatsing (schilderij-coordinaten) ---------- */
  var MED_U = .465, MED_V = 0.0, MED_HV = .215;          // lijstje: midden-boven, hoogte in schilderijhoogtes
  var TAG = {
    m: { t0: TAGM, f0: FLYM0, f1: FLYM1, big: [.455, .300], dock: [.872, .052], lift: .17, r0: -.06, r1: .04, side: 1, th: THM, med: [.89, .28] },
    w: { t0: TAGW, f0: FLYW0, f1: FLYW1, big: [.470, .320], dock: [.128, .112], lift: .10, r0: .06, r1: -.05, side: -1, th: THW, med: [.092, .353] }
  };

  (window.ANIMATIES = window.ANIMATIES || {})['098'] = window.TL_ANIM = {
    duur: DUUR,
    ondertitels: [
      { van: 250, tot: 2700, c: 'Hij: de tandarts van de schilder', zin: 0 },
      { van: 2700, tot: 5500, c: 'En zij? De zus van de schilder' },
      { van: 5650, tot: 8500, c: 'Dus geen getrouwd stel', zin: 1 },
      { van: 8500, tot: 11650, c: 'Ze stonden gewoon model' }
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
        ov.width = cv.width; ov.height = cv.height;
        ov.style.cssText = cv.style.cssText + ';pointer-events:none';
      }
      sizeCanvases();

      /* ---- WebGL (met nette terugval op 2D als het niet lukt) ---- */
      var gl = null, pr = null, vs = null, fs = null, buf = null, texs = [], U = {};
      try {
        gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false }) ||
             cv.getContext('experimental-webgl', { preserveDrawingBuffer: false });
        if (!gl) throw new Error('geen webgl');
        var sh = function (type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { var e = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(e); } return s; };
        vs = sh(gl.VERTEX_SHADER, VS); fs = sh(gl.FRAGMENT_SHADER, FS);
        pr = gl.createProgram();
        gl.attachShader(pr, vs); gl.attachShader(pr, fs);
        gl.linkProgram(pr);
        if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
        gl.useProgram(pr);
        buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        var loc = gl.getAttribLocation(pr, 'p');
        gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        var tc = document.createElement('canvas'); tc.width = 1024; tc.height = 1024;
        var tcg = tc.getContext('2d'); tcg.imageSmoothingEnabled = true; tcg.imageSmoothingQuality = 'high';
        tcg.drawImage(img, 0, 0, 1024, 1024);
        var tex = function (unit, src, w, h, mip) {
          var t = gl.createTexture(); texs.push(t); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
          else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
          else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        };
        var Mk = buildMasks();
        tex(0, tc, 0, 0, true); tex(1, Mk.a, Mk.w, Mk.h, false); tex(2, Mk.b, Mk.w, Mk.h, false);
        ['uTex', 'uM1', 'uM2', 'uRes', 'uHead', 'uBr', 'uGaze', 'uCam', 'uBl', 'uT', 'uA'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
        gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uM1, 1); gl.uniform1i(U.uM2, 2);
      } catch (err) {
        if (gl) {
          texs.forEach(function (x) { gl.deleteTexture(x); }); texs = [];
          if (buf) gl.deleteBuffer(buf); if (pr) gl.deleteProgram(pr); if (vs) gl.deleteShader(vs); if (fs) gl.deleteShader(fs);
          var lx = gl.getExtension('WEBGL_lose_context'); if (lx) lx.loseContext();
        }
        gl = null;
        var c2 = document.createElement('canvas'); box.replaceChild(c2, cv); cv = c2; sizeCanvases();
      }
      var g2 = gl ? null : cv.getContext('2d');

      var SP = {
        tagM: bakeTag('m'), tagW: bakeTag('w'), miniM: bakeMini('m'), miniW: bakeMini('w'),
        med: bakeMedal(), mirror: bakeMirror(), star: bakeStar(),
        heart: bakeHeart(0), heartL: bakeHeart(-1), heartR: bakeHeart(1),
        rings: bakeRings(0), ring: bakeRings(1)
      };

      // voorwaartse versie van de hoofdkanteling (voor dingen die aan het hoofd vastzitten)
      function fwd(u, v, piv, a) {
        var dx = (u - piv[0]) * PA, dy = v - piv[1], c = Math.cos(a), s = Math.sin(a);
        return [piv[0] + (c * dx - s * dy) / PA, piv[1] + s * dx + c * dy];
      }

      function render(tMs) {
        if (box.clientWidth !== W || box.clientHeight !== H) sizeCanvases();
        var t = cl(+tMs || 0, 0, DUUR + 2000), T = t / 1000;
        var c = camAt(t), vh = c[2], vw = vh * A / PA;
        var cu = vw >= 1 ? .5 : cl(c[0], vw / 2, 1 - vw / 2);
        var cvv = vh >= 1 ? .5 : cl(c[1], vh / 2, 1 - vh / 2);
        var hk = headK(t), aM = HEAD_M * hk, aW = HEAD_W * hk, gz = gaze(t);
        var bW = .0026 * Math.sin(T * 1.55), bM = .0022 * Math.sin(T * 1.3 + 1.1);
        var bm = blink(t, BLINK_M), bw = blink(t, BLINK_W);
        function fwdM(u, v) { var p = fwd(u, v, NECK_M, aM); p[1] -= (1 - v) * bM; return p; }

        if (gl) {
          gl.viewport(0, 0, cv.width, cv.height);
          gl.uniform2f(U.uRes, cv.width, cv.height);
          gl.uniform4f(U.uCam, cu, cvv, vw, vh);
          gl.uniform1f(U.uT, T);
          gl.uniform1f(U.uA, A);
          gl.uniform2f(U.uHead, aW, aM);
          gl.uniform2f(U.uGaze, gz[0], gz[1]);
          gl.uniform2f(U.uBr, bW, bM);
          gl.uniform4f(U.uBl, bm, bm, bw, bw);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        } else {
          g2.setTransform(1, 0, 0, 1, 0, 0);
          g2.fillStyle = '#c9c3aa'; g2.fillRect(0, 0, cv.width, cv.height);
          var pw = cv.width / vw, ph = cv.height / vh;
          g2.drawImage(img, (0 - cu) * pw + cv.width / 2, (0 - cvv) * ph + cv.height / 2, pw, ph);
        }

        /* ---------- overlay ---------- */
        var OW = ov.width, OH = ov.height, g = og;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, OW, OH);
        var kY = OH / vh;                                         // px per schilderijhoogte
        function SX(u) { return ((u - cu) / vw + .5) * OW; }
        function SY(v) { return ((v - cvv) / vh + .5) * OH; }
        var fade = 1 - sm(lin(t, FADE0, FADE1));
        function star(x, y, r, a) {
          if (a <= .01 || r <= 0) return;
          g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = cl(a, 0, 1);
          g.drawImage(SP.star, x - r, y - r, r * 2, r * 2); g.restore();
        }
        var fitK = Math.min(1, 1.25 / (A / 1.333));

        // --- lijstje met de schilder: zakt van boven, slingert even na ---
        var med = null;
        if (t > MED0 && fade > 0) {
          var mk = lin(t, MED0, MED1), mdrop = (1 - bounceOut(mk)) * -.32;
          var mrot = .10 * Math.sin((t - MED0) * .011) * Math.exp(-(t - MED0) / 420) + .012 * Math.sin(T * 1.3);
          var mh = MED_HV * kY, mw = mh * MEDW / MEDH;
          med = { x: SX(MED_U), y: SY(MED_V + mdrop), w: mw, h: mh, r: mrot };
        }
        function medPt(fx, fy) {                  // punt op het lijstje (fracties van de sprite) -> scherm
          var lx = (fx - .5) * med.w, ly = fy * med.h, cs = Math.cos(med.r), sn = Math.sin(med.r);
          return [med.x + cs * lx - sn * ly, med.y + sn * lx + cs * ly];
        }

        // --- naamstickers: ploppen groot op, vliegen later klein naar een hoek ---
        function tagState(d, big, mini) {
          if (t < d.t0 || fade <= 0) return null;
          var pk = lin(t, d.t0, d.t0 + 420), s = backOut(pk);
          var k = sm(lin(t, d.f0, d.f1)), lift = Math.sin(Math.PI * k) * d.lift;
          var u = lerp(d.big[0], d.dock[0], k), v = lerp(d.big[1], d.dock[1], k) - lift;
          var wpx = lerp(.33, .25, k) * OW * fitK;
          var rot = lerp(d.r0, d.r1, k) + (1 - pk) * d.side * .5 + .018 * Math.sin(T * 1.7 + d.side);
          var land = t - d.f1, wob = land > 0 ? .07 * Math.sin(land * .025) * Math.exp(-land / 260) : 0;
          var mixM = sm(lin(k, .46, .54));
          var hB = wpx * big.height / big.width, hM = wpx * mini.height / mini.width;
          var x = SX(u), y = SY(v), sc = s * (1 - .3 * Math.sin(Math.PI * k));
          // ankerpunt (punaise): boven in het midden (groot) of aan de kant van het lijstje (klein)
          var ax = lerp(0, -d.side * .413 * wpx, mixM), ay = lerp(-.406 * hB, 0, mixM);
          var cs = Math.cos(rot + wob), sn = Math.sin(rot + wob);
          return { x: x, y: y, w: wpx, hB: hB, hM: hM, rot: rot + wob, s: sc, pk: pk, k: k, mix: mixM,
                   ax: x + (cs * ax - sn * ay) * sc, ay: y + (sn * ax + cs * ay) * sc };
        }
        var sM = tagState(TAG.m, SP.tagM, SP.miniM), sW = tagState(TAG.w, SP.tagW, SP.miniW);

        // --- rode draadjes van de schilder naar elk van hen ---
        function thread(d, st) {
          if (!st || !med) return;
          var gk = lin(t, d.th, d.th + 320);
          if (gk <= 0) return;
          var a = medPt(lerp(.5, d.med[0], st.k), lerp(.95, d.med[1], st.k)), b = [st.ax, st.ay];
          var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy) || 1;
          var land = t - d.f1, tw = land > 0 ? .06 * Math.sin(land * .03) * Math.exp(-land / 300) : 0;
          var sag = (.035 + tw) * L;
          var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + sag;
          var n = 18, m = Math.max(1, Math.round(gk * n));
          var lw = Math.max(1.4, .0042 * kY);
          g.save(); g.globalAlpha = fade; g.lineCap = 'round'; g.lineJoin = 'round';
          for (var pass = 0; pass < 3; pass++) {
            g.strokeStyle = pass === 0 ? 'rgba(25,10,5,.28)' : pass === 1 ? '#9c2a22' : 'rgba(240,150,130,.55)';
            g.lineWidth = pass === 0 ? lw * 1.2 : pass === 1 ? lw : lw * .3;
            var ox = pass === 0 ? lw * .5 : 0, oy = pass === 0 ? lw * 1.1 : pass === 2 ? -lw * .22 : 0;
            g.beginPath();
            for (var i = 0; i <= m; i++) {
              var f = i / n, f1 = 1 - f;
              var px = f1 * f1 * a[0] + 2 * f1 * f * mx + f * f * b[0], py = f1 * f1 * a[1] + 2 * f1 * f * my + f * f * b[1];
              py += Math.sin(f * 23 + d.side) * lw * .25;            // wolletje: een tikje onregelmatig
              g[i ? 'lineTo' : 'moveTo'](px + ox, py + oy);
            }
            g.stroke();
          }
          g.restore();
        }
        thread(TAG.m, sM); thread(TAG.w, sW);

        function drawTag(st, big, mini, d) {
          if (!st) return;
          var aB = 1 - st.mix, aM = st.mix;
          g.save(); g.globalAlpha = fade * cl(st.pk * 3, 0, 1);
          g.translate(st.x, st.y); g.rotate(st.rot); g.scale(st.s, st.s);
          if (aB > .001) { g.globalAlpha = fade * cl(st.pk * 3, 0, 1) * aB; g.drawImage(big, -st.w / 2, -st.hB / 2, st.w, st.hB); }
          if (aM > .001) { g.globalAlpha = fade * aM; g.drawImage(mini, -st.w / 2, -st.hM / 2, st.w, st.hM); }
          g.restore();
          // "pats"-streepjes bij het opplakken
          var pf = lin(t, d.t0 + 140, d.t0 + 480);
          if (pf > 0 && pf < 1) {
            g.save(); g.translate(st.x, st.y); g.strokeStyle = 'rgba(255,248,220,' + (.9 * (1 - pf)).toFixed(3) + ')';
            g.lineWidth = Math.max(1.5, .006 * OW); g.lineCap = 'round';
            for (var i = 0; i < 8; i++) {
              var a = i / 8 * Math.PI * 2 + .3, r0 = st.w * (.52 + .25 * pf), r1 = r0 + st.w * .12 * (1 - pf);
              g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 * .75); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1 * .75); g.stroke();
            }
            g.restore();
          }
        }

        // --- tandartsspiegel op het voorhoofd van de man ---
        if (t > MIR0 && fade > 0) {
          var dk = bounceOut(lin(t, MIR0, MIR1)), drop = (1 - dk) * -.34;
          var hp = fwdM(.69, .166);
          var L = fwdM(.607, .205), Rr = fwdM(.773, .205), Cc = fwdM(.69, .153);
          g.save(); g.globalAlpha = fade * sm(lin(t, MIR0, MIR0 + 120));
          g.translate(0, drop * kY);
          // hoofdband: loopt taps toe en vervaagt aan de uiteinden, alsof hij om het hoofd buigt
          var bx0 = SX(L[0]), by0 = SY(L[1]), bx1 = SX(Rr[0]), by1 = SY(Rr[1]), bcx = SX(Cc[0]), bcy = SY(Cc[1]);
          var bw0 = .0068 * kY;
          var bandPath = function (off, wmul) {
            var top = [], bot = [];
            for (var i = 0; i <= 16; i++) {
              var f = i / 16, f1 = 1 - f;
              var px = f1 * f1 * bx0 + 2 * f1 * f * bcx + f * f * bx1, py = f1 * f1 * by0 + 2 * f1 * f * bcy + f * f * by1;
              var tx = 2 * f1 * (bcx - bx0) + 2 * f * (bx1 - bcx), ty = 2 * f1 * (bcy - by0) + 2 * f * (by1 - bcy), tl = Math.sqrt(tx * tx + ty * ty) || 1;
              var hw = bw0 * wmul * (.35 + .65 * Math.pow(Math.sin(Math.PI * f), .5));
              var nx = -ty / tl, ny = tx / tl;
              top.push([px + nx * hw, py + ny * hw + off]); bot.push([px - nx * hw, py - ny * hw + off]);
            }
            g.beginPath(); g.moveTo(top[0][0], top[0][1]);
            for (i = 1; i < top.length; i++) g.lineTo(top[i][0], top[i][1]);
            for (i = bot.length - 1; i >= 0; i--) g.lineTo(bot[i][0], bot[i][1]);
            g.closePath();
          };
          var endGrad = function (r, gg, b, a) {
            var gr = g.createLinearGradient(bx0, 0, bx1, 0);
            gr.addColorStop(0, 'rgba(' + r + ',' + gg + ',' + b + ',0)'); gr.addColorStop(.16, 'rgba(' + r + ',' + gg + ',' + b + ',' + a + ')');
            gr.addColorStop(.84, 'rgba(' + r + ',' + gg + ',' + b + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + r + ',' + gg + ',' + b + ',0)');
            return gr;
          };
          bandPath(.004 * kY, 1.15); g.fillStyle = endGrad(25, 15, 8, .28); g.fill();
          bandPath(0, 1); g.fillStyle = endGrad(44, 42, 40, 1); g.fill();
          bandPath(-.0035 * kY, .25); g.fillStyle = endGrad(215, 205, 190, .35); g.fill();
          // spiegel
          var mr = .031 * kY, mx = SX(hp[0]), my = SY(hp[1]);
          g.translate(mx, my); g.rotate(aM + .05 * Math.sin((t - MIR1) * .012) * Math.exp(-Math.max(0, t - MIR1) / 300));
          g.drawImage(SP.mirror, -mr * 1.19, -mr * 1.19, mr * 2.38, mr * 2.38);
          var sw = lin(t, 1150, 1600) + lin(t, 2250, 2700);
          var swp = sw % 1;
          if (swp > 0 && swp < 1) {
            g.save(); g.beginPath(); g.arc(0, 0, mr * .86, 0, 7); g.clip();
            g.globalCompositeOperation = 'lighter';
            g.fillStyle = 'rgba(255,250,235,.5)'; g.rotate(-.6);
            g.fillRect(lerp(-mr * 1.6, mr * 1.6, swp) - mr * .12, -mr * 1.5, mr * .24, mr * 3);
            g.restore();
            star(-mr * .3, -mr * .35, mr * 1.6 * Math.sin(Math.PI * swp), 1);
          }
          g.restore();
        }

        drawTag(sM, SP.tagM, SP.miniM, TAG.m);
        if (sM && t < TAGM + 1300) {                 // de kies op de sticker fonkelt
          var tk = lin(t, TAGM + 450, TAGM + 1100), cs0 = Math.cos(sM.rot), sn0 = Math.sin(sM.rot);
          var lx0 = -sM.w * .30, ly0 = sM.hB * .02;
          star(sM.x + cs0 * lx0 - sn0 * ly0, sM.y + sn0 * lx0 + cs0 * ly0, sM.w * .14 * Math.sin(Math.PI * tk), 1);
        }
        drawTag(sW, SP.tagW, SP.miniW, TAG.w);

        if (med) {
          g.save(); g.globalAlpha = fade * sm(lin(t, MED0, MED0 + 150));
          g.translate(med.x, med.y); g.rotate(med.r);
          g.drawImage(SP.med, -med.w / 2, 0, med.w, med.h);
          g.restore();
          // brillenglazen van de schilder blinken als het bord compleet is
          var gk2 = lin(t, 5350, 5900);
          if (gk2 > 0 && gk2 < 1) { var gp = medPt(.56, .40); star(gp[0], gp[1], med.h * .16 * Math.sin(Math.PI * gk2), fade); }
        }

        // --- hart + trouwringen tussen hen in, doorgestreept, breekt ---
        if (t > RING0 && t < SPLIT + 1600) {
          var ap = backOut(lin(t, RING0, RING0 + 450));
          var gx = SX(.457), gy = SY(.345), sz = .165 * kY;
          var bob = Math.sin(T * 2.2) * .015 * sz;
          var clink = Math.sin(lin(t, 6300, 6650) * Math.PI * 4) * (1 - lin(t, 6300, 6650)) * .05 * sz;
          var after = t >= SPLIT ? (t - SPLIT) / 1000 : 0, gal = 1 - sm(lin(t, SPLIT + 200, SPLIT + 750));
          var shake = (t > X1 && t < SPLIT) ? Math.sin(t * .09) * .012 * sz : 0;
          g.save(); g.translate(gx + shake, gy + bob); g.globalAlpha = gal;
          if (t < SPLIT) {
            g.save(); g.scale(ap, ap);
            g.drawImage(SP.heart, -sz * .5, -sz * .78, sz, sz);
            var rw = sz * .78, rh = rw * SP.rings.height / SP.rings.width;
            g.translate(0, sz * .08);
            g.drawImage(SP.rings, -rw / 2 + clink, -rh / 2, rw, rh);
            var ck = lin(t, CRACK, SPLIT);
            if (ck > 0) {
              var hs = sz * .86;
              g.strokeStyle = 'rgba(55,8,6,.9)'; g.lineWidth = sz * .018; g.lineJoin = 'round';
              g.beginPath();
              var n = Math.ceil(ck * (ZIG.length - 1));
              for (var zi = 0; zi <= n; zi++) g[zi ? 'lineTo' : 'moveTo'](ZIG[zi][0] * hs, ZIG[zi][1] * hs - sz * .32);
              g.stroke();
            }
            g.restore();
          } else {
            var gy2 = after * after * 1.1 * sz, spin = after * 1.6;
            var hd = sz * (.06 + .45 * after);
            g.save(); g.translate(-hd, -sz * .28 + gy2 * .8); g.rotate(-spin * .6); g.drawImage(SP.heartL, -sz * .5, -sz * .5, sz, sz); g.restore();
            g.save(); g.translate(hd, -sz * .28 + gy2 * .85); g.rotate(spin * .55); g.drawImage(SP.heartR, -sz * .5, -sz * .5, sz, sz); g.restore();
            var rr = sz * .78 * 200 / 300, rd = sz * (.16 + .6 * after);
            g.save(); g.translate(-rd, sz * .08 + gy2 * 1.1); g.rotate(-spin * 1.4); g.drawImage(SP.ring, -rr / 2, -rr / 2, rr, rr); g.restore();
            g.save(); g.translate(rd, sz * .08 + gy2); g.rotate(spin * 1.2); g.drawImage(SP.ring, -rr / 2, -rr / 2, rr, rr); g.restore();
          }
          // rode verfstreep (X): een brede, half-dekkende laag plus losse penseelharen
          var paint = function (pts, br, p) {
            if (p <= 0) return;
            var N = pts.length - 1, S = sz * 1.3, nx = pts.n[0], ny = pts.n[1];
            g.lineCap = 'round'; g.lineJoin = 'round';
            var nb = Math.max(1, Math.round(p * N));
            g.strokeStyle = 'rgba(150,35,28,.42)';
            for (var i = 0; i < nb; i++) {
              var a = pts[i], b = pts[i + 1];
              g.lineWidth = sz * .085 * a[2];
              g.beginPath(); g.moveTo(a[0] * S, a[1] * S - sz * .1); g.lineTo(b[0] * S, b[1] * S - sz * .1); g.stroke();
            }
            for (var j = 0; j < br.length; j++) {
              var q = br[j], i0 = Math.round(q.s * N), i1 = N - Math.round(q.e * N);
              var pe = Math.min(i1, i0 + Math.round(cl((p - q.d) / (1 - q.d), 0, 1) * (i1 - i0)));
              if (pe <= i0) continue;
              g.strokeStyle = q.col; g.globalAlpha = gal * xo * q.a;
              var o = q.off * sz;
              for (i = i0; i < pe; i++) {
                a = pts[i]; b = pts[i + 1];
                var taper = Math.min(1, (i - i0 + 1) / 3) * Math.min(1, (i1 - i) / 4);
                g.lineWidth = Math.max(.8, sz * q.w * a[2] * (.4 + .6 * taper));
                g.beginPath(); g.moveTo(a[0] * S + nx * o, a[1] * S + ny * o - sz * .1); g.lineTo(b[0] * S + nx * o, b[1] * S + ny * o - sz * .1); g.stroke();
              }
            }
            g.globalAlpha = gal * xo;
          };
          var xo = 1 - sm(lin(t, SPLIT, SPLIT + 350));
          if (xo > 0) {
            g.save(); g.globalAlpha = gal * xo; g.translate(0, after * after * .8 * sz);
            paint(XS1, BR1, lin(t, X0, X0 + 200)); paint(XS2, BR2, lin(t, X0 + 230, X1));
            g.restore();
          }
          g.restore();
          if (t > RING0 + 300 && t < RING0 + 900) star(gx - sz * .2, gy + sz * .02, sz * .35 * Math.sin(Math.PI * lin(t, RING0 + 300, RING0 + 900)), 1);
        }

        // --- slot: een rustig glimpje langs de hooivork (als een tandartshaakje) ---
        var fk = lin(t, 10500, 11350);
        if (fk > 0 && fk < 1) {
          var fv = lerp(.43, .70, sm(fk)), fx = SX(.533), fy = SY(fv), fr = .05 * kY * Math.sin(Math.PI * fk);
          g.save(); g.globalCompositeOperation = 'lighter';
          var fgr = g.createLinearGradient(fx, fy - fr * 2, fx, fy + fr * 2);
          fgr.addColorStop(0, 'rgba(255,255,255,0)'); fgr.addColorStop(.5, 'rgba(255,255,245,.42)'); fgr.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = fgr; g.fillRect(fx - .004 * kY, fy - fr * 2, .008 * kY, fr * 4);
          g.restore();
          star(fx, fy, fr, .7);
        }
      }
      return {
        render: render,
        destroy: function () {
          if (gl) {
            texs.forEach(function (x) { gl.deleteTexture(x); });
            gl.deleteBuffer(buf); gl.deleteProgram(pr); gl.deleteShader(vs); gl.deleteShader(fs);
            var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
          }
          cv.remove(); ov.remove(); box.style.position = hadPos;
        }
      };
    }
  };
})();
