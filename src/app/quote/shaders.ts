// Ánh sáng của cảnh báo giá: một phòng chụp sản phẩm với tấm đèn lớn trên đầu, một dải đèn đứng bên trái và nền sáng.
// Tính thẳng bằng công thức nên không cần tải ảnh môi trường nào.

/** Số khối nhiều nhất trong một cảnh (để tính bóng khối này đổ lên khối kia). */
export const MOST = 14;

const HEAD = `#version 300 es
precision highp float;
`;

export const STUDIO = `
float panel(vec2 p, vec2 size, float soft) {
  vec2 d = abs(p) - size;
  return (1. - smoothstep(-soft, soft, d.x)) * (1. - smoothstep(-soft, soft, d.y));
}
float lamp(vec3 d, vec3 to, vec3 side, vec2 size, float soft) {
  float k = dot(d, to);
  if (k <= .02) return 0.;
  return panel(vec2(dot(d, side), dot(d, cross(to, side))) / k, size, soft);
}
// Nhìn theo hướng d thì thấy sáng bao nhiêu; mặt càng nhám thì ánh đèn càng loang.
vec3 studio(vec3 d, float rough) {
  float soft = .05 + rough * 1.15;
  vec3 c = mix(vec3(.36, .36, .37), vec3(.62, .625, .64), smoothstep(-.55 - rough * .4, .6 + rough * .4, d.y));
  // Hai tấm chắn đen hai bên cho mép khối trắng có viền tối, tách khỏi nền sáng.
  c *= 1. - .62 * smoothstep(.62 - rough * .3, .97 + rough * .2, abs(d.x)) * (1. - smoothstep(.1, .8, abs(d.y)));
  c += vec3(2.55, 2.52, 2.46) * lamp(d, normalize(vec3(.1, 1., .42)), vec3(1., 0., 0.), vec2(1.25, .62), soft);
  c += vec3(1.75, 1.72, 1.66) * lamp(d, normalize(vec3(-.86, .34, .62)), normalize(vec3(.62, 0., .86)), vec2(.2, .95), soft * .8);
  c += vec3(.5, .53, .58) * lamp(d, normalize(vec3(.92, .2, .34)), normalize(vec3(-.34, 0., .92)), vec2(.16, .8), soft * .8);
  return c;
}
vec3 fill(vec3 n) {
  vec3 c = mix(vec3(.40, .395, .39), vec3(.66, .67, .69), n.y * .5 + .5);
  c += vec3(.62, .61, .59) * pow(max(dot(n, normalize(vec3(.06, .86, .5))) * .5 + .5, 0.), 2.4);
  c += vec3(.20, .195, .185) * max(dot(n, normalize(vec3(-.7, .3, .65))), 0.);
  return c;
}
vec3 film(vec3 c) {
  c *= .93;
  c = c * (1. + c * .12) / (1. + c * .42) * 1.27;
  return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c));
}
`;

const OTHERS = `
uniform int uCount;
uniform vec4 uSpot[${MOST}], uTurn[${MOST}], uSize[${MOST}];
vec3 turnBack(vec3 p, vec4 q) { vec3 t = 2. * cross(-q.xyz, p); return p + q.w * t + cross(-q.xyz, t); }
float gap(vec3 p, int k) {
  vec3 d = abs(turnBack(p - uSpot[k].xyz, uTurn[k])) - uSize[k].xyz + .14;
  return length(max(d, 0.)) + min(max(d.x, max(d.y, d.z)), 0.) - .14 + uSpot[k].w * 3.; // .w: khối đang bay thì coi như ở xa, khỏi đổ bóng
}
`;

export const SOLID_VERTEX = `${HEAD}
layout(location = 0) in vec3 aAt;
layout(location = 1) in vec3 aUp;
uniform mat4 uCamera, uPlace;
uniform float uMirror;
out vec3 vWorld, vNormal, vAt, vUp;
void main() {
  vec4 world = uPlace * vec4(aAt, 1.);
  vWorld = world.xyz;
  vNormal = mat3(uPlace) * aUp;
  vAt = aAt;
  vUp = aUp;
  world.y *= uMirror;
  gl_Position = uCamera * world;
}`;

