/* Tijdlijst - animatie 077 "De sterrennacht" (Van Gogh, 1889) - variant A "Levend doek"
   Eén WebGL-fragmentshader laat het schilderij zelf bewegen (flowmap-advectie langs de wervels,
   een cipres die als een vlam brandt, sterren die één voor één aanspringen), gezien door een
   geschilderd gestichtsraam met ijzeren tralies waarvan de vleugels naar je toe openzwaaien.
   Daarna vliegen we naar buiten: het dorp ontbreekt eerst en wordt er dan bij geschilderd,
   de kerktoren als laatste, die daarna oplicht.  render(t) is een pure functie van t. */
(function () {
  'use strict';
  var PA = 820 / 649;            // beeldverhouding schilderij

  /* ---------- tijdlijn-helpers (pure functies van t in ms) ---------- */
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lin(t, a, b) { return cl((t - a) / (b - a), 0, 1); }
  function sm(x) { return x * x * (3 - 2 * x); }
  function ein(x) { return x * x * x; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- camera: één doorlopende spline (Hermite, snelheden uit de buren) ----------
     [t, u, v, zoom]; zoom wordt in log-ruimte geïnterpoleerd */
  var CAM = [
    [0,     .490, .425, 1.03],
    [2200,  .515, .390, 1.045],
    [3600,  .510, .470, 1.10],
    [4900,  .560, .625, 1.32],
    [6400,  .690, .715, 1.80],
    [8800,  .610, .752, 2.12],
    [11900, .500, .500, 1.035]
  ];
  var CAMT = (function () {   // tangenten per sleutel (eenheden per ms)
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
    if (t >= CAM[n - 1][0]) {
      var L = CAM[n - 1], e = (t - L[0]) / 1000;
      return [L[1], L[2], L[3] * (1 + .005 * Math.sin(e * 1.3))];   // rustig ademen
    }
    for (var i = 0; i < n - 1; i++) {
      var a = CAM[i], b = CAM[i + 1];
      if (t <= b[0]) {
        var dt = b[0] - a[0], k = (t - a[0]) / dt, k2 = k * k, k3 = k2 * k;
        var h00 = 2 * k3 - 3 * k2 + 1, h10 = k3 - 2 * k2 + k, h01 = -2 * k3 + 3 * k2, h11 = k3 - k2;
        var ta = CAMT[i], tb = CAMT[i + 1];
        var u = h00 * a[1] + h10 * dt * ta[0] + h01 * b[1] + h11 * dt * tb[0];
        var v = h00 * a[2] + h10 * dt * ta[1] + h01 * b[2] + h11 * dt * tb[1];
        var lz = h00 * Math.log(a[3]) + h10 * dt * ta[2] + h01 * Math.log(b[3]) + h11 * dt * tb[2];
        return [u, v, Math.exp(lz)];
      }
    }
  }

  /* ---------- raam (W-ruimte: x in beeldhoogtes vanaf het midden, y omlaag, -.5..+.5) ---------- */
  var YT = -.385, YB = .265;          // bovenkant / onderkant van de raamopening
  function frameScale(t) { return 1 + .12 * (1 - sm(lin(t, 0, 1700))) + 5.2 * ein(lin(t, 4500, 6150)); }
  function frameAlpha(t) { return 1 - sm(lin(frameScale(t), 2.0, 4.6)); }
  function openAng(t) { return 1.42 * lerp(.17, 1, sm(lin(t, 0, 1900))); }

  /* ---------- het dorp ---------- */
  var V0 = 7250, V1 = 8850;     // dorp wordt geschilderd (van rechts naar links)
  var S0 = 9000, S1 = 9480;     // kerktoren wordt omhoog geschilderd
  function villageProg(t) { return lin(t, V0, V1); }
  function spireProg(t) { return sm(lin(t, S0, S1)); }
  function revealFront(u) { return .76 * cl((.99 - u) / .60, 0, 1) + .15; }   // moet kloppen met de shader

  // verlichte ramen in het dorp (u, v)
  var LIGHTS = [[.484, .857], [.604, .927], [.685, .856], [.736, .826], [.791, .869], [.817, .913], [.888, .917]];
  // sterren: u, v, straal (v-eenheden), fase
  var STARS = [
    [.105, .040, .040, 0.0], [.229, .028, .026, 1.3], [.347, .036, .030, 2.1], [.415, .066, .027, 4.0],
    [.236, .172, .040, 0.7], [.604, .074, .042, 3.1], [.706, .226, .045, 5.2], [.325, .330, .033, 2.6],
    [.356, .535, .070, 1.8], [.130, .478, .040, 4.4], [.045, .452, .028, 3.7], [.905, .170, .105, 0.0]
  ];
  var STAR_ORDER = [4, 1, 7, 2, 9, 5, 10, 0, 6, 3, 8, 11];   // volgorde waarin ze aanspringen (maan als laatste)
  function starOn(i, t) { var o = STAR_ORDER.indexOf(i); return lin(t, 120 + o * 105, 120 + o * 105 + 520); }

  // penseelpunt (schilderij-coordinaten); null als hij niet zichtbaar is
  function brushU(p) { return cl(.99 - (p - .17) * .79, .40, 1.08); }
  function brushV(p) { return .862 - .052 * Math.sin(p * Math.PI * 2 * 5.0) - .012 * Math.sin(p * 41.0); }
  function brushAt(t) {
    var vis = lin(t, 6950, 7250) * (1 - lin(t, S1 + 20, S1 + 330));
    if (vis <= 0) return null;
    var u, v, lift = 0, wet = 0;
    if (t < V0 + 272) {                       // komt van rechts het beeld in
      var k = sm(lin(t, 6950, V0 + 272));
      u = lerp(1.10, brushU(.17), k); v = lerp(.80, brushV(.17), k);
    } else if (t < V1) {                      // zigzag over het dorp, van rechts naar links
      var p = villageProg(t);
      u = brushU(p); v = brushV(p); wet = 1;
    } else if (t < S0) {                      // naar de voet van de toren
      var k2 = sm(lin(t, V1, S0));
      u = lerp(brushU(1), .569, k2); v = lerp(brushV(1), .80, k2) - .03 * Math.sin(k2 * Math.PI);
    } else if (t < S1) {                      // toren omhoog
      var k3 = spireProg(t);
      u = lerp(.569, .5660, k3) + .002 * Math.sin(k3 * 20.0) * (1 - k3); v = .805 - .185 * k3; wet = 1;
    } else {                                  // tilt zich van het doek
      var k4 = sm(lin(t, S1, S1 + 330));
      u = .566 + .03 * k4; v = .62 - .035 * k4; lift = k4;
    }
    return { u: u, v: v, vis: vis, lift: lift, wet: wet };
  }

  /* ---------- shaders ---------- */
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform sampler2D uTex,uM1,uM2,uTexN,uRoom,uSash;',
    'uniform vec2 uRes,uRR;uniform vec4 uCam,uWin;uniform float uT,uOpen,uFS,uFA,uRev,uSp,uGlow,uFlow;',
    'uniform vec3 uLi[9];uniform vec4 uSt[12];uniform float uSo[12];',
    'const float PA=' + PA.toFixed(5) + ';',
    'float h11(float p){return fract(sin(p*127.1)*43758.5453);}',
    'float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
    'float tri(float x){return 1.-abs(fract(x*.5)*2.-1.);}',
    'float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}',
    'float bo(float x){float y=x-1.;return 1.+2.7*y*y*y+1.7*y*y;}',
    // wervel: tangentiële verplaatsing (uv per flow-cyclus)
    'vec2 vortex(vec2 uv,vec2 c,float R,float w){vec2 d=(uv-c)*vec2(PA,1.);float r2=dot(d,d);',
    ' return vec2(-d.y,d.x)*w*exp(-r2/(R*R))/vec2(PA,1.);}',
    'vec2 skyVel(vec2 uv){vec2 v=vec2(0.);',
    ' v+=vortex(uv,vec2(.475,.355),.135,.80);',
    ' v+=vortex(uv,vec2(.680,.470),.105,-.90);',
    ' v+=vortex(uv,vec2(.905,.170),.130,.22);',
    ' v+=vortex(uv,vec2(.300,.200),.090,.30);',
    ' v.x+=.036*exp(-pow((uv.y-.25)/.09,2.));',
    ' v.x-=.020*exp(-pow((uv.y-.56)/.06,2.))*smoothstep(.45,.65,uv.x);',
    ' v.y+=.009*sin(uv.x*9.+uv.y*4.);',
    ' return v;}',
    // leeg land waar later het dorp komt: bovenin olijfrijen uit het schilderij (per rij gevarieerd),
    // onderin een rustig, vlak veld met lange streken die van de heuvels geleend zijn
    'vec3 rowAt(vec2 uv,float iy,float fy){float hr=h11(iy+7.3);float sc=.75+.5*h11(iy+2.1);float mr=hr>.5?1.:-1.;',
    ' vec2 q=vec2(.645+.33*tri(mr*(uv.x-.40)*sc/.33+hr*3.1),.716+fy*.064);return texture2D(uTexN,q).rgb;}',
    'vec3 emptyField(vec2 uv){',
    ' float ty=(uv.y-.770)/.058;float iy=floor(ty),fy=fract(ty);',
    ' vec3 rows=mix(rowAt(uv,iy-1.,fy+1.),rowAt(uv,iy,fy),smoothstep(0.,.35,fy))*.82;',
    ' vec2 hq=vec2(.62+(uv.x-.40)*.60,.566+(uv.y-.80)*.66);',
    ' vec3 hd=texture2D(uTexN,hq).rgb-texture2D(uTex,hq,2.5).rgb;',
    ' float g=smoothstep(.83,1.,uv.y);',
    ' vec3 fb=mix(vec3(.13,.19,.26),vec3(.06,.09,.18),g);',
    ' fb=mix(fb,vec3(.18,.24,.20),smoothstep(.3,.8,vn(uv*vec2(7.,22.)))*.55);',
    ' fb+=vec3(.10,.08,.02)*smoothstep(.62,.9,vn(uv*vec2(26.,60.)+3.))*(1.-g)*.8;',
    ' vec3 flt=fb+hd*.70;',
    ' float k=smoothstep(.815,.865,uv.y+(vn(vec2(uv.x*18.,4.))-.5)*.025);',
    ' return mix(rows,flt,k);}',
    'void main(){',
    ' vec2 s=vec2(gl_FragCoord.x/uRes.x,1.-gl_FragCoord.y/uRes.y);',
    ' vec2 uv=uCam.xy+(s-.5)*uCam.zw;',
    ' float T=uT;',
    ' vec4 m1=texture2D(uM1,uv);vec4 m2=texture2D(uM2,uv);',
    // sterren: demping van de flow, gloed, aanspringen
    ' float damp=0.,dimm=0.;vec3 glow=vec3(0.);',
    ' for(int i=0;i<12;i++){vec4 st=uSt[i];vec2 d=(uv-st.xy)*vec2(PA,1.);float r=length(d);float R=st.z;',
    '  if(r>R*3.2)continue;',
    '  float on=uSo[i];',
    '  float core=exp(-r*r/(R*R*.55));damp=max(damp,core);',
    '  float big=step(.09,R);',
    '  float pul=.55+.45*sin(T*(1.6+.35*h11(st.w))+st.w*2.);',
    '  float tw=pow(.5+.5*sin(T*(2.1+h11(st.w+1.))+st.w*5.),18.)*(1.-big);',     // af en toe een fonkeling
    '  float halo=exp(-r*r/(R*R*2.6))*(.20+.30*pul+.35*tw)*(1.-.35*big);',
    '  float a=atan(d.y,d.x);',
    '  float ring=exp(-pow((r-R*(1.18+.10*pul))/(R*.16),2.))*(.5+.5*sin(a*7.-T*(1.4+big)+st.w*3.));',
    '  float rays=exp(-r/(R*1.4))*pow(.5+.5*sin(a*4.+T*.9+st.w),24.)*(.25+.35*pul+.6*tw)*step(R,.05);',
    '  float lit=smoothstep(.05,.6,on);',
    '  glow+=(vec3(1.,.93,.55)*halo+vec3(.95,.97,.75)*ring*(.16+.12*pul)+vec3(1.,.97,.8)*rays*.5)*lit;',
    '  if(on<1.){',
    '   float fl=exp(-pow((r-R*(.25+2.0*on))/(R*.30),2.))*(1.-on)*step(.001,on)*1.1+exp(-r*r/(R*R*1.1))*sin(3.14159*on)*.75;',
    '   glow+=vec3(1.,.95,.72)*fl;',
    '   float rv=R*max(bo(on),0.)*1.1;',
    '   float show=1.-smoothstep(rv*.75,rv*1.5+.002,r);',
    '   dimm=max(dimm,exp(-r*r/(R*R*4.))*(1.-show)*(1.-on));}',
    ' }',
    ' glow*=1.-.85*m1.g;',
    // flowveld
    ' float sky=m1.r*(1.-.85*damp);',
    ' vec2 vel=skyVel(uv)*sky*uFlow;',
    ' float cy=m1.g;float hg=clamp((1.02-uv.y)/.97,0.,1.);',
    ' vec2 sway=vec2(cy*hg*hg*(.016*sin(T*1.55+uv.y*5.)+.007*sin(T*2.9+uv.y*13.+1.3)),0.);',
    ' vel+=vec2(.004*sin(uv.y*30.+T*2.),-.034)*cy*(.4+.6*hg);',           // vlammen kruipen omhoog
    ' vec2 wav=.0016*vec2(sin(uv.y*38.+T*1.7),cos(uv.x*31.-T*1.3))*(1.-cy)*(1.-m1.b*.7);',
    ' vec2 base=uv+sway+wav;',
    ' vec3 mean=texture2D(uTex,base,3.5).rgb;',
    ' float P=2.5;vec3 acc=vec3(0.);float w2=0.;',
    ' for(int i=0;i<3;i++){float f=fract(T/P+float(i)/3.);float w=sin(3.14159*f);w*=w;w*=w;',
    '  acc+=(texture2D(uTex,base-vel*(f-.5)).rgb-mean)*w;w2+=w*w;}',
    ' vec3 col=mean+acc/sqrt(w2)*(1.+.14*m1.r);',     // lichte contrastboost in de lucht: streken blijven scherp
    ' col=clamp(col,0.,1.);',
    ' col=mix(col,texture2D(uTex,base,5.5).rgb*.62+vec3(.0,.01,.05),dimm*.8);',    // ster staat nog uit
    // ---- het dorp: eerst leeg land, dan erbij geschilderd ----
    ' float vm=m1.b,sp=m1.a;',
    ' float fresh=0.;',
    ' if(vm>.001||sp>.001){',
    '  vec3 fld=emptyField(uv);',
    '  vec3 hil=col;',
    '  if(sp>.001){',          // torenspits weg: links/rechts ernaast interpoleren + structuur van ernaast
    '   float k=clamp((.81-uv.y)/.20,0.,1.);',
    '   float xl=mix(.551,.5650,k)-.007,xr=mix(.586,.5675,k)+.007;',
    '   vec3 cL=texture2D(uTex,vec2(xl,uv.y),2.5).rgb,cR=texture2D(uTex,vec2(xr,uv.y),2.5).rgb;',
    '   float kx=smoothstep(0.,1.,clamp((uv.x-xl)/(xr-xl),0.,1.));',
    '   vec2 dq=uv+vec2(.036,.0);',
    '   hil=mix(cL,cR,kx)+texture2D(uTexN,dq).rgb-texture2D(uTex,dq,2.5).rgb;}',
    // penseelstreken: overlappende, afgeronde streken (3x3 buren) die één voor één over het land vegen
    '  vec2 q=uv*vec2(PA,1.);float an=-.32,ca=cos(an),sa=sin(an);q=mat2(ca,sa,-sa,ca)*q;',
    '  vec2 cs=vec2(.066,.0155);float r0=floor(q.y/cs.y);float vis=0.;',
    '  for(int j=-1;j<=1;j++){float row=r0+float(j);float ox=h11(row)*cs.x;float c0=floor((q.x-ox)/cs.x);',
    '   for(int i=-1;i<=1;i++){vec2 id=vec2(c0+float(i),row);float hh=h21(id);',
    '    vec2 cc=vec2((id.x+.5)*cs.x+ox+(h21(id+3.1)-.5)*cs.x*.35,(row+.5)*cs.y+(h21(id+7.7)-.5)*cs.y*.4);',
    '    vec2 p=q-cc;float al=p.x/(cs.x*.66),ac=p.y/(cs.y*(.78+.25*h21(id+1.3)));',
    '    float ins=1.-smoothstep(.75,1.,al*al*al*al+ac*ac);',
    '    if(ins<=0.)continue;',
    '    float ux=(ca*cc.x+sa*cc.y)/PA;',
    '    float thr=clamp((.99-ux)/.60,0.,1.)*.76+hh*.12;',
    '    float spp=clamp((uRev-thr)/.10,0.,1.);',
    '    float a01=mod(row,2.)<1.?al*.5+.5:.5-al*.5;',
    '    float v=ins*smoothstep(a01-.12,a01+.12,spp*1.3-.08);',
    '    vis=max(vis,v);fresh=max(fresh,v*(1.-smoothstep(0.,.16,uRev-thr-.10)));}}',
    '  vis=max(vis,smoothstep(0.,.06,uRev-(clamp((.99-uv.x)/.60,0.,1.)*.76+.16)));',
    '  fresh*=vm;',
    // toren: van onder naar boven
    '  float sv=smoothstep(-.010,.010,uv.y-(.81-uSp*.205)+(vn(uv*vec2(200.,40.))-.5)*.016);',
    '  fresh=max(fresh,sv*(1.-smoothstep(.0,.25,uSp-(.81-uv.y)/.205))*sp*step(uSp,.999));',
    '  vec3 real=col;',
    '  col=mix(col,fld,vm*(1.-vis));',
    '  col=mix(col,mix(hil,real,sv),sp);',
    '  col+=fresh*vec3(.13,.13,.10);',          // natte verf glimt even
    ' }',
    // ramen gaan aan
    ' vec3 lit=vec3(0.);',
    ' for(int i=0;i<9;i++){vec3 L=uLi[i];if(L.z>0.){vec2 d=(uv-L.xy)*vec2(PA,1.);float r2=dot(d,d);',
    '  float fl=.85+.15*sin(T*7.+float(i)*2.1)*sin(T*3.3+float(i));',
    '  lit+=L.z*fl*(vec3(1.,.82,.35)*exp(-r2/.00009)*.9+vec3(1.,.7,.3)*exp(-r2/.0012)*.35);}}',
    // kerk + toren uitgelicht: warme gloed op de witte muren, gouden spits, lichtstralen uit de punt
    ' vec3 cg=vec3(0.);',
    ' if(uGlow>.001){',
    '  float body=m2.r,wide=m2.g;',
    '  cg+=vec3(1.,.78,.40)*body*smoothstep(.28,.75,lum(col))*.62;',
    '  cg+=vec3(1.,.70,.30)*wide*.20;',
    '  float sh=fract(T*.62);float shine=exp(-pow((uv.y-(.81-sh*.24))/.018,2.));',
    '  cg+=vec3(1.,.80,.42)*sp*(.28+.55*shine)*smoothstep(.3,.8,lum(col)+.2);',
    '  vec2 td=(uv-vec2(.5658,.630))*vec2(PA,1.);float tr=length(td);float ta=atan(td.y,td.x);',
    '  float up=smoothstep(.015,-.03,td.y);',
    '  float rays=pow(.5+.5*sin(ta*9.+T*.45),8.)*exp(-tr/.085)*(.55+.45*vn(vec2(tr*70.-T*3.,ta*4.)))*up;',
    '  float pul=.8+.2*sin(T*3.1);',
    '  float flare=exp(-tr*tr/.00007)+.55*exp(-abs(td.x)*260.)*exp(-abs(td.y)*28.)+.45*exp(-abs(td.y)*260.)*exp(-abs(td.x)*30.);',
    '  cg+=vec3(1.,.84,.46)*(rays*.55+flare*.9*pul+exp(-tr*tr/.0016)*.18);',
    '  cg*=uGlow;',
    '  col*=1.-.20*uGlow*(1.-clamp(wide*1.6,0.,1.))*(1.-clamp(lum(lit)*3.,0.,1.));',   // rest iets in de schaduw
    ' }',
    ' col=1.-(1.-col)*(1.-clamp(glow*(1.-.4*uGlow)+lit+cg,0.,1.));',
    // ---- gestichtsraam (schermruimte, W) ----
    ' if(uFA>.001){',
    '  float A=uRes.x/uRes.y;',
    '  vec2 W=vec2((s.x-.5)*A,s.y-.5)/uFS;',
    '  vec3 fc=col;',
    '  vec4 rm=texture2D(uRoom,(W+uRR)/(2.*uRR));',
    '  fc=mix(fc,rm.rgb,rm.a);',
    // vleugels zwaaien naar je toe open (echte perspectief-projectie, scharnier aan de buitenkant)
    '  float hw=uWin.x,yt=uWin.y,yb=uWin.z,yc=(yt+yb)*.5,F=1.6;',
    '  float th=uOpen,c=cos(th),sn=sin(th);',
    '  for(int k=0;k<2;k++){',
    '   float X=k==0?W.x:-W.x;',
    '   float den=F*c+X*sn;',
    '   if(abs(den)>.0001){',
    '    float d=F*(X+hw)/den;float lx=d/hw;',
    '    if(lx>=0.&&lx<=1.){',
    '     float scl=F/(F-d*sn);float Y=yc+(W.y-yc)/scl;',
    '     if(Y>yt&&Y<yb){',
    '      float ty=(Y-yt)/(yb-yt);',
    '      vec4 sa=texture2D(uSash,vec2(lx,ty));',
    '      vec3 fr=sa.rgb*(1.-.40*sn)+vec3(.30,.17,.05)*.35*sn*(1.-float(k))*(1.-ty*.5);',
    '      float refl=smoothstep(.05,.0,abs(lx*.9+ty*.55-.62+th*.35-float(k)*.12))*.13;',
    '      vec3 glass=fc*.92+vec3(.55,.66,.85)*refl+vec3(.02,.03,.05)*sn;',
    '      fc=mix(glass,fr,sa.a);',
    '     }',
    '    }',
    '   }',
    '  }',
    '  col=mix(col,fc,uFA);',
    ' }',
    ' float vg=length((s-.5)*vec2(1.,.9));col*=1.-.20*smoothstep(.45,.85,vg);',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');

  /* ---------- maskers (eenmalig, in schilderij-coordinaten) ---------- */
  var SKY = [[0, 0], [1, 0], [1, .515], [.95, .50], [.92, .505], [.88, .52], [.83, .535], [.79, .585], [.74, .62], [.70, .645], [.66, .63], [.62, .615], [.58, .615], [.53, .635], [.48, .66], [.43, .70], [.38, .72], [.12, .72], [.06, .70], [0, .69]];
  var CYP = [[.195, .045], [.203, .10], [.205, .19], [.213, .25], [.228, .30], [.238, .38], [.247, .44], [.252, .53], [.27, .56], [.282, .585], [.297, .575], [.312, .61], [.335, .67], [.355, .716], [.373, .77], [.395, .82], [.44, .886], [.46, .96], [.465, 1.0], [.135, 1.0], [.122, .92], [.117, .85], [.123, .77], [.13, .69], [.138, .616], [.143, .53], [.147, .43], [.150, .33], [.158, .32], [.172, .36], [.178, .27], [.183, .19], [.187, .08]];
  var VIL = [[.405, .80], [.45, .795], [.50, .79], [.553, .79], [.585, .79], [.62, .80], [.66, .81], [.70, .815], [.76, .825], [.82, .838], [.88, .845], [.94, .85], [1.01, .85], [1.01, 1.01], [.40, 1.01], [.395, .90]];
  var SPIRE = [[.551, .810], [.5545, .76], [.5585, .70], [.5615, .640], [.5638, .605], [.5687, .605], [.5715, .640], [.5755, .70], [.5805, .76], [.5860, .810]];
  var CHURCH = [[.494, .886], [.494, .832], [.512, .806], [.528, .800], [.546, .826], [.556, .806], [.560, .792], [.579, .792], [.588, .820], [.594, .858], [.594, .886]];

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
    var sky = blur(shape([SKY], [CYP]), 6, 2);
    var cyp = blur(shape([CYP]), 4, 2);
    var vil = blur(shape([VIL], [SPIRE, CYP]), 1, 2);
    var spr = blur(shape([SPIRE]), 1, 2);
    var chB = blur(shape([CHURCH]), 3, 2);
    var chW = blur(shape([CHURCH, SPIRE]), 14, 3);
    var A = new Uint8Array(MW * MH * 4), B = new Uint8Array(MW * MH * 4);
    for (var i = 0; i < MW * MH; i++) {
      A[i * 4] = sky[i] * 255; A[i * 4 + 1] = cyp[i] * 255; A[i * 4 + 2] = vil[i] * 255; A[i * 4 + 3] = spr[i] * 255;
      B[i * 4] = chB[i] * 255; B[i * 4 + 1] = Math.min(1, chW[i] * 2.2) * 255; B[i * 4 + 2] = 0; B[i * 4 + 3] = 255;
    }
    return { w: MW, h: MH, a: A, b: B };
  }

  /* ---------- geschilderde kamer: muur, dagkanten, kozijn, vensterbank, tralies, lamplicht ----------
     getekend in W-ruimte: x in [-XR,XR], y in [-YR,YR] (y omlaag) */
  function dab(c, x, y, len, ang, w, col, bend) {
    var dx = Math.cos(ang) * len / 2, dy = Math.sin(ang) * len / 2;
    c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x - dx, y - dy);
    c.quadraticCurveTo(x - dy * bend, y + dx * bend, x + dx, y + dy); c.stroke();
  }
  function bakeRoom(TW, TH, XR, YR, hw) {
    var cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
    var c = cv.getContext('2d'), r = rng(1889);
    var X = function (x) { return (x + XR) / (2 * XR) * TW; }, Y = function (y) { return (y + YR) / (2 * YR) * TH; };
    var u = TH / 520, pick = function (a) { return a[(r() * a.length) | 0]; };
    c.lineCap = 'round';
    var I = { l: -hw - .032, r: hw + .032, t: YT - .030, b: YB + .014 };          // kozijn (buitenrand)
    var O = { l: -hw - .092, r: hw + .092, t: YT - .075, b: YB + .040 };          // muuropening (dagkanten)
    // muur: donker ultramarijn met streken in een vloeiend veld, maanlicht rond de opening
    c.fillStyle = '#0f1828'; c.fillRect(0, 0, TW, TH);
    var wallC = ['#121c2e', '#152136', '#19263f', '#142034', '#1b2a44', '#162628', '#1a2a33', '#1e2d48', '#101826'];
    var wallL = ['#243b5e', '#2b456d', '#223857', '#314d78', '#3a5684'];
    var g, A2 = XR - .03;
    var field = function (x, y) { return Math.PI / 2 + .55 * Math.sin(x / (70 * u) + .6 * Math.sin(y / (52 * u))) + .25 * Math.sin(y / (31 * u)); };
    var N = Math.round(TW * TH / 90);
    for (var i = 0; i < N; i++) {
      var x = r() * TW, y = r() * TH;
      var dxo = Math.max(X(O.l) - x, x - X(O.r), 0), dyo = Math.max(Y(O.t) - y, y - Y(O.b), 0);
      if (dxo === 0 && dyo === 0) continue;
      var near = Math.exp(-Math.sqrt(dxo * dxo + dyo * dyo) / (38 * u));
      dab(c, x, y, (14 + r() * 18) * u, field(x, y) + (r() - .5) * .3, (3.5 + r() * 3) * u, r() < near * .6 ? pick(wallL) : pick(wallC), .18);
    }
    // dagkanten (diepte van de muur): links door de maan beschenen, rechts en boven donker
    function jamb(pts, base, cols, ang, n, lenK) {
      c.save(); c.beginPath(); pts.forEach(function (p, k) { c[k ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1])); }); c.closePath(); c.fillStyle = base; c.fill(); c.clip();
      var bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
      pts.forEach(function (p) { bx0 = Math.min(bx0, X(p[0])); bx1 = Math.max(bx1, X(p[0])); by0 = Math.min(by0, Y(p[1])); by1 = Math.max(by1, Y(p[1])); });
      for (var k = 0; k < n; k++) dab(c, lerp(bx0, bx1, r()), lerp(by0, by1, r()), (12 + r() * 16) * u * (lenK || 1), ang + (r() - .5) * .25, (2.4 + r() * 2) * u, pick(cols), .12);
      c.restore();
    }
    jamb([[O.l, O.t], [I.l, I.t], [I.l, I.b], [O.l, O.b]], '#2b4363', ['#33507a', '#3c5b87', '#294162', '#46668f', '#2e496d'], Math.PI / 2, 420);
    jamb([[O.r, O.t], [I.r, I.t], [I.r, I.b], [O.r, O.b]], '#101928', ['#131e2f', '#182437', '#1b293d'], Math.PI / 2, 320);
    jamb([[O.l, O.t], [O.r, O.t], [I.r, I.t], [I.l, I.t]], '#121c2c', ['#162133', '#1b283c', '#1f2f46'], 0, 380);
    // vensterbank: breder dan de opening, maanlicht erop
    var SB = { l: O.l - .05, r: O.r + .05, t: I.b, b: O.b + .045 };
    jamb([[SB.l, SB.t + .012], [SB.r, SB.t + .012], [SB.r, SB.b], [SB.l, SB.b]], '#33465f', ['#3e5576', '#48618a', '#344a68', '#557198', '#62789a', '#6d6c4a'], .02, 900, 1.7);
    jamb([[O.l, I.b - .004], [O.r, I.b - .004], [SB.r - .02, SB.t + .016], [SB.l + .02, SB.t + .016]], '#4b6283', ['#5a7398', '#6a83a6', '#4f6788', '#7d93b3'], .0, 500, 1.4);
    c.globalAlpha = .5; c.strokeStyle = '#0a1120'; c.lineWidth = 2.2 * u;
    c.beginPath(); c.moveTo(X(SB.l), Y(SB.b)); c.lineTo(X(SB.r), Y(SB.b)); c.stroke(); c.globalAlpha = 1;
    // lamplicht in de kamer (linksonder): warm tegen de koude nacht
    var lx = X(-A2 - .02), ly = Y(.10);
    g = c.createRadialGradient(lx, ly, 0, lx, ly, .50 * TH);
    g.addColorStop(0, 'rgba(255,170,70,.40)'); g.addColorStop(.45, 'rgba(200,120,40,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, TW, TH);
    var warm = ['#7a5524', '#8c6a2a', '#5e4019', '#a07a30', '#6b4a22'];
    for (var i2 = 0; i2 < 420; i2++) {
      var a = r() * Math.PI / 2, rr = Math.pow(r(), 1.5) * .36 * TH, wx = lx + Math.cos(a) * rr, wy = ly - Math.sin(a) * rr;
      if (wx > X(-hw) && wx < X(hw) && wy > Y(YT) && wy < Y(YB)) continue;
      c.globalAlpha = (.18 + .35 * r()) * (1 - rr / (.36 * TH));
      dab(c, wx, wy, (10 + r() * 16) * u, a + Math.PI / 2 + (r() - .5) * .5, (2.5 + r() * 3) * u, pick(warm), .3);
    }
    c.globalAlpha = 1;
    // houten kozijn: grijsgroen geverfd, koel, met donkerblauwe contour
    c.save(); c.beginPath(); c.rect(X(I.l), Y(I.t), X(I.r) - X(I.l), Y(I.b) - Y(I.t));
    c.rect(X(hw), Y(YT), X(-hw) - X(hw), Y(YB) - Y(YT)); c.clip('evenodd');
    c.fillStyle = '#34443f'; c.fillRect(X(I.l), Y(I.t), X(I.r) - X(I.l), Y(I.b) - Y(I.t));
    var woodC = ['#3c4e48', '#46594f', '#30403c', '#52645a', '#2a3836', '#3d4f55', '#5b6c60'];
    for (i = 0; i < 1400; i++) {
      var side = (r() * 4) | 0, xx, yy, an;
      if (side === 0) { xx = X(lerp(I.l, -hw, r())); yy = Y(lerp(I.t, I.b, r())); an = Math.PI / 2; }
      else if (side === 1) { xx = X(lerp(hw, I.r, r())); yy = Y(lerp(I.t, I.b, r())); an = Math.PI / 2; }
      else if (side === 2) { xx = X(lerp(I.l, I.r, r())); yy = Y(lerp(I.t, YT, r())); an = 0; }
      else { xx = X(lerp(I.l, I.r, r())); yy = Y(lerp(YB, I.b, r())); an = 0; }
      dab(c, xx, yy, (14 + r() * 24) * u, an + (r() - .5) * .1, (1.8 + r() * 1.8) * u, r() < .025 ? '#7a6e44' : pick(woodC), .05);
    }
    c.restore();
    // maanlicht-randje op het kozijn (binnenkant rechts + onder), donkere contouren
    c.globalAlpha = .55; c.strokeStyle = '#8fa8cc'; c.lineWidth = 1.4 * u;
    c.beginPath(); c.moveTo(X(-hw) - 1.5 * u, Y(YT)); c.lineTo(X(-hw) - 1.5 * u, Y(YB)); c.lineTo(X(hw), Y(YB) + 1.5 * u); c.stroke();
    c.globalAlpha = .8; c.strokeStyle = '#0b1222'; c.lineWidth = 2.2 * u;
    c.strokeRect(X(I.l), Y(I.t), X(I.r) - X(I.l), Y(I.b) - Y(I.t));
    c.lineWidth = 1.6 * u; c.strokeRect(X(-hw), Y(YT), X(hw) - X(-hw), Y(YB) - Y(YT));
    c.globalAlpha = 1;
    // opening uitsnijden
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
    c.fillRect(X(-hw) + .5, Y(YT) + .5, X(hw) - X(-hw) - 1, Y(YB) - Y(YT) - 1);
    c.globalCompositeOperation = 'source-over';
    // ijzeren tralies (buiten het glas): zwaar, iets ongelijk, geklonken, met maanlicht op de rand
    var BX = [-.62, -.205, .205, .62].map(function (f) { return f * hw; }), BY = [YT + .215];
    var iron = ['#0b0f16', '#11161f', '#171d27', '#0d1118', '#1b202a'];
    function bar(x0, y0, x1, y1, w) {
      var vert = Math.abs(y1 - y0) > Math.abs(x1 - x0), M = 40, pts = [];
      for (var k = 0; k <= M; k++) { var f = k / M; pts.push([X(lerp(x0, x1, f)) + (vert ? Math.sin(f * 7 + x0 * 40) * .8 * u : 0), Y(lerp(y0, y1, f)) + (vert ? 0 : Math.sin(f * 6 + y0 * 30) * .8 * u)]); }
      var line = function (off, wd, col) { c.strokeStyle = col; c.lineWidth = wd; c.beginPath(); pts.forEach(function (p, k) { var px = p[0] + (vert ? off : 0), py = p[1] + (vert ? 0 : off); c[k ? 'lineTo' : 'moveTo'](px, py); }); c.stroke(); };
      c.lineCap = 'butt';
      line(1.5 * u, w + 4 * u, 'rgba(3,6,14,.45)');                  // schaduwrand
      line(0, w, '#0e131b');
      c.lineCap = 'round';
      for (k = 0; k < M * 3; k++) {
        var p = pts[(r() * M) | 0];
        dab(c, p[0] + (vert ? (r() - .5) * w * .5 : 0), p[1] + (vert ? 0 : (r() - .5) * w * .5), (10 + r() * 16) * u, (vert ? Math.PI / 2 : 0) + (r() - .5) * .05, (1.4 + r() * 1.6) * u, pick(iron), .03);
      }
      for (k = 0; k < M; k++) {                                         // maanlicht-glans
        var p0 = pts[k], p1 = pts[k + 1], al = .22 + .5 * Math.pow(.5 + .5 * Math.sin(k * .9 + x0 * 50 + y0 * 20), 2);
        c.strokeStyle = 'rgba(140,172,220,' + al.toFixed(3) + ')'; c.lineWidth = 1.5 * u;
        var o = w * .30;
        c.beginPath(); c.moveTo(p0[0] + (vert ? o : 0), p0[1] + (vert ? 0 : -o)); c.lineTo(p1[0] + (vert ? o : 0), p1[1] + (vert ? 0 : -o)); c.stroke();
      }
    }
    var bwV = .030 * TH / (2 * YR), bwH = .022 * TH / (2 * YR);
    BY.forEach(function (y) { bar(-hw - .01, y, hw + .01, y, bwH); });
    BX.forEach(function (x) { bar(x, YT - .012, x, YB + .006, bwV); });
    // klinknagels op de kruisingen
    BX.forEach(function (x) { BY.forEach(function (y) {
      c.fillStyle = '#1d232c'; c.beginPath(); c.arc(X(x), Y(y), bwV * .62, 0, 7); c.fill();
      c.fillStyle = 'rgba(150,180,225,.55)'; c.beginPath(); c.arc(X(x) + bwV * .18, Y(y) - bwV * .2, bwV * .22, 0, 7); c.fill();
    }); });
    // randvignet op de muur
    c.globalCompositeOperation = 'source-atop';
    g = c.createRadialGradient(X(0), Y(-.03), .42 * TH, X(0), Y(-.03), .95 * TH);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)');
    c.fillStyle = g; c.fillRect(0, 0, TW, TH);
    c.globalCompositeOperation = 'source-over';
    return cv;
  }
  // één raamvleugel (scharnier links, lx 0..1): grijsgroen hout, glas transparant met een vleugje glans
  function bakeSash() {
    var SW = 256, SH = 296, cv = document.createElement('canvas'); cv.width = SW; cv.height = SH;
    var c = cv.getContext('2d'), r = rng(77), u = SH / 300, pick = function (a) { return a[(r() * a.length) | 0]; };
    c.lineCap = 'round';
    var st = .085 * SW, ms = .07 * SW, rt = .06 * SH, rb = .085 * SH, rm0 = .395 * SH, rm1 = .435 * SH;
    c.save(); c.beginPath();
    c.rect(0, 0, SW, SH); c.rect(st, rt, SW - st - ms, rm0 - rt); c.rect(st, rm1, SW - st - ms, SH - rb - rm1);
    c.clip('evenodd');
    c.fillStyle = '#2c3a3a'; c.fillRect(0, 0, SW, SH);
    var woodC = ['#334341', '#3b4c48', '#2a3836', '#43544f', '#26333a', '#344651', '#4b5b55', '#2f3f4a'];
    for (var i = 0; i < 1500; i++) {
      var vert = r() < .5, x, y;
      if (vert) { x = r() < .55 ? r() * st : SW - r() * ms; y = r() * SH; } else { x = r() * SW; var q = r(); y = q < .33 ? r() * rt : q < .66 ? SH - r() * rb : lerp(rm0, rm1, r()); }
      dab(c, x, y, (12 + r() * 22) * u, (vert ? Math.PI / 2 : 0) + (r() - .5) * .1, (1.6 + r() * 1.8) * u, r() < .02 ? '#7d7048' : pick(woodC), .05);
    }
    c.restore();
    c.globalAlpha = .55; c.strokeStyle = '#9db3cf'; c.lineWidth = 1.5 * u;    // maanlicht op de binnenranden
    c.beginPath(); c.moveTo(st, rt); c.lineTo(SW - ms, rt); c.moveTo(st, rm1); c.lineTo(SW - ms, rm1); c.moveTo(SW - ms, rt); c.lineTo(SW - ms, rm0); c.moveTo(SW - ms, rm1); c.lineTo(SW - ms, SH - rb); c.stroke();
    c.globalAlpha = .85; c.strokeStyle = '#0c1323'; c.lineWidth = 2 * u;
    c.strokeRect(1, 1, SW - 2, SH - 2);
    c.strokeRect(st, rt, SW - st - ms, rm0 - rt); c.strokeRect(st, rm1, SW - st - ms, SH - rb - rm1);
    c.globalAlpha = 1;
    // glans op het glas (heel licht, geschilderd)
    for (i = 0; i < 26; i++) {
      c.globalAlpha = .06 + .08 * r();
      dab(c, lerp(st, SW - ms, r()), lerp(rt, SH - rb, r()), (20 + r() * 30) * u, -.9 + (r() - .5) * .2, (2 + r() * 3) * u, '#b9cbe6', .1);
    }
    c.globalAlpha = 1;
    return cv;
  }

  /* ---------- penseel (overlay-canvas): donkere versleten steel, punt vol dorpskleuren ---------- */
  function drawBrush(g, x, y, sz, ang, vis) {
    g.save();
    g.globalAlpha = vis;
    g.translate(x, y); g.rotate(ang);
    g.lineJoin = 'round'; g.lineCap = 'round';
    // zachte schaduw op het doek
    g.fillStyle = 'rgba(4,8,22,.22)';
    g.beginPath(); g.ellipse(sz * .66, sz * .055, sz * .62, sz * .05, 0, 0, Math.PI * 2); g.fill();
    // steel
    function handle() { g.beginPath(); g.moveTo(sz * .30, -sz * .019); g.lineTo(sz * 1.3, -sz * .026); g.quadraticCurveTo(sz * 1.33, 0, sz * 1.3, sz * .026); g.lineTo(sz * .30, sz * .019); g.closePath(); }
    handle(); g.fillStyle = '#2b1d14'; g.fill();
    g.save(); handle(); g.clip();
    var cols = ['#3a281b', '#20150e', '#4a3523', '#2f2117', '#55402a'];
    for (var i = 0; i < 9; i++) {
      g.strokeStyle = cols[i % cols.length]; g.lineWidth = sz * (.005 + .003 * ((i * 7) % 3));
      var yy = -sz * .024 + i * sz * .006;
      g.beginPath(); g.moveTo(sz * (.3 + .06 * (i % 3)), yy); g.lineTo(sz * (1.3 - .08 * (i % 2)), yy + sz * .002); g.stroke();
    }
    // versleten plekken en een paar verfspatjes
    g.fillStyle = 'rgba(150,120,80,.25)'; g.fillRect(sz * .62, -sz * .02, sz * .18, sz * .012);
    g.fillStyle = 'rgba(70,100,160,.55)'; g.beginPath(); g.ellipse(sz * .52, sz * .006, sz * .02, sz * .008, .2, 0, 7); g.fill();
    g.fillStyle = 'rgba(200,160,70,.5)'; g.beginPath(); g.ellipse(sz * .95, -sz * .006, sz * .014, sz * .007, -.3, 0, 7); g.fill();
    g.fillStyle = 'rgba(170,190,230,.18)'; g.fillRect(sz * .3, -sz * .018, sz * 1.0, sz * .006);   // maanlicht
    g.restore();
    // huls (dof tin)
    g.beginPath(); g.moveTo(sz * .17, -sz * .025); g.lineTo(sz * .31, -sz * .021); g.lineTo(sz * .31, sz * .021); g.lineTo(sz * .17, sz * .025); g.closePath();
    var hu = g.createLinearGradient(0, -sz * .03, 0, sz * .03);
    hu.addColorStop(0, '#9da3a6'); hu.addColorStop(.45, '#5f666e'); hu.addColorStop(1, '#22262f');
    g.fillStyle = hu; g.fill();
    // haren vol verf in dorpskleuren (oker, wit, donkerblauw)
    g.beginPath(); g.moveTo(sz * .175, -sz * .027); g.quadraticCurveTo(sz * .06, -sz * .032, 0, 0); g.quadraticCurveTo(sz * .06, sz * .032, sz * .175, sz * .027); g.closePath();
    g.fillStyle = '#5a5a3e'; g.fill();
    g.save(); g.clip();
    var pc = ['#d9b45a', '#2c3f6e', '#e9e2c4', '#b48a3a', '#3e5a8c', '#c9a24a', '#f0d27a'];
    for (var j = 0; j < 9; j++) { g.strokeStyle = pc[j % pc.length]; g.lineWidth = sz * .0065; g.beginPath(); g.moveTo(sz * .18, -sz * .024 + j * sz * .006); g.lineTo(sz * .005, (j - 4) * sz * .0015); g.stroke(); }
    g.restore();
    g.restore();
  }

  (window.ANIMATIES = window.ANIMATIES || {})['077'] = window.TL_ANIM = {
    duur: 12800,
    ondertitels: [
      { van: 450, tot: 5300, c: 'Uitzicht uit zijn ziekenhuisraam', zin: 0 },
      { van: 5500, tot: 7250, c: 'Dit dorpje was er niet', zin: 1 },
      { van: 7250, tot: 10300, c: 'Hij verzon het er zelf bij' },
      { van: 10300, tot: 12700, c: 'Zelfs de kerktoren verzon hij' }
    ],
    maak: function (box, img) {
      var dprCap = Math.min(window.devicePixelRatio || 1, 2);
      var dpr = Math.min(dprCap, 1.5);           // shader: max 1.5x (scheelt veel op telefoons)
      var cv = document.createElement('canvas'), ov = document.createElement('canvas');
      var hadPos = box.style.position;
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      box.appendChild(cv); box.appendChild(ov);
      var og = ov.getContext('2d');
      var W = 0, H = 0, A = 1, bw = 1, bh = 1, hw = .5, XR = .7, YR = .53;

      var gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false }) ||
               cv.getContext('experimental-webgl', { preserveDrawingBuffer: false });
      function sizeCanvases() {
        W = Math.max(1, box.clientWidth); H = Math.max(1, box.clientHeight); A = W / H;
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        cv.style.cssText = 'position:absolute;left:0;top:0;width:' + W + 'px;height:' + H + 'px;display:block';
        ov.width = Math.round(W * dprCap); ov.height = Math.round(H * dprCap);
        ov.style.cssText = cv.style.cssText + ';pointer-events:none';
        bw = 1; bh = 1; if (A > PA) bh = PA / A; else bw = A / PA;
        hw = A * .5 - .105; XR = A * .5 + .03; YR = .53;
      }
      sizeCanvases();
      if (!gl) {   // noodgeval: stilstaand schilderij
        var g2 = cv.getContext('2d');
        return {
          render: function () { var s = Math.max(cv.width / img.width, cv.height / img.height); g2.drawImage(img, (cv.width - img.width * s) / 2, (cv.height - img.height * s) / 2, img.width * s, img.height * s); },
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

      // schilderij naar een 1024x1024-textuur (POT -> mipmaps voor de lokale gemiddelde kleur)
      var tc = document.createElement('canvas'); tc.width = 1024; tc.height = 1024;
      tc.getContext('2d').drawImage(img, 0, 0, 1024, 1024);
      function tex(unit, src, w, h, mip, t) {
        t = t || gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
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
      var t0 = tex(0, tc, 0, 0, true), t1 = tex(1, M.a, M.w, M.h, false), t2 = tex(2, M.b, M.w, M.h, false), t3 = tex(3, tc, 0, 0, false);
      var t5 = tex(5, bakeSash(), 0, 0, false), t4 = null;
      function bakeRoomTex() {
        var TH = cl(Math.round(H * dpr * 1.06), 256, 1024), TW = Math.min(2048, Math.round(TH * XR / YR));
        t4 = tex(4, bakeRoom(TW, TH, XR, YR, hw), 0, 0, false, t4);
      }
      bakeRoomTex();
      var U = {};
      ['uTex', 'uM1', 'uM2', 'uTexN', 'uRoom', 'uSash', 'uRes', 'uRR', 'uCam', 'uWin', 'uT', 'uOpen', 'uFS', 'uFA', 'uRev', 'uSp', 'uGlow', 'uFlow', 'uLi', 'uSt', 'uSo'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uM1, 1); gl.uniform1i(U.uM2, 2); gl.uniform1i(U.uTexN, 3); gl.uniform1i(U.uRoom, 4); gl.uniform1i(U.uSash, 5);
      var st = new Float32Array(48);
      STARS.forEach(function (s, i) { st.set(s, i * 4); });
      gl.uniform4fv(U.uSt, st);
      var li = new Float32Array(27), so = new Float32Array(12);

      function render(tMs) {
        if (box.clientWidth !== W || box.clientHeight !== H) { sizeCanvases(); bakeRoomTex(); }
        var t = Math.max(0, +tMs || 0);
        var c = camAt(t), z = Math.max(1.02, c[2]);
        var vw = bw / z, vh = bh / z, m = .012;
        // zolang de muur rond het raam staat, mag de camera iets verder (de muur dekt de rand af)
        var fs = frameScale(t), fa = frameAlpha(t);
        var full = fa >= .999 ? 1 : 0;
        var aT = full * Math.max(0, .5 + YT * fs - .012), aB = full * Math.max(0, .5 - YB * fs - .012), aS = full * Math.max(0, .5 - hw * fs / A - .012);
        var cxu = cl(c[0], m + vw / 2 - aS * vw, 1 - m - vw / 2 + aS * vw), cyv = cl(c[1], m + vh / 2 - aT * vh, 1 - m - vh / 2 + aB * vh);
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform2f(U.uRes, cv.width, cv.height);
        gl.uniform2f(U.uRR, XR, YR);
        gl.uniform4f(U.uWin, hw, YT, YB, 0);
        gl.uniform4f(U.uCam, cxu, cyv, vw, vh);
        gl.uniform1f(U.uT, t / 1000);
        gl.uniform1f(U.uOpen, openAng(t));
        gl.uniform1f(U.uFS, fs);
        gl.uniform1f(U.uFA, fa);
        gl.uniform1f(U.uRev, villageProg(t));
        gl.uniform1f(U.uSp, spireProg(t));
        var gk = sm(lin(t, S1 - 80, S1 + 420));
        gl.uniform1f(U.uGlow, gk * lerp(1, .38, sm(lin(t, 11300, 12500))));
        gl.uniform1f(U.uFlow, Math.min(1, 1.12 / z) * (1 - .2 * sm(lin(t, 10800, 12400))));
        for (var i = 0; i < 9; i++) {
          var L = LIGHTS[i];
          if (!L) { li[i * 3 + 2] = 0; continue; }
          var on = V0 + revealFront(L[0]) * (V1 - V0) + 120;
          var k = lin(t, on, on + 240);
          var blink = k > 0 && k < 1 ? (Math.sin(t * .05 + i) > 0 ? 1 : .35) : 1;
          li[i * 3] = L[0]; li[i * 3 + 1] = L[1]; li[i * 3 + 2] = k * blink;
        }
        gl.uniform3fv(U.uLi, li);
        for (i = 0; i < 12; i++) so[i] = starOn(i, t);
        gl.uniform1fv(U.uSo, so);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // penseel + natte streep (alleen tijdens het schilderen zichtbaar)
        var b = brushAt(t);
        ov.style.display = b ? 'block' : 'none';
        if (b) {
          og.clearRect(0, 0, ov.width, ov.height);
          var toS = function (p) { return [((p.u - cxu) / vw + .5) * ov.width, ((p.v - cyv) / vh + .5) * ov.height]; };
          var sz = ov.height * .25 * (1 + .12 * b.lift);
          var P0 = toS(b);
          if (b.wet > 0) {
            og.lineCap = 'round'; og.lineJoin = 'round';
            var prev = P0;
            for (var j = 1; j <= 6; j++) {
              var pb = brushAt(t - j * 24);
              if (!pb || !pb.wet) break;
              var P1 = toS(pb);
              og.strokeStyle = 'rgba(' + (j % 3 === 0 ? '62,92,150' : j % 3 === 1 ? '226,192,104' : '236,226,190') + ',' + (.40 * (1 - j / 7) * b.vis).toFixed(3) + ')';
              og.lineWidth = sz * (.055 - j * .0065);
              og.beginPath(); og.moveTo(prev[0], prev[1]); og.lineTo(P1[0], P1[1]); og.stroke();
              prev = P1;
            }
          }
          var wig = Math.sin(t * .021) * .07 + Math.cos(t * .013) * .04;
          drawBrush(og, P0[0], P0[1] - b.lift * sz * .05, sz, -1.0 + wig - .15 * b.lift, b.vis);
        }
      }
      return {
        render: render,
        destroy: function () {
          [t0, t1, t2, t3, t4, t5].forEach(function (x) { gl.deleteTexture(x); });
          gl.deleteBuffer(buf); gl.deleteProgram(pr);
          var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
          cv.remove(); ov.remove(); box.style.position = hadPos;
        }
      };
    }
  };
})();
