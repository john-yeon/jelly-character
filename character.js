// 젤리 캐릭터. script 태그를 넣은 자리에 캐릭터 하나를 그린다. 색은 둘레의 글자색(currentColor)을 따른다.
//   <script src="character.js?body=drop&wear=crown&glasses=round&size=84"></script>
// body: comma bean square dome drop triangle
// wear: beanie beret cap crown headphones bowtie none / glasses: round square sunglasses monocle none
(() =>
{
    // eye: 눈의 자리 / orb: 몸속 구슬의 자리 / hat: 모자의 가운데 x · y 와 크기 / ears: 헤드폰의 좌우 x / bow: 나비넥타이의 자리
    const BODIES =
    {
        comma: { eye: [-2, -42], orb: [10, -2], hat: [6, -84, .9], ears: [-52, 65], bow: [8, 43], body: 'M6 -84C44 -84 70 -56 70 -20C70 34 32 74 -20 88C-36 92 -44 78 -33 68C-18 56 -10 46 -8 36C-40 32 -58 8 -58 -20C-58 -56 -32 -84 6 -84Z' },
        bean: { eye: [4, -38], orb: [8, 30], hat: [-3, -81, .85], ears: [-50, 53], bow: [-8, 72], body: 'M-8 -80C38 -88 66 -52 64 -6C62 44 34 82 -8 82C-42 82 -58 58 -48 34C-41 17 -38 6 -44 -10C-56 -40 -46 -74 -8 -80Z' },
        square: { eye: [0, -22], orb: [0, 30], hat: [0, -70, 1], ears: [-70, 70], bow: [0, 60], body: 'M-34 -70C-11 -70 11 -70 34 -70C60 -70 70 -60 70 -34C70 -11 70 11 70 34C70 60 60 70 34 70C11 70 -11 70 -34 70C-60 70 -70 60 -70 34C-70 11 -70 -11 -70 -34C-70 -60 -60 -70 -34 -70Z' },
        dome: { eye: [0, -27], orb: [0, 9], hat: [0, -64, 1], ears: [-71, 71], bow: [0, 38], body: 'M0 -56C48 -56 88 -18 88 26C88 42 78 48 62 48C30 48 -30 48 -62 48C-78 48 -88 42 -88 26C-88 -18 -48 -56 0 -56Z' },
        drop: { eye: [0, -4], orb: [1, 42], hat: [4, -86, .7], ears: [-59, 60], bow: [2, 74], body: 'M4 -88C14 -88 22 -70 36 -48C56 -20 68 2 68 26C68 62 38 84 2 84C-36 84 -66 62 -66 26C-66 2 -52 -20 -32 -50C-20 -70 -8 -88 4 -88Z' },
        triangle: { eye: [0, -4], orb: [0, 41], hat: [0, -79, .8], ears: [-57, 57], bow: [0, 64], body: 'M0 -80C16 -80 24 -70 32 -54C47 -25 61 3 76 32C90 60 78 74 50 74C17 74 -17 74 -50 74C-78 74 -90 60 -76 32C-61 3 -47 -25 -32 -54C-24 -70 -16 -80 0 -80Z' },
    };

    const HATS =
    {
        beanie: [['', '#fff', 20, 'M0 -36L0 -36'], ['#ff7a59', '', 0, 'M-44 4C-44 -40 44 -40 44 4Z'], ['', '#ffb199', 19, 'M-39.5 3.5L39.5 3.5']],
        beret: [['', '#a92c3c', 6, 'M-2 -20L2 -32'], ['#c93a4b', '', 0, 'M-54 -4C-54 -26 -20 -30 6 -26C34 -22 52 -12 48 2C44 12 -52 14 -54 -4Z']],
        cap: [['#2f55c9', '', 0, 'M-42 6C-42 -40 42 -40 42 6Z'], ['#2447ad', '', 0, 'M10 -2L62 -2C74 -2 74 11 60 11L10 11Z'], ['', '#2447ad', 9, 'M0 -29L0 -29']],
        crown: [['#ffc93c', '#ffc93c', 7, 'M-28 4L-33 -25L-15 -11L0 -34L15 -11L33 -25L28 4Z']],
    };
    const BOW = [['#ff5d73', '#ff5d73', 5, 'M0 0L-23 -13Q-28 0 -23 13ZM0 0L23 -13Q28 0 23 13Z'], ['', '#e23c56', 14, 'M0 -1L0 1']];
    const ring = (x, r) => `M${x - r} 0C${x - r} ${-r * 1.33} ${x + r} ${-r * 1.33} ${x + r} 0C${x + r} ${r * 1.33} ${x - r} ${r * 1.33} ${x - r} 0Z`;
    const square = (x) => `M${x - .75} -1.35L${x + .75} -1.35Q${x + 1.35} -1.35 ${x + 1.35} -.75L${x + 1.35} .75Q${x + 1.35} 1.35 ${x + .75} 1.35L${x - .75} 1.35Q${x - 1.35} 1.35 ${x - 1.35} .75L${x - 1.35} -.75Q${x - 1.35} -1.35 ${x - .75} -1.35Z`;
    const shade = (x) => `M${x - 1.4} -.95L${x + 1.4} -.95L${x + 1.4} 0C${x + 1.4} 1.7 ${x - 1.4} 1.7 ${x - 1.4} 0Z`;
    const GLASSES =
    {
        round: [['#ffffff47', '#2c343c', .28, ring(-1.45, 1.55) + ring(1.45, 1.55)]],
        square: [['#ffffff47', '#b3402e', .34, square(-1.45) + square(1.45)]],
        sunglasses: [['', '#10151a', .4, 'M-3.3 -.8L3.3 -.8'], ['#10151a', '', 0, shade(-1.45) + shade(1.45)], ['', '#ffffff99', .26, 'M-2.25 .2L-1.55 -.6M.65 .2L1.35 -.6']],
        monocle: [['#ffffff47', '#d99a1c', .3, ring(1.45, 1.65)], ['', '#d99a1c', .2, 'M2.7 1.1Q3.5 2.6 2.9 4.2']],
        none: [],
    };

    function put(pieces, x, y, scale, turn = 0)
    {
        const c = Math.cos(turn) * scale, n = Math.sin(turn) * scale, r = (v) => +v.toFixed(1);
        return pieces.map(([f, s, w, d]) => `<path d="${d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, p, q) => `${r(x + p * c - q * n)} ${r(y + p * n + q * c)}`)}"${f ? ` fill="${f}"` : ''}${s ? ` stroke="${s}" stroke-width="${r(w * scale)}"` : ''}/>`).join('');
    }

    function dress(t, wear)
    {
        const [x, y, k] = t.hat, [a, b] = t.ears, e = t.eye[1], h = Math.round((y - 10 - e + 8) * 1.33) + e - 8;
        if (HATS[wear]) return put(HATS[wear], x, y + 9 * k, k, -.087);
        if (wear === 'bowtie') return put(BOW, ...t.bow, .9);
        if (wear !== 'headphones') return '';
        return put([['', '#64748b', 8, `M${a} ${e - 8}C${a} ${h} ${b} ${h} ${b} ${e - 8}`], ['', '#64748b', 18, `M${a} ${e - 8}L${a} ${e + 10}M${b} ${e - 8}L${b} ${e + 10}`]], 0, 0, 1);
    }

const SHADER = `precision highp float;uniform vec2 P[64],O;uniform vec3 C;uniform float z;
void main(){
vec2 p=vec2(gl_FragCoord.x/z-120.,108.-gl_FragCoord.y/z),l=vec2(0),q=l,B=P[63];
float m=1e9,g=1.,s=0.;
for(int i=0;i<64;i++){
vec2 A=P[i],e=B-A,w=p-A,k=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);
if(dot(k,k)<m){m=dot(k,k);q=k;}
bvec3 c=bvec3(p.y>=A.y,p.y<B.y,e.x*w.y>e.y*w.x);
if(all(c)||all(not(c)))g=-g;
k=p-(A+B)*.5;float d=dot(k,k)+5.,h=length(e)/(d*sqrt(d));
s+=h;l-=3.*h*k/d;B=A;}
m=sqrt(m);
float v=clamp(.5-g*m*z,0.,1.),D=inversesqrt(s*.5),f=smoothstep(4.,13.,m);
if(v<=0.)discard;
l=mix(q/max(m,.01),-.25*D*D*D*l,f);
D=clamp(1.-mix(m,D,f)/38.,0.,.985);
float h=sqrt(1.-D*D);
vec3 n=normalize(vec3(-l*D/h,1)),W=vec3(1),K=C*C*.85+C*.08,L=mix(C,W,.42);
float r=1.-n.z,t=smoothstep(-.55,.95,dot(n.xy,vec2(.55,.83)));
vec3 c=mix(mix(C,L,.16+.72*t),K,.55*smoothstep(.2,.85,r)*(1.-t*.75))+L*.3*t*smoothstep(.12,.6,r);
vec2 o=(p-n.xy*(3.+5.*r)-O)/22.;
float d=dot(o,o),u=dot(vec3(o,sqrt(max(1.-d,0.))),vec3(-.46,-.69,.55))*.5+.5;
c=mix(c,mix(C,W,.8),.6*exp(-d*.9));
c=mix(c,mix(mix(C,K,.35),mix(C,W,.88),smoothstep(.1,.9,u)),smoothstep(1.,.85,d)*.9);
u=max(dot(n,vec3(-.39,-.57,.72)),0.);
u=smoothstep(.972,.99,u)*.88+pow(u,16.)*.26+smoothstep(.965,.995,dot(n,vec3(.49,.67,.55)))*.28;
gl_FragColor=vec4(mix(min(c,W),W,min(u,1.)),1)*min(.86+.14*smoothstep(.1,.7,r)+u,1.)*v;}`;

    // 움직임. 몸과 소품의 모든 점을 같은 식으로 밀기 때문에 소품이 몸을 따라 늘어난다.
    // .32 와 16 은 끌 때 따라오는 비율과 한계, .1 과 .8 은 되돌아오는 힘과 남는 속도다.
    function engine(s, F)
    {
        const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, lim = (v, m) => Math.max(-m, Math.min(m, v));
        {
            const i = Math.random() * 5;
            const P = [...s.querySelectorAll('path')].map(p => [p, p.getAttribute('d')]), y = s.querySelector('.y'), J = s.querySelector('.j'), E = y.dataset.e.split(' ').map(Number), O = s.dataset.o.split(' ').map(Number);
            const N = [...Array(64)].map((_, k) => J.getPointAtLength(J.getTotalLength() * k / 64)), c = document.createElement('canvas'), z = s.clientWidth * Math.max(2, devicePixelRatio) / 240;
            const w = c.width = c.height = z * 240, l = c.getContext('webgl'), Q = l && l.createProgram(), U = n => l.getUniformLocation(Q, n);
            let ok = 0, C = getComputedStyle(s).color.match(/[\d.]+/g).slice(0, 3).map(v => v / 255);
            const top = Math.max(...C);
            C = C.map(v => top - Math.min(...C) > .2 ? v / top * .7 + .22 : v * .8 + .12);
            if (l)
            {
                [[35633, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'], [35632, F]].forEach(([k, v]) => { const h = l.createShader(k); l.shaderSource(h, v); l.compileShader(h); l.attachShader(Q, h); });
                l.linkProgram(Q);
                ok = l.getProgramParameter(Q, 35714);
            }
            if (ok)
            {
                l.useProgram(Q); l.bindBuffer(34962, l.createBuffer()); l.bufferData(34962, new Float32Array([-1, -1, 3, -1, -1, 3]), 35044);
                const a = l.getAttribLocation(Q, 'a');
                l.enableVertexAttribArray(a); l.vertexAttribPointer(a, 2, 5126, false, 0, 0);
                l.uniform3fv(U('C'), C); l.uniform1f(U('z'), z);
                c.style = 'position:absolute;inset:0;width:100%'; s.before(c); J.style.opacity = 0;
                c.addEventListener('webglcontextlost', () => { ok = 0; c.remove(); J.style.opacity = 1; });
            }
            let D = [0, calm ? 0 : 9], V = [0, 0], A = [0, -60], T = null, G = [0, 0], L = [0, 0], last = 0;
            const at = e => { const b = s.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 240 - 120, (e.clientY - b.top) / b.height * 240 - 132]; };
            s.onpointerdown = e => { s.setPointerCapture(e.pointerId); T = A = at(e); V[1] += 3; };
            s.onpointermove = e => { if (T) L = at(e).map((v, k) => lim((v - T[k]) * .32, 16)); };
            s.onpointerup = s.onpointercancel = () => { T = null; L = [0, 0]; };
            s.onpointerenter = () => { if (!T && !calm) V[0] += 1.6; };
            addEventListener('pointermove', e => { const q = at(e); G = [lim(q[0] / 400, 1), lim(q[1] / 400, 1)]; });
            const g = [0, 0];
            requestAnimationFrame(function f(t)
            {
                requestAnimationFrame(f);
                if (t - last < 14) return;
                last = t;
                const u = t / 1000 + i * 1.3, b = calm ? 0 : Math.sin(u * 1.9) * .022, w = calm ? 0 : Math.sin(u * 1.1) * 3;
                for (const k of [0, 1]) { V[k] = (V[k] + (L[k] - D[k]) * .1) * .8; D[k] += V[k]; g[k] += (G[k] - g[k]) * .09; }
                const W = (x, y) => { const h = (88 - y) / 170, m = .2 + Math.exp(-((x - A[0]) ** 2 + (y - A[1]) ** 2) / 6500); return [x * (1 + b) + h * (w + g[0] * 4) + D[0] * m, 88 - (88 - y) * (1 - b * 1.3) + D[1] * m]; };
                for (const [p, d] of P) p.setAttribute('d', d.replace(/(-?[\d.]+)\s(-?[\d.]+)/g, (_, x, y) => W(+x, +y).map(v => v.toFixed(1)).join(' ')));
                const e = W(...E), k = u % 4.3;
                y.setAttribute('transform', `translate(${e[0] + g[0] * 4},${e[1] + g[1] * 3})scale(1,${!calm && k < .16 ? Math.max(.1, Math.abs(k - .08) / .08) : 1})`);
    if (ok) { l.uniform2fv(U('P'), N.flatMap(q => W(q.x, q.y))); l.uniform2fv(U('O'), W(O[0] + (calm ? 0 : Math.sin(u * .9) * 9), O[1] + (calm ? 0 : Math.sin(u * 1.3) * 6))); l.drawArrays(4, 0, 3); }
            });
        }
    }

    // 목록에 없는 값은 기본값으로 그린다.
    const choose = (table, key, other) => Object.hasOwn(table, key) ? key : other;
    function draw(script)
    {
        script.dataset.drawn = 1;
        const q = new URL(script.src).searchParams, t = BODIES[choose(BODIES, q.get('body'), 'comma')], wear = q.get('wear'), glasses = choose(GLASSES, q.get('glasses'), 'none');
        const size = Math.min(400, Math.max(24, Number(q.get('size')) || 84)), id = 'c' + Math.random().toString(36).slice(2), sun = glasses === 'sunglasses';
        const round = 'fill="none" stroke-linecap="round" stroke-linejoin="round"', frame = put(GLASSES[glasses], ...t.eye, 11);
        const eye = (x) => `<ellipse cx="${x}" rx="8" ry="13"/><circle cx="${x + 3}" cy="-5" r="3" fill="#fff"/>`;
        const box = document.createElement('div');
        box.style.cssText = `position:relative;width:${size}px;height:${size}px;flex:none`;
        box.innerHTML = `<svg width="${size}" height="${size}" viewBox="-120 -132 240 240" aria-hidden="true" data-o="${t.orb.join(' ')}" style="position:relative;display:block;width:100%;height:100%;overflow:visible;cursor:grab;touch-action:none">`
            + `<filter id="${id}" x="-.5" y="-1" width="2" height="3"><feOffset in="SourceAlpha" dx="-4" dy="-5"/><feGaussianBlur stdDeviation="4" result="b"/><feComposite in="SourceAlpha" in2="b" operator="out" result="d"/><feFlood flood-opacity=".3"/><feComposite in2="d" operator="in" result="x"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="x"/></feMerge></filter>`
            + `<path class="j" d="${t.body}" fill="currentColor" fill-opacity=".4" stroke="currentColor"/>`
            + `<g ${round}><g filter="url(#${id})">${dress(t, wear)}</g>${sun ? '' : frame}</g>`
            + `<g class="y" data-e="${t.eye.join(' ')}" transform="translate(${t.eye.join(' ')})" fill="#10151a">${eye(-16)}${eye(16)}</g>`
            + `${sun ? `<g ${round}>${frame}</g>` : ''}</svg>`;
        script.before(box);
        engine(box.firstChild, SHADER);
    }
    document.querySelectorAll('script[src*="character.js"]:not([data-drawn])').forEach(draw);
})();
