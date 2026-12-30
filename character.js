// 젤리 캐릭터. script 태그를 넣은 자리에 캐릭터 하나를 그린다. 색은 둘레의 글자색을 따른다.
//   <script src="character.js?body=drop&wear=crown&glasses=round&size=84"></script>
// 값의 목록은 아래 NAMES 에 있다. look=left 나 look=right 를 주면 커서가 없을 때 그쪽을 본다.
(() =>
{
if (window.jellyCharacterScan)
{
    window.jellyCharacterScan(); // 같은 화면에서 여러 번 불러오면 처음 것이 모두 그린다
    return;
}

// 젤리 재질. 윤곽(점 96개)에서 두께와 표면 방향을 계산해 빛 비침, 굴절, 윤기를 픽셀마다 그린다.
// 그림 파일을 쓰지 않으므로 몸이 늘어나거나 색이 바뀌어도 재질이 그대로 따라간다.
const JELLY_SIZE = 320; // 그리는 범위. 좌표계의 -160 ~ 160 이고, 잡아 늘여도 잘리지 않게 넉넉히 둔다.
const JELLY_VERTEX = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x,-a.y)*160.;gl_Position=vec4(a,0.,1.);}';
const JELLY_FRAGMENT = `
precision highp float;
varying vec2 v;
uniform vec4 P[96]; // xy 는 윤곽의 점, zw 는 그 점에서 안쪽을 보는 방향
uniform vec3 C;
uniform sampler2D T;
uniform float px;
uniform sampler2D G;  // 입체 내용물
uniform vec4 gem;     // 내용물의 자리 x, y, 반지름, 그림에서 쓰는 비율
uniform float clear; // 0 은 젤리, 1 은 투명한 유리

void main()
{
    vec2 p = v;
    float near = 1e9, sign = 1., sum = 0.;
    vec2 slope = vec2(0.), close = vec2(0., 1.);
    vec4 B = P[95];
    for (int i = 0; i < 96; i++)
    {
        vec4 A = P[i];
        vec2 a = A.xy, b = B.xy, e = b - a, w = p - a;
        float t = clamp(dot(w, e) / max(dot(e, e), 1e-4), 0., 1.);
        vec2 q = w - e * t;
        // 방향을 두 점 사이에서 섞어야 선분마다 면이 꺾여 보이지 않는다.
        if (dot(q, q) < near) { near = dot(q, q); close = mix(A.zw, B.zw, t); }
        bvec3 c = bvec3(p.y >= a.y, p.y < b.y, e.x * w.y > e.y * w.x);
        if (all(c) || all(not(c))) sign = -sign;
        // 둘레까지의 거리를 적분해 가운데가 매끈하게 부푼 면을 얻는다. 가장 가까운 점만 쓰면 꼬리에 주름이 생긴다.
        float len = length(e);
        vec2 m = p - (a + b) * .5;
        float d2 = dot(m, m) + 5., k = len / (d2 * sqrt(d2));
        sum += k;
        slope -= 3. * k * m / d2;
        B = A;
    }
    float edge = sign * sqrt(near), cover = clamp(.5 - edge / px, 0., 1.);
    if (sign > 0. && near > px * px) discard;
    float half_ = sum * .5, D = inversesqrt(half_);
    vec2 grad = -.25 * D * D * D * slope;
    // 가장자리 가까이는 점으로 나눈 적분이 울퉁불퉁하므로 실제 거리로 바꿔 간다.
    float gap = sqrt(near), far = smoothstep(4., 13., gap);
    D = mix(gap, D, far);
    grad = mix(normalize(close + 1e-5), grad, far);
    const float R = 38.;
    float u = clamp(1. - D / R, 0., .985), h = sqrt(1. - u * u);
    vec3 n = normalize(vec3(-grad * u / h, 1.));
    float rim = 1. - n.z;

    vec3 deep = C * C * .85 + C * .08, pale = mix(C, vec3(1.), .42);
    vec2 light = normalize(vec2(-.55, -.83));
    // 빛은 왼쪽 위에서 들어와 안에서 퍼지고, 반대쪽 아래에 모인다.
    float through = smoothstep(-.55, .95, dot(n.xy, -light)), facing = smoothstep(.0, 1., dot(n.xy, light));
    vec3 col = mix(C, pale, .16 + .72 * through);
    col = mix(col, deep, .10 * h * (1. - through));
    col = mix(col, deep, .55 * smoothstep(.2, .85, rim) * (1. - through * .75));
    col += pale * .30 * through * smoothstep(.12, .6, rim);

    // 투명한 몸은 가운데가 비고 가장자리에만 색이 모인다.
    col = mix(col, mix(vec3(1.), C, .10 + .85 * smoothstep(.10, .9, rim)), clear);

    // 안의 내용물은 표면이 기운 만큼 휘어 보이고, 젤리 색이 조금 섞인다.
    vec2 at = p - n.xy * (4. + 9. * rim);
    vec4 item = texture2D(T, vec2(at.x, at.y) / 320. + .5);
    vec2 g = (at - gem.xy) / max(gem.z * 2.6, .01);
    if (max(abs(g.x), abs(g.y)) < .49)
    {
        vec4 core = texture2D(G, vec2(.5 + g.x, .5 - g.y) * gem.w);
        item = core + item * (1. - core.a);
    }
    col = col * (1. - item.a * .9) + mix(item.rgb, C * item.a, .10) * .9;

    // 윤기: 또렷한 큰 빛 하나, 넓게 번진 빛, 아래쪽의 옅은 반사.
    float s1 = max(dot(n, normalize(vec3(-.50, -.72, .92))), 0.), s2 = max(dot(n, normalize(vec3(.55, .75, .62))), 0.);
    float gloss = smoothstep(.972, .990, s1) * .88 + pow(s1, 16.) * .26 + smoothstep(.965, .995, s2) * .28;
    col += facing * .06;
    float alpha = clamp(mix(.76, .80, clear) + mix(.22, .18, clear) * smoothstep(.1, .7, rim) + item.a * .1 + gloss, 0., 1.) * cover;
    col = mix(clamp(col, 0., 1.), vec3(1.), clamp(gloss, 0., 1.));
    gl_FragColor = vec4(col * alpha, alpha);
}`;

// 몸속에 떠다니는 구슬. 평소에는 공이고 상태에 따라 미소나 고리로 변한다. 모양 하나를 숫자 여섯 개로 바꾸므로 어떤 모양에서 어떤 모양으로든 끊기지 않고 이어진다.
const CORE_FRAGMENT = `
precision highp float;
varying vec2 v;
uniform vec3 A, B;    // 빛을 받는 쪽과 반대쪽의 색
uniform vec3 S;       // 옆으로, 아래로 도는 각, 구슬 안의 결이 도는 각
uniform vec2 Q[16];     // 모양의 뼈대. 이 선을 굵기만큼 부풀린 것이 구슬이다
uniform float fat;
uniform float fine;   // 픽셀 하나의 크기

mat2 spin(float a) { float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
float shape(vec3 p)
{
    float d = 9.;
    vec2 a = Q[15];
    for (int i = 0; i < 16; i++)
    {
        vec2 b = Q[i], e = b - a, q = p.xy - a;
        q -= e * clamp(dot(q, e) / (dot(e, e) + 1e-6), 0., 1.);
        d = min(d, dot(q, q));
        a = b;
    }
    return sqrt(d + p.z * p.z) - fat;
}

vec3 turn(vec3 p)
{
    p.yz *= spin(S.y);
    p.xz *= spin(S.x);
    return p;
}

void main()
{
    vec2 p = v / 160. * 1.3;
    vec3 from = vec3(p.x, -p.y, 1.3), at, best = vec3(0.);
    float z = 0., d = 1., close = 9.;
    if (dot(p, p) < 1.6)
    {
        for (int i = 0; i < 40; i++)
        {
            at = from - vec3(0., 0., z);
            d = shape(turn(at));
            if (d < close) { close = d; best = at; }
            if (d < .004 || z > 2.6) break;
            z += d;
        }
    }
    float cover = 1. - smoothstep(.004, .004 + fine * 1.3, close);
    if (cover <= 0.) { gl_FragColor = vec4(0.); return; }
    at = best; // 살짝 스친 테두리도 가장 가까웠던 자리의 빛으로 칠한다
    vec2 e = vec2(.012, -.012);
    vec3 n = normalize(e.xyy * shape(turn(at + e.xyy)) + e.yyx * shape(turn(at + e.yyx)) + e.yxy * shape(turn(at + e.yxy)) + e.xxx * shape(turn(at + e.xxx)));
    vec3 light = normalize(vec3(-.5, .75, .6));
    float lit = dot(n, light) * .5 + .5, rim = pow(1. - clamp(n.z, 0., 1.), 2.);
    // 구슬일 때만 안에 결이 돈다
    vec3 g = turn(at) * 1.6;
    g.xz *= spin(S.z);
    lit -= .26 * smoothstep(.34, .56, fat) * smoothstep(.1, .95, sin(g.x * 3. + sin(g.y * 3. + S.z * .4) * 1.5 + g.z * 2.)) * smoothstep(1., .5, rim);
    // 틈새에는 그늘이 지고, 가장자리는 안에서 새는 빛으로 밝다.
    float nook = clamp(shape(turn(at + n * .16)) / .16, 0., 1.);
    vec3 col = mix(B, A, smoothstep(.10, .92, lit)) * mix(.80, 1., nook);
    col += rim * .30 * A + pow(max(dot(n, normalize(light + vec3(0., 0., 1.))), 0.), 40.) * .7;
    col = clamp(col, 0., 1.);
    gl_FragColor = vec4(col * cover, cover);
}`;

