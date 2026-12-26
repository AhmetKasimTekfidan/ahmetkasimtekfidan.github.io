// WebGL2 birleştirici: dünya dokusu × ışık haritası + paralaks gökyüzü.
const VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }`;
const FS = `#version 300 es
precision highp float; out vec4 o;
uniform sampler2D uWorld,uLight,uSky,uFar,uNear; uniform vec2 uRes; uniform float uCy,uScroll,uViewH,uHero,uMx,uT;
float bayer(ivec2 p){ int x=p.x&3,y=p.y&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[y*4+x])+.5)/16.; }
vec4 layer(sampler2D t,vec2 c,float k,float mx){ vec2 s=vec2(textureSize(t,0)); float y=c.y-uScroll+uScroll*k+(s.y-uHero); vec2 q=vec2(clamp(c.x+floor(uMx*mx),0.,s.x-1.),clamp(y,0.,s.y-1.)); return texelFetch(t,ivec2(q),0); }
void main(){
  ivec2 f=ivec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y); vec2 c=vec2(f)+vec2(0.,uCy);
  vec4 w=texelFetch(uWorld,f,0); vec3 L=texture(uLight,(vec2(f)+.5)/uRes).rgb*2.; vec3 col;
  if(w.a<.25){ vec4 n=layer(uNear,c,.62,9.),m=layer(uFar,c,.32,4.); col=n.a>0.?n.rgb:m.a>0.?m.rgb:layer(uSky,c,.12,1.5).rgb; col+=max(L-.92,0.)*.12; }
  else if(w.a<.75) col=w.rgb*1.04+max(L-1.,0.)*.05;
  else { col=w.rgb*L; col+=L*L*.018; }
  vec2 v=vec2(c.x/uRes.x-.5,(c.y-uScroll)/uViewH-.5); col*=1.-.55*pow(clamp(dot(v,v)*1.75,0.,1.),1.4);
  col=pow(clamp(col,0.,1.),vec3(.94)); float d=bayer(ivec2(c))-.5; col=floor(col*40.+.5+d*.9)/40.;
  o=vec4(col,1);
}`;
export class Renderer {
  constructor(canvas) {
    const g = this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!g) throw new Error('WebGL2 yok');
    this.canvas = canvas;
    const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; };
    const p = this.p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); g.useProgram(p);
    this.u = {}; for (const n of ['uWorld', 'uLight', 'uSky', 'uFar', 'uNear', 'uRes', 'uCy', 'uScroll', 'uViewH', 'uHero', 'uMx', 'uT']) this.u[n] = g.getUniformLocation(p, n);
    this.tex = ['uWorld', 'uLight', 'uSky', 'uFar', 'uNear'].map((n, i) => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); const f = n === 'uLight' ? g.LINEAR : g.NEAREST; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, f); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, f); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); g.uniform1i(this.u[n], i); return t; });
    g.bindVertexArray(g.createVertexArray());
  }
  upload(i, w, h, data) { const g = this.g; g.activeTexture(g.TEXTURE0 + i); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, data); }
  resize(w, h, lw, lh, layers) {
    this.w = w; this.h = h; this.lw = lw; this.lh = lh; this.canvas.width = w; this.canvas.height = h; this.g.viewport(0, 0, w, h);
    this.upload(0, w, h, null); this.upload(1, lw, lh, null);
    layers.forEach((s, i) => this.upload(2 + i, s.w, s.h, new Uint8Array(s.d.buffer)));
  }
  draw(world, light, u) {
    const g = this.g;
    g.activeTexture(g.TEXTURE0); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, this.w, this.h, g.RGBA, g.UNSIGNED_BYTE, world);
    g.activeTexture(g.TEXTURE1); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, this.lw, this.lh, g.RGBA, g.UNSIGNED_BYTE, light);
    g.uniform2f(this.u.uRes, this.w, this.h);
    for (const k in u) g.uniform1f(this.u[k], u[k]);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