/** uLook: 0 trơn, 1 có hình vẽ và lồi lõm, 2 màn kính, 3 ống kính. */
export const SOLID_FRAGMENT = `${HEAD}
in vec3 vWorld, vNormal, vAt, vUp;
uniform mat4 uPlace;
uniform vec3 uEye, uHalf, uTint, uFace;
uniform vec4 uShow;
uniform vec2 uShift;
uniform float uRough, uMetal, uClear, uLook, uTime, uFade, uMirror, uLit, uTile, uOpen, uAir;
uniform int uSelf;
uniform sampler2D uArt, uRelief, uStrip;
out vec4 color;
${STUDIO}
${OTHERS}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

void main() {
  vec3 n = normalize(vNormal), v = normalize(uEye - vWorld), base = uTint, glow = vec3(0.);
  float rough = uRough, clear = uClear, crease = 1.;

  if (uLook > .5 && uLook < 1.5) {
    // Vỏ đang khép thì chỗ giáp hai lớp chỉ là một khe mảnh: kẻ thẳng bằng công thức cho khỏi răng cưa.
    float off = abs(abs(vAt.z) - .3), wide = max(fwidth(vAt.z), .0012);
    if (uOpen < .002 && off < .03 && max(abs(vUp.x), abs(vUp.y)) > .2) {
      n = normalize(mat3(uPlace) * vec3(vUp.xy, 0.));
      crease *= 1. - .62 * (1. - smoothstep(.0045, .0045 + wide * 1.4, off)) * min(1., .011 / wide);
    }
    // Màu lấy từ uArt, chỗ lồi lõm lấy từ uRelief. uFace: ô hình của mặt trước, bốn mặt bên, mặt lưng.
    vec3 axis = abs(vUp), right = vec3(1., 0., 0.), down = vec3(0., -1., 0.), px = dFdx(vAt), py = dFdy(vAt);
    vec2 size = uHalf.xy; float tile = -1.;
    if (vUp.z > .6) tile = uFace.x;
    else if (vUp.z < -.6) { right.x = -1.; tile = uFace.z; }
    else if (axis.x > .6) { right = vec3(0., 0., -sign(vUp.x)); size.x = .5; tile = uFace.y; }
    else if (axis.y > .6) { down = vec3(0., 0., sign(vUp.y)); size.y = .5; tile = uFace.y; }
    if (tile >= 0.) {
      vec2 at = vec2(dot(vAt, right), dot(vAt, down)) / size;
      vec2 uv = (vec2(mod(tile, 4.), floor(tile / 4.)) + clamp(at * .5 + .5, .004, .996)) * .25;
      // Hai mặt kề nhau nằm ở hai ô hình khác nhau: tự đưa độ dốc để máy khỏi chọn nhầm cỡ ảnh ngay mép.
      vec4 art = textureGrad(uArt, uv, vec2(dot(px, right), dot(px, down)) / size * .125, vec2(dot(py, right), dot(py, down)) / size * .125), rel = textureLod(uRelief, uv, .8);
      base = mix(base, art.rgb, art.a);
      vec2 e = vec2(1.5 / uTile, 0.);
      float hx = textureLod(uRelief, uv + e.xy, 1.).r - textureLod(uRelief, uv - e.xy, 1.).r;
      float hy = textureLod(uRelief, uv + e.yx, 1.).r - textureLod(uRelief, uv - e.yx, 1.).r;
      n = normalize(n - 1.9 * (hx * (mat3(uPlace) * right) + hy * (mat3(uPlace) * down)));
      crease *= clamp(1. - 1.7 * (textureLod(uRelief, uv, 4.5).r - rel.r), .22, 1.08);
      rough = mix(rough, .2, rel.g);
      clear = max(clear, rel.g);
    }
  } else if (uLook > 1.5 && uLook < 2.5) {
    vec2 at = vec2(vAt.x, -vAt.y) / uHalf.xy * .5 + .5;
    if (vUp.z > .9) {
      if (uShow.x < .5) {
        vec4 art = texture(uArt, (vec2(mod(uFace.x, 4.), floor(uFace.x / 4.)) + clamp(at, .002, .998)) * .25);
        base = vec3(.006); glow = art.rgb * art.a * uLit;
      } else {
        // Màn chấm: mỗi ô một chấm, chấm nào sáng thì đọc trong uStrip (mỗi điểm ảnh là một chấm).
        vec2 g = at * uShow.yz, id = floor(g), f = fract(g) - .5;
        float wide = max(fwidth(g.x), fwidth(g.y)), on;
        if (uShow.x < 1.5) on = texelFetch(uStrip, ivec2(id + uShift), 0).r;
        else {
          vec2 q = (id + .5) / uShow.yz * 2. - 1.;
          float r = length(q), turn = atan(q.y, q.x);
          on = pow(.5 + .5 * sin(r * 12.5 - uTime * 2.6 + sin(turn * 5. + uTime * .9) * .45), 2.2) * smoothstep(1., .5, r);
          on = max(on, exp(-r * r * 22.));
        }
        float dot1 = mix(1. - smoothstep(.36 - wide * .5, .36 + wide * .5, length(f)), .41, smoothstep(.7, 1.5, wide));
        base = vec3(.007);
        glow = mix(vec3(.018, .018, .02), mix(vec3(1., .985, .94), uTint, uShow.w), on * uLit) * dot1;
      }
    }
  } else if (uLook > 2.5) {
    // Ống kính: lòng sâu tối, lớp tráng phủ ánh tím và lục.
    float r = length(vAt.xy) / uHalf.x;
    base = mix(vec3(.004, .005, .008), vec3(.03, .032, .04), smoothstep(.55, 1., r));
    vec3 inner = normalize(mix(n, vec3(0., 0., 1.), .55));
    glow = studio(reflect(-v, inner), .02) * mix(vec3(.10, .03, .16), vec3(.02, .10, .10), smoothstep(.1, .8, r)) * .8;
    glow += vec3(.05, .012, .07) * exp(-pow((r - .42) * 9., 2.)) + vec3(.006, .03, .04) * exp(-pow((r - .7) * 11., 2.));
  }

  // Khối bên cạnh và mặt sàn che bớt sáng.
  vec3 near = vWorld.y + n.y * vec3(.07, .22, .6) + uAir * 3.;
  for (int k = 0; k < uCount; k++) {
    if (k == uSelf) continue;
    near = min(near, vec3(gap(vWorld + n * .07, k), gap(vWorld + n * .22, k), gap(vWorld + n * .6, k)));
  }
  float ao = 1. - .9 * dot(clamp(1. - near / vec3(.07, .22, .6), 0., 1.), vec3(.3, .34, .36));

  float side = clamp(dot(n, v), .001, 1.);
  vec3 bounce = reflect(-v, n), f0 = mix(vec3(.04), base, uMetal);
  vec4 r = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
  vec2 ab = vec2(-1.04, 1.04) * (min(r.x * r.x, exp2(-9.28 * side)) * r.x + r.y) + r.zw;
  vec3 c = base * (1. - uMetal) * fill(n) * ao * crease;
  c += studio(bounce, rough) * (f0 * ab.x + ab.y) * mix(ao, 1., .25) * crease;
  c += glow;
  float coat = clear * (.04 + .96 * pow(1. - side, 5.));
  c = mix(c, studio(bounce, .03) * mix(ao, 1., .4), coat);
  // Hạt nhám li ti của nhựa.
  c *= 1. + (hash(floor(vAt.xy * 420.) + floor(vAt.z * 420.)) - .5) * .02 * (1. - clear);
  float a = uFade;
  if (uMirror < 0.) a *= exp(-max(vWorld.y, 0.) * 4.2) * (1. - uAir);
  color = vec4(clamp(film(c), 0., 1.) * a, a);
}`;