// 색상환에서 옆으로 옮긴 색. 내용물이 몸과 다른 색으로 빛나 보이게 한다.
function shift(hex, by, light, most = 1)
{
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), top = Math.max(r, g, b), gap = top - Math.min(r, g, b);
    const h = !gap ? 0 : top === r ? (g - b) / gap : top === g ? 2 + (b - r) / gap : 4 + (r - g) / gap, vivid = gap < .15 ? gap * 2 : most;
    const wide = vivid * Math.min(light, 1 - light);
    return [0, 8, 4].map((k) =>
    {
        const at = (k + h * 2 + by / 30 + 24) % 12;
        return light - wide * Math.max(-1, Math.min(at - 3, 9 - at, 1));
    });
}

// 모양 숫자로 뼈대 선을 만든다. 벌린 정도가 0이면 한 줄로 겹치고, 너비까지 0이면 점(공)이 된다.
function bone([wide, open, curve, tilt, wave])
{
    const out = [];
    for (let i = 0; i < 16; i++)
    {
        const a = i / 8 * Math.PI, u = Math.cos(a);
        out.push(u * wide, curve * (u * u - .5) + tilt * u + wave * Math.sin(u * 4.7) + Math.max(0, open) * Math.sin(a));
    }
    return out;
}

const Jelly =
{
    scale: 1,
    cost: 0,

    // 화면마다 WebGL 을 따로 열면 개수 제한에 걸리므로 하나를 함께 쓰고 결과만 옮겨 그린다.
    open()
    {
        if (this.gl !== undefined)
        {
            return this.gl;
        }
        this.board = document.createElement('canvas');
        this.board.width = this.board.height = 1024;
        this.inner = document.createElement('canvas');
        this.inner.width = this.inner.height = 320;
        const gl = this.board.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
        this.gl = gl;
        if (!gl)
        {
            return null;
        }
        const build = (fragment, names) =>
        {
            const program = gl.createProgram();
            for (const [type, code] of [[gl.VERTEX_SHADER, JELLY_VERTEX], [gl.FRAGMENT_SHADER, fragment]])
            {
                const shader = gl.createShader(type);
                gl.shaderSource(shader, code);
                gl.compileShader(shader);
                gl.attachShader(program, shader);
            }
            gl.bindAttribLocation(program, 0, 'a');
            gl.linkProgram(program);
            return gl.getProgramParameter(program, gl.LINK_STATUS) && { program, at: Object.fromEntries(names.map((k) => [k, gl.getUniformLocation(program, k)])) };
        };
        this.body = build(JELLY_FRAGMENT, ['P', 'C', 'px', 'clear', 'T', 'G', 'gem']);
        this.core = build(CORE_FRAGMENT, ['A', 'B', 'S', 'Q', 'fat', 'fine']);
        if (!this.body || !this.core)
        {
            this.gl = null;
            return null;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        // 0번은 안쪽 그림(기포 · 빛 · 물), 1번은 입체로 그린 입이다. 입은 그래픽 장치 안에서만 오가게 해 빠르다.
        gl.useProgram(this.body.program);
        gl.uniform1i(this.body.at.T, 0);
        gl.uniform1i(this.body.at.G, 1);
        for (const unit of [1, 0])
        {
            gl.activeTexture(gl.TEXTURE0 + unit);
            const texture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, texture);
            for (const [key, to] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
            {
                gl.texParameteri(gl.TEXTURE_2D, key, to);
            }
            if (unit)
            {
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
                this.stage = gl.createFramebuffer();
                gl.bindFramebuffer(gl.FRAMEBUFFER, this.stage);
                gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
                gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            }
        }
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        // 그래픽 장치를 잃으면 다음 그리기부터 투명 재질로 바꾼다.
        // 채팅에 띠가 많으면 브라우저가 오래된 것부터 끊는다. 그때는 마지막 그림을 둔 채 몇 번 다시 연다.
        const board = this.board;
        board.addEventListener('webglcontextlost', () =>
        {
            if (this.board === board && this.gl)
            {
                this.lost = (this.lost || 0) + 1;
                this.gl = this.lost > 5 ? null : undefined;
            }
        });
        return gl;
    },

    // 화면 밖에 있는 동안 그래픽 장치를 내놓는다. 그려 둔 그림은 남는다.
    close()
    {
        const { gl } = this;
        if (gl)
        {
            this.gl = undefined;
            this.board = null;
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        }
    },

    // 다시 보이게 되면 끊긴 횟수를 잊고 처음부터 연다.
    wake()
    {
        if (this.lost)
        {
            this.lost = 0;
            this.gl = this.gl || undefined;
        }
    },

    // 많이 굽은 곳에 점을 더 모아 끝이 각져 보이지 않게 하고, 점마다 안쪽 방향을 붙인다.
    trace(flat)
    {
        const n = flat.length / 2, at = (i) => [flat[((i + n) % n) * 2], flat[((i + n) % n) * 2 + 1]];
        const bend = Array.from({ length: n }, (_, i) =>
        {
            const [a, b, c] = [at(i - 1), at(i), at(i + 1)], u = [b[0] - a[0], b[1] - a[1]], w = [c[0] - b[0], c[1] - b[1]];
            return Math.abs(Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1]));
        });
        const sum = [0];
        for (let i = 0; i < n; i++)
        {
            const a = at(i), b = at(i + 1);
            sum.push(sum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]) + 24 * (bend[i] + bend[(i + 1) % n]) / 2 + 1e-4);
        }
        const round = [];
        for (let k = 0, i = 0; k < 96; k++)
        {
            const goal = sum[n] * k / 96;
            while (sum[i + 1] <= goal)
            {
                i++;
            }
            const t = (goal - sum[i]) / (sum[i + 1] - sum[i]), [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
            round.push([0, 1].map((j) => b[j] + .5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j])))));
        }
        const area = round.reduce((s, a, i) => s + a[0] * round[(i + 1) % 96][1] - a[1] * round[(i + 1) % 96][0], 0), way = area > 0 ? 1 : -1;
        const out = new Float32Array(384);
        round.forEach((p, i) =>
        {
            const a = round[(i + 95) % 96], b = round[(i + 1) % 96], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1;
            out.set([p[0], p[1], -y / l * way, x / l * way], i * 4);
        });
        return out;
    },

    // 구슬을 pen 의 (x, y) 에 크기 size 로 그린다. lips 는 모양 숫자 여섯 개다. 둘레에는 젤리로 번지는 빛을 깐다.
    gem(pen, { lips, color, x, y, size, yaw, tilt, roll, bright })
    {
        const gl = this.gl, wide = Math.round(Math.max(24, Math.min(256, size * 2.6 * this.dense))), deep = shift(color, 24, .50, .9), pale = shift(color, -22, .90);
        gl.useProgram(this.core.program);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.stage);
        gl.viewport(0, 0, wide, wide);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform3fv(this.core.at.A, pale);
        gl.uniform3fv(this.core.at.B, deep);
        gl.uniform3f(this.core.at.S, yaw, tilt, roll);
        gl.uniform2fv(this.core.at.Q, bone(lips));
        gl.uniform1f(this.core.at.fat, lips[5]);
        gl.uniform1f(this.core.at.fine, 2.6 / wide);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        const glow = pen.createRadialGradient(x, y, 0, x, y, size * 2.3), tone = pale.map((k) => Math.round(k * 255));
        glow.addColorStop(0, `rgba(${tone},${.95 * bright})`);
        glow.addColorStop(.45, `rgba(${tone},${.5 * bright})`);
        glow.addColorStop(1, `rgba(${tone},0)`);
        pen.fillStyle = glow;
        pen.fillRect(x - size * 2.4, y - size * 2.4, size * 4.8, size * 4.8);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        // pen 의 회전과 이동을 거친 자리를 몸 셰이더에 넘긴다.
        const m = pen.getTransform();
        this.gemAt = [m.a * x + m.c * y + m.e - 160, m.b * x + m.d * y + m.f - 160, size, wide / 256];
    },

    // out: 그릴 캔버스, bodies: [{ points, paint(ctx) }], shadow: [x, 크기]
    draw(out, size, color, bodies, shadow, clear)
    {
        const gl = this.open();
        if (!gl)
        {
            return false;
        }
        // 그래픽 장치가 느린 기기에서는 해상도를 낮춰 움직임이 끊기지 않게 한다.
        const began = performance.now();
        size = Math.min(1024, Math.max(60, Math.round(size * Math.max(this.scale, Math.min(1, 80 / size)))));
        if (out.width !== size)
        {
            out.width = out.height = size;
        }
        const ctx = out.getContext('2d'), k = size / JELLY_SIZE, rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, size, size);
        // 바닥에 비친 색. 가운데가 밝은 것은 젤리를 지난 빛이다.
        ctx.setTransform(k, 0, 0, k * .16, (160 + shadow[0]) * k, (160 + shadow[2]) * k);
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, shadow[1]);
        glow.addColorStop(0, `rgba(${rgb},.42)`);
        glow.addColorStop(.6, `rgba(${rgb},.24)`);
        glow.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = glow;
        ctx.fillRect(-160, -160, 320, 320);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.dense = k; // 입도 화면에 보이는 크기만큼만 계산한다
        const pen = this.inner.getContext('2d');
        for (const { points, paint } of bodies)
        {
            pen.setTransform(1, 0, 0, 1, 0, 0);
            pen.clearRect(0, 0, 320, 320);
            pen.setTransform(1, 0, 0, 1, 160, 160);
            this.gemAt = [0, 0, 0, 1];
            paint(pen);
            gl.useProgram(this.body.program);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.inner);
            gl.viewport(0, 1024 - size, size, size);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.uniform1f(this.body.at.clear, clear);
            gl.uniform4fv(this.body.at.gem, this.gemAt);
            gl.uniform4fv(this.body.at.P, this.trace(points));
            gl.uniform3f(this.body.at.C, rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
            gl.uniform1f(this.body.at.px, 1 / k);
            // 몸이 있는 네모 안만 계산한다. 나머지 픽셀은 어차피 비어 있다.
            const xs = points.filter((_, i) => i % 2 === 0), ys = points.filter((_, i) => i % 2), px = (v) => Math.round((v + 160) * k);
            const x0 = px(Math.min(...xs) - 4), x1 = px(Math.max(...xs) + 4), y0 = px(Math.min(...ys) - 4), y1 = px(Math.max(...ys) + 4);
            gl.enable(gl.SCISSOR_TEST);
            gl.scissor(x0, 1024 - y1, x1 - x0, y1 - y0);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            gl.disable(gl.SCISSOR_TEST);
            ctx.drawImage(this.board, 0, 0, size, size, 0, 0, size, size);
        }
        this.cost += (Math.min(30, performance.now() - began) - this.cost) * .1; // 처음 한 번 느린 것은 넘긴다
        if (this.cost > 9 && this.scale > .5)
        {
            this.scale *= .8;
            this.cost = 4;
        }
        return true;
    },
};

// 도형 하나와 눈 두 개로 된 캐릭터. 좌표계는 가운데가 0, 한 변이 200 이다.
// look.skin 은 재질이다. glass 는 투명, jelly 는 젤리(jelly.js), solid 는 불투명이다.
// 몸의 윤곽은 점 96개로 바꿔 두고 상태 사이를 스프링으로 오간다. 그림 파일은 쓰지 않는다.
const round = (rx, ry, y) => `M0 ${y - ry}C${rx * .56} ${y - ry} ${rx} ${y - ry * .56} ${rx} ${y}C${rx} ${y + ry * .56} ${rx * .56} ${y + ry} 0 ${y + ry}C${-rx * .56} ${y + ry} ${-rx} ${y + ry * .56} ${-rx} ${y}C${-rx} ${y - ry * .56} ${-rx * .56} ${y - ry} 0 ${y - ry}Z`;
const COMMA = 'M6 -84C44 -84 70 -56 70 -20C70 34 32 74 -20 88C-36 92 -44 78 -33 68C-18 56 -10 46 -8 36C-40 32 -58 8 -58 -20C-58 -56 -32 -84 6 -84Z';
const HOOK = 'M0 -94C42 -94 68 -68 68 -34C68 -8 50 6 36 16C28 22 26 26 25 32C23 45 13 50 0 50C-14 50 -25 42 -25 28C-25 4 -8 -8 6 -18C15 -24 18 -28 18 -34C18 -42 11 -47 0 -47C-10 -47 -15 -41 -19 -34C-26 -22 -38 -19 -50 -23C-62 -28 -66 -40 -62 -52C-53 -78 -30 -94 0 -94Z';
const STONE = 'M-6 -52C46 -58 84 -26 84 16C84 52 50 68 2 68C-50 68 -84 54 -84 18C-84 -22 -50 -48 -6 -52Z';
const BEAN = 'M-8 -80C38 -88 66 -52 64 -6C62 44 34 82 -8 82C-42 82 -58 58 -48 34C-41 17 -38 6 -44 -10C-56 -40 -46 -74 -8 -80Z';
const DOME = 'M0 -56C48 -56 88 -18 88 26C88 42 78 48 62 48C30 48 -30 48 -62 48C-78 48 -88 42 -88 26C-88 -18 -48 -56 0 -56Z';
const DROP = 'M4 -88C14 -88 22 -70 36 -48C56 -20 68 2 68 26C68 62 38 84 2 84C-36 84 -66 62 -66 26C-66 2 -52 -20 -32 -50C-20 -70 -8 -88 4 -88Z';
const EGG = 'M0 -82C40 -82 66 -30 66 14C66 56 38 82 0 82C-38 82 -66 56 -66 14C-66 -30 -40 -82 0 -82Z';
const BOX = 'M-34 -70H34C60 -70 70 -60 70 -34V34C70 60 60 70 34 70H-34C-60 70 -70 60 -70 34V-34C-70 -60 -60 -70 -34 -70Z';
const HILL = 'M0 -80C16 -80 24 -70 32 -54L76 32C90 60 78 74 50 74H-50C-78 74 -90 60 -76 32L-32 -54C-24 -70 -16 -80 0 -80Z';
const plain = (d, x, y, cx, cy, cs) => ({ idle: [d, 0, x, y, 10.5, cx, cy, cs], work: [d, 0, x, y, 10.5, cx, cy, cs], ask: [d, 15, x, y, 11.5, cx, cy, cs], done: [d, 0, x, y, 11, cx, cy, cs * 1.1] });
// 상태마다 [윤곽, 기울기, 눈 x, 눈 y, 눈 크기, 구슬 x, 구슬 y, 구슬 크기]. 적지 않은 상태는 대기의 몸을 쓴다.
const POSE =
{
    comma: { idle: [COMMA, 0, -2, -42, 10.5, 10, -2, 23], work: [COMMA, 6, -2, -42, 10.5, 10, -2, 23], ask: [HOOK, 0, 2, -70, 8.5, 0, 78, 11], done: [round(66, 66, 4), 0, 0, -16, 11.5, 0, 32, 23] },
    stone: { idle: [STONE, 0, 0, -23, 10.5, 0, 23, 24], work: [STONE, 0, 0, -23, 10.5, 0, 23, 24], ask: [STONE, -15, 0, -23, 11.5, 0, 23, 24], done: [STONE, 0, 0, -19, 11, 0, 30, 26] },
    bean: { idle: [BEAN, 0, 4, -38, 10.5, 8, 30, 24], work: [BEAN, 0, 4, -38, 10.5, 8, 30, 24], ask: [BEAN, 17, 4, -38, 11.5, 8, 30, 24], done: [BEAN, 0, 4, -32, 11, 8, 32, 25] },
    moon: { idle: [DOME, 0, 0, -31, 11, 0, 9, 24], work: [DOME, 0, 0, -31, 11, 0, 9, 24], ask: [DOME, -15, 0, -31, 12, 0, 9, 24], done: [round(78, 78, 0), 0, 0, -16, 12, 0, 32, 24] },
    drop: plain(DROP, 0, -4, 1, 38, 22),
    egg: plain(EGG, 0, -22, 0, 32, 24),
    box: plain(BOX, 0, -22, 0, 30, 23),
    hill: plain(HILL, 0, -4, 0, 41, 19),
};

// 구슬의 모양. [너비, 벌린 정도, 휜 정도, 기울기, 물결, 굵기]
// 너비가 0이고 굵으면 공이 된다. 어느 모양이든 통통하게 두어야 귀엽고, 가늘거나 진하면 무서워 보인다.
const LIPS =
{
    orb: [0, 0, 0, 0, 0, .72],
    egg: [.13, 0, 0, .04, 0, .62],
    roll: [.26, 0, 0, .12, 0, .50],
    smile: [.54, 0, .30, 0, 0, .25],
    ring: [.46, .46, 0, 0, 0, .25],
    droop: [.46, 0, -.20, 0, 0, .27],
    doze: [.24, 0, -.04, 0, 0, .42],
};
// 상태마다 오가는 모양. 앞의 것이 기본이고, 몇 초마다 다음으로 넘어간다.
const FACES = { idle: ['orb', 'egg'], work: ['roll', 'orb', 'egg'], ask: ['ring'], trouble: ['droop'], done: ['smile'], rest: ['doze'] };
// 몸마다 구슬이 떠다닐 수 있는 폭 [가로, 세로]
const ROAM = { comma: [1, .9], stone: [1.5, .9], bean: [.9, 1.1], moon: [1.5, .5], drop: [1, 1], egg: [1.1, 1.2], box: [1.3, 1.3], hill: [1, 1] };
const outlines = new Map();
let glassSeq = 0;
const TURN_LIMIT = .28;

function outline(d)
{
    if (!outlines.has(d))
    {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', d);
        const all = path.getTotalLength();
        outlines.set(d, Array.from({ length: 96 }, (_, i) => path.getPointAtLength(all * i / 96)).flatMap((p) => [p.x, p.y]));
    }
    return outlines.get(d);
}