const COVER = `${HEAD}
out vec2 vAt;
void main() {
  vAt = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(vAt, 0., 1.);
}`;

export const COVER_VERTEX = COVER;

/** Bóng đổ của các khối, tính sẵn trên một tấm bản đồ nhỏ của mặt sàn (uArea: tâm x, tâm z, nửa cạnh). */
export const SHADE_FRAGMENT = `${HEAD}
in vec2 vAt;
uniform vec3 uArea;
out vec4 color;
${OTHERS}
void main() {
  vec3 p = vec3(uArea.x + vAt.x * uArea.z, 0., uArea.y + vAt.y * uArea.z), up = normalize(vec3(-.16, 1., -.1));
  float dark = 0., all = 0.;
  for (int i = 0; i < 12; i++) {
    float h = .02 + .085 * float(i), wide = .05 + h * .62, d = 9., w = exp(-h * 1.9);
    for (int k = 0; k < uCount; k++) d = min(d, gap(p + up * h, k));
    float t = max(d, 0.) / wide;
    dark += w * exp(-t * t * 1.3);
    all += w;
  }
  dark /= all;
  // Ngay chỗ chạm sàn có một viền tối hẳn.
  float touch = 9.;
  for (int k = 0; k < uCount; k++) touch = min(touch, gap(p + vec3(0., .012, 0.), k));
  dark = 1. - (1. - dark * .9) * (1. - .55 * exp(-max(touch, 0.) * 24.));
  color = vec4(dark, 0., 0., 1.);
}`;

/** Mặt sàn: bóng đổ và hình phản chiếu mờ của các khối. Chỗ không có gì thì trong suốt để lộ nền trang. */
export const FLOOR_FRAGMENT = `${HEAD}
in vec2 vAt;
uniform mat4 uBack;
uniform vec3 uArea;
uniform vec2 uPixel;
uniform float uGloss, uDark;
uniform sampler2D uShade, uGlass;
out vec4 color;
void main() {
  vec4 a = uBack * vec4(vAt, -1., 1.), b = uBack * vec4(vAt, 1., 1.);
  vec3 from = a.xyz / a.w, way = b.xyz / b.w - from;
  float t = -from.y / way.y;
  if (t < 0. || t > 1.) discard;
  vec3 p = from + way * t;
  vec2 at = (p.xz - uArea.xy) / uArea.z;
  float dark = texture(uShade, at * .5 + .5).r * step(max(abs(at.x), abs(at.y)), 1.) * uDark;
  vec2 uv = vAt * .5 + .5;
  vec4 glass = vec4(0.);
  float all = 0.;
  for (int i = 0; i < 12; i++) {
    float k = float(i) * 2.4, r = sqrt((float(i) + .5) / 12.);
    float w = 1. - r * .5;
    glass += textureLod(uGlass, uv + vec2(cos(k), sin(k)) * r * uPixel * 13., 2.2) * w;
    all += w;
  }
  glass *= uGloss / all;
  // Bóng đen nằm dưới, hình phản chiếu phủ lên.
  color = vec4(glass.rgb, glass.a + dark * (1. - glass.a));
  // Rắc hạt rất nhẹ để vùng bóng mờ không hiện vân bậc.
  color.a += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 128. * smoothstep(0., .02, color.a);
}`;