function mix(hex, k)
{
    const to = k < 0 ? 0 : 255, a = Math.abs(k);
    return '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - a) + to * a).toString(16).padStart(2, '0')).join('');
}

// 몸의 가운데 아래에 둔다. 눈에 붙으면 입처럼 보이므로 눈과 간격을 띄운다.
// 부품. 눈과 안경은 눈 크기를 1로 두고 그린다.
const INK = '#10151a';
const spark = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`;
const EYES =
{
    oval: () => `<ellipse rx=".68" ry="1.2" fill="${INK}"/>${spark(.2, -.5, .24)}`,
    round: () => `<circle r="1.05" fill="${INK}"/>${spark(.34, -.38, .34)}`,
    dot: () => `<circle r=".56" fill="${INK}"/>`,
    shine: () => `<ellipse rx=".95" ry="1.2" fill="${INK}"/>${spark(.3, -.5, .36)}${spark(-.32, .42, .2)}`,
    sleepy: () => `<path d="M-.9 -.15H.9C.9 .55 .5 .95 0 .95S-.9 .55 -.9 -.15Z" fill="${INK}"/><path d="M-1.05 -.2H1.05" stroke="${INK}" stroke-width=".34" stroke-linecap="round"/>`,
    smile: () => `<path d="M-.8 .45Q0 -.95 .8 .45" fill="none" stroke="${INK}" stroke-width=".56" stroke-linecap="round"/>`,
    shut: () => `<path d="M-.8 -.2Q0 .75 .8 -.2" fill="none" stroke="${INK}" stroke-width=".5" stroke-linecap="round"/>`, // 쉬는 중
    line: () => `<path d="M-.75 0H.75" stroke="${INK}" stroke-width=".52" stroke-linecap="round"/>`,
    wink: (s) => s < 0 ? EYES.oval() : '<path d="M-.8 .3Q0 -.75 .8 .3" fill="none" stroke="#10151a" stroke-width=".52" stroke-linecap="round"/>',
};
const CAST = '<feOffset in="SourceAlpha" dx="-4" dy="-5" result="o"/><feGaussianBlur in="o" stdDeviation="4" result="b"/><feComposite in="SourceAlpha" in2="b" operator="out" result="d"/><feFlood flood-color="#000" flood-opacity=".3"/><feComposite in2="d" operator="in" result="x"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="x"/></feMerge>';
const pair = (shape) => shape(-1.45) + shape(1.45);
const GLASSES =
{
    round: () => `<g fill="#fff" fill-opacity=".28" stroke="#2c343c" stroke-width=".28">${pair((x) => `<circle cx="${x}" r="1.55"/>`)}</g>`,
    square: () => `<g fill="#fff" fill-opacity=".28" stroke="#b3402e" stroke-width=".34">${pair((x) => `<rect x="${x - 1.35}" y="-1.35" width="2.7" height="2.7" rx=".6"/>`)}</g>`,
    sun: () => `<path d="M-3.3 -.8H3.3" stroke="${INK}" stroke-width=".4" stroke-linecap="round"/>${pair((x) => `<path d="M${x - 1.4} -.95H${x + 1.4}V0C${x + 1.4} 1.7 ${x - 1.4} 1.7 ${x - 1.4} 0Z" fill="${INK}"/><path d="M${x - .8} .2L${x - .1} -.6" stroke="#fff" stroke-opacity=".6" stroke-width=".26" stroke-linecap="round"/>`)}`,
    mono: () => '<circle cx="1.45" r="1.65" fill="#fff" fill-opacity=".28" stroke="#d99a1c" stroke-width=".3"/><path d="M2.7 1.1Q3.5 2.6 2.9 4.2" fill="none" stroke="#d99a1c" stroke-width=".2" stroke-linecap="round"/>',
};
const HATS =
{
    beanie: '<circle cy="-36" r="10" fill="#fff"/><path d="M-44 4C-44 -40 44 -40 44 4Z" fill="#ff7a59"/><rect x="-49" y="-6" width="98" height="19" rx="9.5" fill="#ffb199"/>',
    beret: '<path d="M-2 -20L2 -32" stroke="#a92c3c" stroke-width="6" stroke-linecap="round"/><path d="M-54 -4C-54 -26 -20 -30 6 -26C34 -22 52 -12 48 2C44 12 -52 14 -54 -4Z" fill="#c93a4b"/>',
    crown: '<path d="M-28 4L-33 -25L-15 -11L0 -34L15 -11L33 -25L28 4Z" fill="#ffc93c" stroke="#ffc93c" stroke-width="7" stroke-linejoin="round"/>',
    cap: '<path d="M-42 6C-42 -40 42 -40 42 6Z" fill="#2f55c9"/><path d="M10 -2H62C74 -2 74 11 60 11H10Z" fill="#2447ad"/><circle cy="-29" r="4.5" fill="#2447ad"/>',
};

// 말랑한 몸. 몸 전체를 덮는 7 × 7 격자의 점들이 이웃과 스프링으로 이어져 있다.
// 한 곳을 잡아당기면 그 힘이 이웃으로 퍼지고, 놓으면 물결처럼 오가다 멈춘다. 바닥에 닿은 쪽은 잘 움직이지 않는다.
const GRID = 7, GAP = 40, EDGE = -120;
class Soft
{
    constructor()
    {
        this.at = new Float32Array(GRID * GRID * 2);
        this.v = new Float32Array(GRID * GRID * 2);
        this.awake = false;
    }

    // 누른 자리에서 바깥으로 물결을 만든다.
    ripple(x, y, power)
    {
        this.awake = true;
        for (let i = 0; i < GRID * GRID; i++)
        {
            const dx = EDGE + (i % GRID) * GAP - x, dy = EDGE + Math.floor(i / GRID) * GAP - y, far = Math.hypot(dx, dy) + 1;
            const k = power * Math.exp(-((far / 60) ** 2)) * Math.min(1, far / 25);
            this.v[i * 2] += dx / far * k;
            this.v[i * 2 + 1] += dy / far * k;
        }
    }

    step(dt, held, [gx, gy], brake)
    {
        if (!held && !this.awake)
        {
            return;
        }
        const { at, v } = this, force = new Float32Array(at.length);
        for (let r = 0; r < GRID; r++)
        {
            for (let c = 0; c < GRID; c++)
            {
                const i = r * GRID + c, x = EDGE + c * GAP, y = EDGE + r * GAP;
                const anchor = 95 + 330 * Math.min(1, Math.max(0, (y - 20) / 60)), grip = held ? 2400 * Math.exp(-((x - gx) ** 2 + (y - gy) ** 2) / 1500) : 0;
                for (let j = 0; j < 2; j++)
                {
                    const n = i * 2 + j;
                    let f = -at[n] * anchor - v[n] * (held ? Math.max(9, brake) : brake) - v[n] * grip * .02;
                    f += grip ? (held[j] - at[n]) * grip : 0;
                    for (const [on, k] of [[c > 0, -1], [c < GRID - 1, 1], [r > 0, -GRID], [r < GRID - 1, GRID]])
                    {
                        if (on)
                        {
                            const o = (i + k) * 2 + j;
                            f += (at[o] - at[n]) * 420 + (v[o] - v[n]) * 2.2;
                        }
                    }
                    force[n] = f;
                }
            }
        }
        let most = 0;
        for (let n = 0; n < at.length; n++)
        {
            v[n] += force[n] * dt;
            at[n] += v[n] * dt;
            most = Math.max(most, Math.abs(at[n]), Math.abs(v[n]) * .1);
        }
        this.awake = most > .03;
        if (!this.awake)
        {
            at.fill(0);
            v.fill(0);
        }
    }

    // 격자 사이를 매끈한 곡면으로 이어 그 자리가 얼마나 밀렸는지 낸다.
    push(x, y)
    {
        if (!this.awake)
        {
            return [0, 0];
        }
        const u = (x - EDGE) / GAP, w = (y - EDGE) / GAP, c = Math.floor(u), r = Math.floor(w);
        const curve = (t) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
        const a = curve(u - c), b = curve(w - r), clip = (k) => Math.max(0, Math.min(GRID - 1, k));
        let dx = 0, dy = 0;
        for (let j = 0; j < 4; j++)
        {
            for (let i = 0; i < 4; i++)
            {
                const n = (clip(r + j - 1) * GRID + clip(c + i - 1)) * 2, k = a[i] * b[j];
                dx += this.at[n] * k;
                dy += this.at[n + 1] * k;
            }
        }
        return [dx, dy];
    }
}

class Glass
{
    constructor(host, kind, look)
    {
        Object.assign(this, { host, kind, look, id: `g${glassSeq++}`, mood: 'idle', age: 9, turnOf: 0, nextFace: 4, clock: 1.2, visible: true });
        this.value = this.goal();
        this.speed = this.value.map(() => 0);
        // 움직임 값. 이름마다 [지금 값, 속도]이고, 목표를 스프링으로 따라간다.
        this.m = Object.fromEntries(['turnX', 'turnY', 'eyeX', 'eyeY', 'lean', 'squash', 'lag', 'slosh', 'jump'].map((k) => [k, [0, 0]]));
        this.soft = new Soft();
        this.lips = this.mouth();
        this.lipSpeed = this.lips.map(() => 0);
        this.floated = Math.random() * 40; // 떠다닌 정도. 여럿이 함께 있어도 저마다 다르게 움직인다
        this.roll = .5;
        this.at = [0, 0];
        this.flow = [0, 0];
        this.feel = { bounce: 40, stretch: 50 }; // 0 ~ 100. 놓은 뒤 튕기는 정도와 끌 때 늘어나는 정도
        this.pulled = [0, 0];
        this.thin = [0, 0, 0];
        Object.assign(this, { aim: null, held: null, grab: [0, 0], calm: false, wander: [0, 0], wanderAt: 0, actAt: 3, blinkAt: 2, blink: 0, glad: 0, idleFor: 0, jumps: 0 });
    }

    // 시선. x, y 는 -1 ~ 1 이고, null 이면 스스로 둘러본다.
    lookAt(x, y)
    {
        this.aim = x === null ? null : [x * .55, y * .55];
        this.idleFor = 0;
    }

    // 잡아당기기. 잡은 자리(좌표계 단위)와 끌린 거리를 받는다.
    hold(x, y)
    {
        this.grab = [x, y];
        this.held = [0, 0];
        this.idleFor = 0;
    }

    pull(dx, dy)
    {
        const far = Math.hypot(dx, dy) || 1, { stretch } = this.feel, k = (stretch < 50 ? 12 + stretch : 62 + (stretch - 50) * .46) * Math.tanh(far / 85) / far; // 멀리 끌수록 뻑뻑해진다
        this.held = [dx * k, dy * k];
    }

    release()
    {
        this.held = null;
    }

    // 새로 고른 눈을 바로 보여 준다. 웃는 중이면 멈추고 정면을 본다.
    showEyes()
    {
        this.glad = 0;
        this.age = 9;
        this.blink = 0;
        this.lookAt(0, 0);
    }

    poke()
    {
        this.m.squash[1] += 1.2;
        this.soft.ripple(...this.grab, 120);
        this.glad = .9;
        this.idleFor = 0;
    }

    leap(power)
    {
        this.m.jump[1] = -power;
        this.m.squash[1] -= .5;
    }

    spring(name, to, stiff, damp, dt)
    {
        const p = this.m[name];
        p[1] += ((to - p[0]) * stiff - p[1] * damp) * dt;
        p[0] += p[1] * dt;
    }

    goal()
    {
        const [d, ...rest] = POSE[this.kind][this.mood] || POSE[this.kind].idle;
        let shape = outline(d);
        if (this.look.skin === 'solid' && this.kind === 'moon' && this.mood === 'work')
        {
            // 불투명한 반달은 물 대신 몸이 차올랐다 줄어든다.
            const full = outline(POSE.moon.done[0]), k = (1 - Math.cos(this.clock * 1.8)) * .4;
            shape = shape.map((v, i) => v + (full[i] - v) * k);
        }
        return [...rest, this.mood === 'work' ? 1 : 0, this.mood === 'ask' ? 1 : 0, this.mood === 'done' ? 1 : 0, ...shape];
    }

    // 구슬이 지금 되려는 모양. 잡아당기면 놀라 고리가 되고, 누르면 웃는다.
    mouth()
    {
        const { mood, clock: t, held, glad } = this, list = FACES[mood];
        if (this.kind === 'comma' && mood === 'ask')
        {
            return LIPS.orb; // 물음표의 점 안에 들어간 구슬
        }
        const name = held && Math.hypot(...held) > 8 ? 'ring' : glad > 0 ? 'smile' : list[this.turnOf % list.length];
        const lips = [...LIPS[name]];
        if (!this.calm)
        {
            lips[5] *= 1 + Math.sin(t * (mood === 'work' ? 4 : 1.6)) * .035; // 숨 쉬듯 부푼다
            lips[3] += Math.sin(t * .9) * .15 * lips[0];
        }
        return lips;
    }

    // 구슬이 떠다닐 자리. 주기가 다른 물결을 겹쳐 같은 길을 되풀이하지 않게 한다.
    drift()
    {
        const { mood, clock: t, m } = this;
        if (this.kind === 'comma' && mood === 'ask')
        {
            return [0, 0];
        }
        const [wide, high, pace] = { idle: [22, 13, 1.3], work: [20, 13, 2.4], ask: [6, 5, 1], trouble: [8, 4, .8], done: [6, 6, 1.4], rest: [5, 2, .5] }[mood];
        const [kx, ky] = this.calm ? [0, 0] : ROAM[this.kind], u = this.floated;
        return [
            kx * wide * (Math.sin(u * .83) * .65 + Math.sin(u * .47 + 1.3) * .35) + 9 * Math.tanh((m.lean[0] - m.slosh[0]) * 2),
            ky * high * (Math.sin(u * 1.07 + .6) * .65 + Math.sin(u * .59) * .35) + (mood === 'rest' ? 5 * ky : 0),
            pace,
        ];
    }

    set(mood, now)
    {
        this.turnOf = 0;
        this.nextFace = this.clock + 3.5;
        this.mood = mood;
        this.age = now ? 9 : 0;
        if (now)
        {
            this.value = this.goal();
            this.speed.fill(0);
            this.lips = this.mouth();
            this.lipSpeed.fill(0);
        }
        else
        {
            this.idleFor = 0;
            this.m.squash[1] += .9;
            this.jumps = mood === 'done' ? 1 : 0;
        }
    }

    step(dt)
    {
        this.age += dt;
        this.clock += dt;
        const goal = this.goal();
        for (let i = 0; i < goal.length; i++)
        {
            this.speed[i] += ((goal[i] - this.value[i]) * 120 - this.speed[i] * 14) * dt;
            this.value[i] += this.speed[i] * dt;
        }
        this.mouth().forEach((to, i) =>
        {
            this.lipSpeed[i] += ((to - this.lips[i]) * 90 - this.lipSpeed[i] * 13) * dt;
            this.lips[i] += this.lipSpeed[i] * dt;
        });
        // 구슬은 젤리에 잠겨 있어 천천히 밀려가고, 부딪힌 듯 멈추지 않는다.
        const [tx, ty, pace = 1] = this.drift();
        this.floated += dt * pace;
        this.roll += dt * (this.mood === 'work' ? 1.6 : .5);
        [tx, ty].forEach((to, i) =>
        {
            this.flow[i] += ((to - this.at[i]) * 14 - this.flow[i] * 5.5) * dt;
            this.at[i] += this.flow[i] * dt;
        });
        this.live(dt);
    }

    live(dt)
    {
        const { m, mood, clock: t } = this;
        this.idleFor += dt;
        this.glad = Math.max(0, this.glad - dt);
        if (t > this.wanderAt)
        {
            this.wander = this.calm || Math.random() < .3 ? [0, 0] : [Math.random() * .9 - .45, Math.random() * .5 - .25];
            this.wanderAt = t + 2.5 + Math.random() * 3;
        }
        if (t > this.nextFace && !this.calm)
        {
            this.turnOf++;
            this.nextFace = t + 2.6 + Math.random() * 2.4;
        }
        if (t > this.blinkAt)
        {
            this.blink = .13;
            this.blinkAt = t + (Math.random() < .2 ? .28 : 1.8 + Math.random() * 3);
        }
        this.blink -= dt;
        // 일할 때는 아래를 보다가 커서가 오면 힐끗 본다.
        const [gx, gy] = this.held ? this.held.map((v) => v / 50) : this.aim || (mood === 'work' ? [.35 + Math.sin(t * 1.2) * .15, .5] : this.wander);
        this.spring('eyeX', gx, 130, 21, dt);
        this.spring('eyeY', gy, 130, 21, dt);
        // 얼굴이 도는 각은 어느 방향이든 약 10도에서 부드럽게 멈춘다. 더 돌면 눈 크기 차이가 커져 어그러져 보인다.
        const far = Math.hypot(gx, gy) || 1, limit = TURN_LIMIT * Math.tanh(far / TURN_LIMIT) / far;
        this.spring('turnX', gx * limit, 45, 13, dt);
        this.spring('turnY', gy * limit, 45, 13, dt);
        this.spring('lean', gx * .3 + (mood === 'work' ? Math.sin(t * 2) * .1 : 0), 40, 11, dt);
        this.spring('lag', m.lean[0] + this.pulled[0] / 60, 60, 11, dt);
        this.spring('slosh', m.lean[0] + this.pulled[0] / 30 + Math.sin(t * 1.1) * .03, 35, 8, dt);
        this.soft.step(dt, this.held, this.grab, 20 * Math.exp(-this.feel.bounce * .03));
        this.pulled = this.soft.push(0, 0);
        // 늘어난 만큼 옆이 가늘어져야 부피가 그대로인 젤리처럼 보인다.
        const [px, py] = this.soft.push(...this.grab), [bx, by] = this.soft.push(0, 60);
        const lx = px - bx, ly = py - by, rx = this.grab[0], ry = this.grab[1] - 70, long = Math.hypot(lx, ly);
        // 바닥에서 멀어지면 가늘어지고, 바닥 쪽으로 누르면 옆으로 퍼진다.
        this.thin = long < .3 ? [0, 0, 0] : [lx / long, ly / long, long / 130 * (lx * rx + ly * ry) / long / Math.hypot(rx, ry, 1)];
        this.spring('squash', mood === 'work' ? Math.sin(t * 3.2) * .013 : Math.sin(t * 1.7) * .009, 160, 18, dt);
        // 뛰기: 중력으로 떨어지고, 닿을 때 눌린다.
        m.jump[1] += 900 * dt;
        m.jump[0] += m.jump[1] * dt;
        if (m.jump[0] >= 0)
        {
            if (m.jump[1] > 60)
            {
                m.squash[1] += m.jump[1] / 130;
                if (this.jumps > 0)
                {
                    this.jumps--;
                }
            }
            m.jump[0] = 0;
            m.jump[1] = 0;
            if (this.jumps > 0 && this.age > .25)
            {
                this.leap(120);
            }
        }
        if (!this.calm && !this.held && t > this.actAt)
        {
            this.actAt = t + 7 + Math.random() * 6;
            const act = Math.random();
            if (mood === 'ask')
            {
                this.leap(75);
            }
            else if (act < .5)
            {
                m.squash[1] -= 1;
            }
            else
            {
                m.lean[1] += (Math.random() < .5 ? -1 : 1) * 1.6;
            }
        }
    }

    // 몸의 모든 점과 눈 · 소품 · 입이 함께 지나는 변형. 위쪽일수록 많이 기울고, 잡힌 자리는 끌려온다.
    warp(x, y)
    {
        const { lean, squash, lag, turnX } = this.m, high = Math.max(0, Math.min(1.2, (72 - y) / 150));
        const s = Math.max(-.3, Math.min(.34, squash[0]));
        let nx = x * (1 + s * .75) + (lean[0] * 13 + turnX[0] * 4) * high ** 1.4, ny = 74 + (y - 74) * (1 - s);
        nx += Math.sin(y * .045 + this.clock * 9) * Math.min(1.5, Math.abs(squash[1]) * .4);
        if (this.kind === 'comma' && this.mood !== 'done' && y > 34)
        {
            nx -= lag[0] * 15 * ((y - 34) / 54) ** 1.5;
        }
        const [dx, dy] = this.soft.push(x, y), [tx, ty, long] = this.thin;
        if (long)
        {
            // 당긴 방향의 수직으로 줄이거나 늘린다. 바닥에 닿은 쪽은 덜 바뀐다.
            const side = -nx * ty + (ny - 5) * tx, k = side * Math.max(-.3, Math.min(.24, long * .6)) * Math.min(1, Math.max(.25, (95 - y) / 60));
            nx += ty * k;
            ny -= tx * k;
        }
        // 바닥 아래로는 내려가지 않고 바닥에 눌린다. 0을 지날 때 끊기면 꼬리가 깨져 보이므로 한 식으로 잇는다.
        const room = Math.hypot(Math.max(0, 88 - ny), 5);
        return [nx + dx, ny + (dy > 0 ? room * Math.tanh(dy / room) : dy)];
    }

    draw()
    {
        const { id, kind, value, clock: t, mood } = this, { color } = this.look, solid = this.look.skin === 'solid';
        const [tilt, ex, ey, es, x0, y0, cs, work, ask, done] = value;
        // 구슬은 얼굴과 반대로 조금 밀려서 몸 안에 깊이가 있는 것처럼 보인다.
        const [wx, wy] = this.warp(x0 + this.at[0], y0 + this.at[1]), cx = wx - this.m.turnX[0] * 9, cy = wy - this.m.turnY[0] * 6 - (kind === 'comma' && ask > .5 ? Math.abs(Math.sin(t * 1.6)) * 3 : 0);
        const raw = value.slice(10), points = [], m = this.m;
        for (let i = 0; i < raw.length; i += 2)
        {
            points.push(...this.warp(raw[i], raw[i + 1]));
        }
        let d = 'M';
        for (let i = 0; i < points.length; i += 2)
        {
            d += `${i ? 'L' : ''}${points[i].toFixed(1)} ${points[i + 1].toFixed(1)}`;
        }
        d += 'Z';
        const hop = m.jump[0];
        const deep = mix(color, -.18), turn = tilt + m.lean[0] * 3;
        const inside = (this[kind] || this.basic).call(this, t, { cx, cy, work, ask, done, turn, color });
        const pearl = (path) => `<path d="${path}" fill="url(#${id}f)"/>`;
        const shell = (path) => `<path d="${path}" fill="#fff" filter="url(#${id}r)"/>`;
        if (!solid && this.jelly(points, turn, { cx, cy, cs, work, ask, done, hatted: HATS[this.look.wear] }))
        {
            const top = kind === 'bean' && done > .05 && !HATS[this.look.wear] ? inside.extra() : '';
            const cast = `<filter id="${id}a" filterUnits="userSpaceOnUse" x="-160" y="-160" width="320" height="320" color-interpolation-filters="sRGB">${CAST}</filter>`;
            this.layer.innerHTML = `<svg viewBox="-100 -104 200 208" aria-hidden="true" style="display:block;width:100%;overflow:visible"><defs>${cast}</defs><g transform="translate(0 ${hop.toFixed(1)}) rotate(${turn.toFixed(2)} 0 60)">${top}${this.face(...this.warp(ex, ey), es, points)}</g></svg>`;
            return;
        }
        if (this.canvas)
        {
            this.canvas = null;
            this.layer = null;
        }
        const extra = inside.extra && !(HATS[this.look.wear] && kind !== 'comma') ? `<g transform="translate(${(this.warp(0, -60)[0] * (ask > .5 ? .3 : 1)).toFixed(1)} ${(this.warp(0, -60)[1] + 60).toFixed(1)}) rotate(${((m.lag[0] - m.lean[0]) * -16).toFixed(1)} 0 -70)">${inside.extra(pearl, shell)}</g>` : '';
        const inner = solid ? '' : `<g clip-path="url(#${id}c)"><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(Math.max(cs, 1) * 1.6).toFixed(1)}" fill="${color}" opacity="${(.4 + done * .3).toFixed(2)}" filter="url(#${id}h)"/><g filter="url(#${id}s)">${inside.body}</g></g>`;
        const paint = solid ? [color, 1, color, 1] : ['#fff', .92, mix(color, .55), .8];
        // 가장자리에만 진한 색이 모이고 왼쪽 위에 빛이 맺히게 해 말랑한 입체나 유리처럼 보이게 한다.
        const rim = solid
            ? `<feOffset in="SourceAlpha" dx="-9" dy="-11" result="b0"/><feGaussianBlur in="b0" stdDeviation="10" result="b"/><feComposite in="SourceAlpha" in2="b" operator="out" result="e"/><feFlood flood-color="${mix(color, -.35)}" flood-opacity=".55"/>`
            : `<feGaussianBlur in="SourceAlpha" stdDeviation="8" result="b"/><feComposite in="SourceAlpha" in2="b" operator="out" result="e"/><feFlood flood-color="${deep}" flood-opacity=".95"/>`;
        const f = (n, body) => `<filter id="${id}${n}" filterUnits="userSpaceOnUse" x="-160" y="-160" width="320" height="320" color-interpolation-filters="sRGB">${body}</filter>`;
        this.host.innerHTML = `<svg viewBox="-100 -104 200 208" aria-hidden="true" style="display:block;width:100%;overflow:visible"><defs>`
            + `<linearGradient id="${id}f" gradientUnits="userSpaceOnUse" x1="-50" y1="-80" x2="50" y2="80"><stop stop-color="${paint[0]}" stop-opacity="${paint[1]}"/><stop offset="1" stop-color="${paint[2]}" stop-opacity="${paint[3]}"/></linearGradient>`
            + f('r', `${rim}<feComposite in2="e" operator="in" result="rim"/><feOffset in="SourceAlpha" dx="6" dy="8" result="o"/><feGaussianBlur in="o" stdDeviation="4" result="p"/><feComposite in="SourceAlpha" in2="p" operator="out" result="q"/><feFlood flood-color="#fff" flood-opacity="${solid ? .55 : .85}"/><feComposite in2="q" operator="in" result="lit"/><feMerge><feMergeNode in="rim"/><feMergeNode in="lit"/></feMerge>`)
            + f('a', CAST) + f('s', '<feGaussianBlur stdDeviation="1.5"/>') + f('h', '<feGaussianBlur stdDeviation="9"/>')
            + `<clipPath id="${id}c"><path d="${d}"/></clipPath></defs>`
            + `<g transform="translate(0 ${hop.toFixed(1)}) rotate(${turn.toFixed(2)} 0 60)">${extra}${pearl(d)}${inner}`
            + `${shell(d)}${this.lipsFlat(cx, cy, cs)}${this.face(...this.warp(ex, ey), es, points)}</g></svg>`;
    }

    // 불투명한 몸은 속이 안 보이므로 같은 모양을 겉에 옅게 그린다.
    lipsFlat(x, y, size)
    {
        const flat = bone(this.lips), path = [];
        for (let i = 0; i < 32; i += 2)
        {
            path.push(`${(flat[i] * size).toFixed(1)} ${(-flat[i + 1] * size).toFixed(1)}`);
        }
        return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" d="M${path.join('L')}Z" fill="none" stroke="${mix(this.look.color, .55)}" stroke-width="${(this.lips[5] * size * 2).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }

    // 젤리 몸. 회전과 뛰기를 점에 미리 적용해 넘기고, 눈과 소품은 그 위의 SVG 가 맡는다.
    jelly(points, turn, { cx, cy, cs, work, ask, done, hatted })
    {
        if (!Jelly.open())
        {
            return false;
        }
        const { host, kind, clock: t, m } = this, { color } = this.look;
        if (!this.canvas)
        {
            host.innerHTML = '<div style="position:relative"><canvas style="position:absolute;left:-30%;top:-26.92%;width:160%;height:153.85%;pointer-events:none"></canvas><div style="position:relative"></div></div>';
            [this.canvas, this.layer] = host.firstChild.children;
            this.sized = 0;
        }
        if (this.sized-- <= 0)
        {
            this.wide = (host.clientWidth || 160) * 1.6 * Math.min(3, Math.max(2, devicePixelRatio || 1));
            this.sized = 40;
        }
        const a = turn * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), hop = m.jump[0];
        const place = (list) =>
        {
            const out = new Float32Array(192);
            for (let i = 0; i < 192; i += 2)
            {
                const x = list[i], y = list[i + 1] - 60;
                out[i] = x * cos - y * sin;
                out[i + 1] = x * sin + y * cos + 60 + hop;
            }
            return out;
        };
        const enter = (pen) =>
        {
            pen.translate(0, 60 + hop);
            pen.rotate(a);
            pen.translate(0, -60);
        };
        const orb = (pen) =>
        {
            const bright = ask > .5 ? .7 + Math.sin(t * 4) * .3 : .75 + work * .2 * Math.sin(t * 3) + done * .25;
            Jelly.gem(pen, { lips: this.lips, color, x: cx, y: cy, size: Math.max(cs, .1), yaw: -m.turnX[0] * 1.2 + Math.sin(t * .7) * .3, tilt: .16 + Math.sin(t * .53) * .14 + m.turnY[0] * .8, roll: this.roll + m.slosh[0], bright });
        };
        const bubbles = (pen) => [[-34, 26, 3.4], [-22, 44, 2.2], [14, -58, 2.4], [44, -8, 3], [-46, 2, 2], [6, 56, 2.6]].forEach(([x, y, size], i) =>
        {
            const [bx, by] = this.warp(x, y + Math.sin(t * .5 + i * 2) * 3);
            pen.fillStyle = 'rgba(255,255,255,.38)';
            pen.beginPath();
            pen.arc(bx, by, size, 0, 7);
            pen.fill();
        });
        const bodies = [{ points: place(points), paint: (pen) =>
        {
            enter(pen);
            bubbles(pen);
            if (kind === 'moon')
            {
                const level = 16 - work * (12 + Math.sin(t * 1.4) * 14) - done * 50;
                pen.save();
                pen.rotate((-turn + (m.slosh[0] - m.lean[0]) * 16) * Math.PI / 180);
                pen.fillStyle = mix(color, -.12);
                pen.globalAlpha = .55;
                pen.beginPath();
                pen.moveTo(-160, 160);
                for (let x = -160; x <= 160; x += 16)
                {
                    pen.lineTo(x, level + Math.sin(x * .045 + t * 1.6) * (1.5 + work));
                }
                pen.lineTo(160, 160);
                pen.fill();
                pen.globalAlpha = 1;
                pen.restore();
            }
            if (kind !== 'comma' || ask < .5)
            {
                orb(pen);
            }
        } }];
        const more = (shape, x, y, inside) => bodies.push({ points: place(outline(shape).map((v, i) => v + (i % 2 ? y : x))), paint: (pen) =>
        {
            if (inside)
            {
                orb(pen);
            }
        } });
        if (kind === 'comma' && ask > .5)
        {
            more(round(17, 17, 0), cx, cy, true);
        }
        if (kind === 'stone' && done > .05 && !hatted)
        {
            more(round(38 * done, 21 * done, 0), 4, -72);
        }
        let left = 0, right = 0, low = -999;
        for (let i = 0; i < 192; i += 2)
        {
            left = Math.min(left, points[i]);
            right = Math.max(right, points[i]);
            low = Math.max(low, bodies[0].points[i + 1], bodies.length > 1 ? bodies[1].points[i + 1] : -999);
        }
        const wide = kind === 'comma' && this.mood !== 'done' ? .32 : .5;
        return Jelly.draw(this.canvas, this.wide, color, bodies, [kind === 'comma' && this.mood === 'idle' ? -8 : 0, (right - left) * wide * (1 + hop / 120), low - hop + 1], this.look.skin === 'glass' ? 1 : 0);
    }

    // 눈, 안경, 소품. 소품은 윤곽에서 머리 꼭대기와 얼굴 너비를 재서 붙이므로 몸이 바뀌어도 맞는다.
    face(x, y, size, points)
    {
        const { eye = 'oval', glasses = 'none', wear = 'none' } = this.look, { id, mood } = this;
        const { turnX, turnY, eyeX, eyeY, lag, lean } = this.m, gap = size * 1.45, room = mood === 'ask' && this.kind === 'comma' ? .45 : 1;
        const tx = Math.max(-.85, Math.min(.85, turnX[0])), ty = Math.max(-.85, Math.min(.85, turnY[0]));
        // 얼굴은 공 위에 붙어 있는 것처럼 돈다. 돌아간 쪽 눈은 좁아지고, 가까운 쪽 눈은 커진다.
        x += tx * 20 * room;
        y += ty * 13 * room;
        const type = (mood === 'done' && this.age < 1.8) || this.glad > 0 ? 'smile' : mood === 'rest' ? 'shut' : eye, sleepy = this.idleFor > 25 ? .3 : 1;
        const open = type === 'smile' || type === 'shut' ? 1 : this.blink > 0 ? .1 : sleepy;
        const eyes = [-1, 1].map((s) =>
        {
            const near = 1 - s * tx * .1, narrow = Math.cos(s * .38 + tx * .62) / Math.cos(.38);
            const dx = s * gap * Math.cos(tx * .6) + Math.max(-.9, Math.min(.9, eyeX[0])) * size * .32 * room, dy = eyeY[0] * size * .3 * room;
            return `<g transform="translate(${dx.toFixed(2)} ${dy.toFixed(2)}) scale(${(size * near * Math.max(.72, Math.min(1.08, narrow))).toFixed(2)} ${(size * near * open).toFixed(2)})">${EYES[type](s)}</g>`;
        }).join('');
        const at = `translate(${x.toFixed(1)} ${y.toFixed(1)})`;
        // 선글라스만 눈 위를 덮고, 나머지 렌즈는 눈 뒤에 둔다.
        const frame = GLASSES[glasses] ? `<g transform="${at} skewY(${(tx * 4).toFixed(1)}) scale(${(size * Math.cos(tx * .6)).toFixed(2)} ${size})">${GLASSES[glasses]()}</g>` : '';
        const sway = (lag[0] - lean[0]) * -14 + lean[0] * 6;
        let top = 999, left = 0, right = 0;
        for (let i = 1; i < points.length; i += 2)
        {
            top = Math.min(top, points[i]);
        }
        let sum = 0, count = 0;
        for (let i = 0; i < points.length; i += 2)
        {
            if (points[i + 1] < top + 3)
            {
                sum += points[i];
                count++;
            }
            if (points[i + 1] < top + 26)
            {
                left = Math.min(left, points[i] - x);
                right = Math.max(right, points[i] - x);
            }
        }
        const head = sum / count + tx * 4, scale = Math.max(.5, Math.min(1, (right - left) / 100));
        let extra = '';
        if (HATS[wear])
        {
            extra = `<g filter="url(#${id}a)"><g transform="translate(${head.toFixed(1)} ${(top + 9 * scale).toFixed(1)}) rotate(${(sway - 5).toFixed(1)}) scale(${(scale * Math.cos(tx * .35)).toFixed(2)} ${scale.toFixed(2)})">${HATS[wear]}</g></g>`;
        }
        if (wear === 'bow')
        {
            // 입을 가리지 않게 몸 맨 아래에 맨다. 쉼표는 꼬리가 시작되는 목에 맨다.
            let [bx, by] = this.warp(...(mood === 'ask' ? [0, 36] : [8, 43]));
            if (this.kind !== 'comma' || mood === 'done')
            {
                const low = Math.max(...points.filter((_, i) => i % 2)), foot = points.filter((_, i) => i % 2 === 0 && points[i + 1] > low - 12);
                bx = (Math.min(...foot) + Math.max(...foot)) / 2;
                by = low - 9;
            }
            extra = `<g filter="url(#${id}a)"><g transform="translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${(sway * .7).toFixed(1)}) scale(.9)"><path d="M0 0L-23 -13Q-28 0 -23 13ZM0 0L23 -13Q28 0 23 13Z" fill="#ff5d73" stroke="#ff5d73" stroke-width="5" stroke-linejoin="round"/><rect x="-7" y="-8" width="14" height="16" rx="6" fill="#e23c56"/></g></g>`;
        }
        if (wear === 'phones')
        {
            let a = 999, b = -999;
            for (let i = 0; i < points.length; i += 2)
            {
                if (Math.abs(points[i + 1] - y) < 9)
                {
                    a = Math.min(a, points[i]);
                    b = Math.max(b, points[i]);
                }
            }
            const cup = (cx) => `<rect x="${(cx - 9).toFixed(1)}" y="${(y - 17).toFixed(1)}" width="18" height="36" rx="9" fill="#64748b"/>`;
            const lift = top - 10 - (y - 8);
            extra = `<g filter="url(#${id}a)"><path d="M${a.toFixed(1)} ${(y - 8).toFixed(1)}C${a.toFixed(1)} ${(y - 8 + lift * 1.33).toFixed(1)} ${b.toFixed(1)} ${(y - 8 + lift * 1.33).toFixed(1)} ${b.toFixed(1)} ${(y - 8).toFixed(1)}" fill="none" stroke="#64748b" stroke-width="8"/>${cup(a)}${cup(b)}</g>`;
        }
        return `${extra}${glasses === 'sun' ? '' : frame}<g transform="${at}">${eyes}</g>${glasses === 'sun' ? frame : ''}`;
    }

    // 특징이 따로 없는 몸
    basic()
    {
        return { body: '' };
    }

    // 쉼표: 물어볼 때는 방울이 떨어져 나와 물음표의 점이 된다.
    comma(t, { ask })
    {
        const ball = round(17, 17, 0);
        return { body: '', extra: ask > .5 ? (pearl, shell) => `<g transform="translate(0 ${(78 - Math.abs(Math.sin(t * 1.6)) * 3).toFixed(1)})">${pearl(ball)}${shell(ball)}</g>` : null };
    }

    // 조약돌: 마친 일이 결로 쌓인다. 끝나면 작은 돌이 하나 더 올라간다.
    stone(t, { work, done, color })
    {
        const wave = (y, a, k) => `<path d="M-100 ${y}${Array.from({ length: 11 }, (_, i) => `L${i * 20 - 100} ${(y + Math.sin(i * .8 + t * (.6 + work) + k) * a).toFixed(1)}`).join('')}V${y + 11}H-100Z" fill="${mix(color, .2)}" opacity=".55"/>`;
        const small = round(38, 21, 0);
        return {
            body: wave(30, 2 + work * 1.5, 0) + wave(50, 2 + work * 1.5, 2),
            extra: done > .05 ? (pearl, shell) => `<g transform="translate(4 ${(-72 - (1 - done) * 60).toFixed(1)})" opacity="${Math.min(1, done).toFixed(2)}">${pearl(small)}${shell(small)}</g>` : null,
        };
    }

    // 콩: 일을 마치면 싹이 난다.
    bean(t, { done, color })
    {
        const leaf = (s, k) => `<path d="M0 0C${s * 5 * k} ${-16 * k} ${s * 24 * k} ${-18 * k} ${s * 30 * k} ${-12 * k}C${s * 26 * k} ${4 * k} ${s * 10 * k} ${6 * k} 0 0Z"/>`;
        const sprout = (x, y, h, k, paint) => `<g transform="translate(${x} ${y})" fill="${paint}"><path d="M0 0Q4 ${-h / 2} 0 ${-h}" stroke="${paint}" stroke-width="${6 * Math.max(.4, k)}" stroke-linecap="round" fill="none"/><g transform="translate(0 ${-h}) rotate(${Math.sin(t * 2) * 5})">${leaf(-1, k)}${leaf(1, k)}</g></g>`;
        return {
            body: '',
            extra: done > .05 ? () => sprout(4, -76, 16 * done, .85 * done, mix(color, -.08)) : null,
        };
    }

    // 반달: 안의 물이 일의 진행만큼 차오른다. 몸이 기울어도 물은 수평이다.
    moon(t, { work, done, turn, color })
    {
        const level = 16 - work * (12 + Math.sin(t * 1.4) * 14) - done * 50;
        const top = Array.from({ length: 15 }, (_, i) => `L${i * 20 - 140} ${(level + Math.sin(i * .9 + t * 1.6) * (1.5 + work)).toFixed(1)}`).join('');
        return { body: `<g transform="rotate(${(-turn + (this.m.slosh[0] - this.m.lean[0]) * 16).toFixed(2)})"><path d="M-140 140${top}V140Z" fill="${color}" opacity=".62"/></g>` };
    }
}

// 주소의 쿼리에서 쓰는 이름을 캐릭터의 이름으로 바꾼다. 목록에 없는 값은 기본값으로 그린다.
const NAMES =
{
    body: { comma: 'comma', bean: 'bean', square: 'box', dome: 'moon', drop: 'drop', triangle: 'hill', stone: 'stone', egg: 'egg' },
    wear: { none: 'none', beanie: 'beanie', beret: 'beret', cap: 'cap', crown: 'crown', headphones: 'phones', bowtie: 'bow' },
    glasses: { none: 'none', round: 'round', square: 'square', sunglasses: 'sun', monocle: 'mono' },
};
const FEEL = { bounce: 15, stretch: 8 }; // 놓은 뒤 튕기는 정도와 끌 때 늘어나는 정도(0 ~ 100). 일부러 약하게 둔다.
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, live = [];
let rest = 0;

// 둘레의 글자색을 젤리에 맞게 맑게 바꾼다. 초록은 형광색처럼 튀므로 조금 낮추고, 무채색은 밝기만 살짝 올린다.
function tint(host)
{
    const rgb = getComputedStyle(host).color.match(/[\d.]+/g).slice(0, 3).map((v) => v / 255), top = Math.max(...rgb), low = Math.min(...rgb);
    const out = top - low > .2 ? rgb.map((v) => (.24 + (v - low) / (top - low) * .66) * (rgb[1] === top ? .8 : 1)) : rgb.map((v) => v * .72 + .2);
    return '#' + out.map((v) => Math.round(Math.min(1, v) * 255).toString(16).padStart(2, '0')).join('');
}

function add(script)
{
    script.dataset.drawn = 1;
    const q = new URL(script.src).searchParams, pick = (key, other) => Object.hasOwn(NAMES[key], q.get(key)) ? NAMES[key][q.get(key)] : other;
    const size = Math.min(400, Math.max(24, Number(q.get('size')) || 84)), box = document.createElement('div');
    box.style.cssText = `width:${size}px;height:${size}px;flex:none;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none`;
    script.before(box);
    const g = new Glass(box, pick('body', 'comma'), { skin: 'jelly', color: tint(box), eye: 'oval', wear: pick('wear', 'none'), glasses: pick('glasses', 'none') });
    Object.assign(g, { calm, feel: calm ? { ...FEEL, bounce: 0 } : FEEL, shown: false, home: { left: [-.5, .06], right: [.5, .06] }[q.get('look')] || null });
    g.aim = g.home;
    let from = null, far = 0;
    box.onpointerdown = (e) =>
    {
        const r = box.getBoundingClientRect(), k = 200 / r.width;
        from = [e.clientX, e.clientY, k];
        far = 0;
        box.setPointerCapture(e.pointerId);
        g.hold((e.clientX - r.left) * k - 100, (e.clientY - r.top) * k - 104);
    };
    box.onpointermove = (e) =>
    {
        if (from)
        {
            const x = (e.clientX - from[0]) * from[2], y = (e.clientY - from[1]) * from[2];
            far = Math.max(far, Math.hypot(x, y));
            g.pull(x, y);
        }
    };
    box.onpointerup = box.onpointercancel = () =>
    {
        if (from)
        {
            from = null;
            g.release();
            if (far < 6)
            {
                g.poke();
            }
        }
    };
    live.push(g);
    // 브라우저가 한꺼번에 열어 두는 그래픽 장치는 열 개 남짓이다. 보일 때만 열고, 모두 안 보이면 바로 내놓는다.
    new IntersectionObserver((list) =>
    {
        g.shown = list.at(-1).isIntersecting;
        clearTimeout(rest);
        if (live.some((one) => one.shown))
        {
            Jelly.wake();
        }
        else
        {
            rest = setTimeout(() => Jelly.close(), 500);
        }
    }).observe(box);
}

const scan = () => document.querySelectorAll('script[src*="character.js"]:not([data-drawn])').forEach(add);
window.jellyCharacterScan = scan;
scan();
addEventListener('pointermove', (e) => live.forEach((g) =>
{
    const r = g.host.getBoundingClientRect(), w = Math.max(r.width, 160);
    g.lookAt(Math.tanh((e.clientX - r.left - r.width / 2) / w * 1.3), Math.tanh((e.clientY - r.top - r.height * .4) / w * 1.3));
}));
document.documentElement.addEventListener('pointerleave', () => live.forEach((g) => { g.aim = g.home; }));

// 한 번에 오래 건너뛰면 스프링이 튀므로 1/120초로 나눠 계산한다.
let last = 0, tick = 0;
requestAnimationFrame(function loop(now)
{
    const dt = Math.min(.05, (now - last) / 1000), on = live.filter((g) => g.shown);
    last = now;
    if (tick++ % 60 === 0)
    {
        on.forEach((g) => { g.look.color = tint(g.host); }); // 밝은 화면과 어두운 화면이 바뀌면 따라간다
    }
    for (const g of on)
    {
        for (let left = dt; left > 1e-4; left -= 1 / 120)
        {
            g.step(Math.min(left, 1 / 120));
        }
        g.draw();
    }
    requestAnimationFrame(loop);
});
})();
