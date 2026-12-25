// Bộ vẽ các khối báo giá bằng WebGL2, không dùng thư viện nào. Cả trang chỉ có một bộ vẽ:
// nó vẽ ở một canvas ẩn rồi chép sang canvas của từng khu, nên hình và shader chỉ phải nạp một lần.

import { build, guard, type Program } from "../gl/kit";
import { back, both, camera, place, spin, STILL, times, type Mat4, type Quat, type Vec3 } from "../gl/space";
import { columnsOf } from "./dots";
import { paintFaces } from "./faces";
import { HALF, INNARDS, PARTS, SOLIDS, SPREAD, type Kind, type Part } from "./kinds";
import { COVER_VERTEX, FLOOR_FRAGMENT, MOST, SHADE_FRAGMENT, SOLID_FRAGMENT, SOLID_VERTEX } from "./shaders";

export type Block = {
  kind: Kind;
  /** Tâm khối. Khối đứng trên sàn thì y = 0,5. */
  at: Vec3;
  turn?: Quat;
  size?: number;
  /** 0: đóng kín, 1: bung hết các lớp. */
  open?: number;
  /** 0: nút tắt, 1: nút bật. */
  on?: number;
  fade?: number;
  /** 0: đứng trên sàn, 1: đang bay ngoài sàn nên không đổ bóng, không soi bóng và không bị sàn che tối. */
  air?: number;
};

export type Shot = {
  eye: Vec3;
  look: Vec3;
  /** Góc mở dọc, radian. */
  tall: number;
  /** Dời tâm khung hình, tính theo nửa khung. */
  shift?: readonly [number, number];
  blocks: Block[];
  /** Độ rõ của hình phản chiếu và của bóng đổ trên sàn. */
  gloss?: number;
  dark?: number;
  time?: number;
};

export type Blocks = {
  /** Vẽ một cảnh lên canvas của khu; trả về ma trận máy quay để đặt chữ HTML đúng chỗ. */
  draw(target: HTMLCanvasElement, width: number, height: number, dpr: number, shot: Shot): Mat4;
  /** Đổi chữ trên màn chấm của khối "meter". */
  say(text: string): void;
  dispose(): void;
};

const SHADE = 384, STRIP: readonly [number, number] = [256, 16];

/**
 * Đặt máy quay theo điểm ảnh của trang: một đơn vị trong cảnh rộng đúng `unit` px, gốc cảnh (chân khối, trên sàn) rơi vào (x, y) của khung.
 * `pitch` là độ cúi, `yaw` là độ đi vòng sang bên.
 */
export function aim(width: number, height: number, unit: number, x: number, y: number, pitch: number, yaw: number, tall = 0.3): Omit<Shot, "blocks"> {
  const far = height / (2 * unit * Math.tan(tall / 2));
  return {
    eye: [far * Math.cos(pitch) * Math.sin(yaw), far * Math.sin(pitch), far * Math.cos(pitch) * Math.cos(yaw)],
    look: [0, 0, 0],
    tall,
    shift: [(x / width) * 2 - 1, 1 - (y / height) * 2],
  };
}

/** Trả về null nếu máy không chạy được WebGL2; khi đó các khu dùng ảnh chụp sẵn. */
export function createBlocks(icons: CanvasImageSource[], small: boolean, onLost: () => void): Blocks | null {
  const stage = document.createElement("canvas");
  const gl = stage.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" });
  if (!gl) return null;
  const tile = small ? 256 : 512, sheets = paintFaces(tile, icons);
  if (!sheets) return null;

  let solid: Program, shade: Program, floor: Program;
  try {
    solid = build(gl, SOLID_VERTEX, SOLID_FRAGMENT);
    shade = build(gl, COVER_VERTEX, SHADE_FRAGMENT);
    floor = build(gl, COVER_VERTEX, FLOOR_FRAGMENT);
  } catch (error) {
    console.error(error);
    return null;
  }

  const shapes = new Map<string, { array: WebGLVertexArrayObject; count: number }>();
  const shapeOf = (name: string) => {
    let shape = shapes.get(name);
    if (!shape) {
      const { vertex, index } = SOLIDS[name](), array = gl.createVertexArray();
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, vertex, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
      shape = { array, count: index.length };
      shapes.set(name, shape);
    }
    return shape;
  };
  const empty = gl.createVertexArray();

  const texture = (unit: number, min: number, mag: number) => {
    const made = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return made;
  };
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  // 0: hình vẽ, 1: lồi lõm, 2: chữ màn chấm, 3: bóng đổ, 4: hình phản chiếu.
  texture(0, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, sheets.art);
  gl.generateMipmap(gl.TEXTURE_2D);
  if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  texture(1, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, sheets.relief);
  gl.generateMipmap(gl.TEXTURE_2D);
  const strip = texture(2, gl.NEAREST, gl.NEAREST);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, ...STRIP);
  const shadeMap = texture(3, gl.LINEAR, gl.LINEAR);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, SHADE, SHADE);
  const shadeFrame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadeFrame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shadeMap, 0);
  let glassMap: WebGLTexture | null = null, glassFrame: WebGLFramebuffer | null = null, glassDepth: WebGLRenderbuffer | null = null, glassSize = [0, 0];
  const fitGlass = (w: number, h: number) => {
    if (glassSize[0] === w && glassSize[1] === h) return;
    gl.deleteTexture(glassMap);
    gl.deleteFramebuffer(glassFrame);
    gl.deleteRenderbuffer(glassDepth);
    glassSize = [w, h];
    glassMap = texture(4, gl.LINEAR_MIPMAP_NEAREST, gl.LINEAR);
    gl.texStorage2D(gl.TEXTURE_2D, 4, gl.RGBA8, w, h);
    glassDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, glassDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    glassFrame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, glassFrame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, glassMap, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, glassDepth);
  };

  for (const program of [solid, shade, floor]) {
    program.use();
    for (const [unit, name] of ["uArt", "uRelief", "uStrip", "uShade", "uGlass"].entries()) gl.uniform1i(program.at(name), unit);
    gl.uniform1f(program.at("uTile"), tile * 4);
  }
  gl.enable(gl.CULL_FACE);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const release = guard(gl, onLost);

  const boxes = { spot: new Float32Array(MOST * 4), turn: new Float32Array(MOST * 4), size: new Float32Array(MOST * 4) };
  const sendBoxes = ({ at }: Program, count: number) => {
    gl.uniform1i(at("uCount"), count);
    gl.uniform4fv(at("uSpot"), boxes.spot);
    gl.uniform4fv(at("uTurn"), boxes.turn);
    gl.uniform4fv(at("uSize"), boxes.size);
  };

  const drawPart = (part: Part, block: Block, base: Mat4, on: number, open: number) => {
    const { at } = solid, moved = part.move?.(on) ?? {}, spot = part.at ?? [0, 0, 0];
    // `spin` xoay quanh tâm núm (part.at), rồi `x`, `y` dời theo hướng đã xoay.
    const turn = moved.spin ? spin([0, 0, 1], moved.spin) : STILL, yaw = part.yaw ? spin([0, 1, 0], part.yaw) : STILL;
    const inner = times(place([spot[0], spot[1], spot[2] + SPREAD[part.layer] * open], turn), place([moved.x ?? 0, moved.y ?? 0, moved.z ?? 0], yaw));
    gl.uniformMatrix4fv(at("uPlace"), false, times(base, inner));
    gl.uniform3fv(at("uTint"), part.tint);
    gl.uniform1f(at("uRough"), part.rough);
    gl.uniform1f(at("uMetal"), part.metal ?? 0);
    gl.uniform1f(at("uClear"), part.clear ?? 0);
    gl.uniform1f(at("uLook"), part.look ?? 0);
    if (part.half) gl.uniform3fv(at("uHalf"), part.half);
    gl.uniform3fv(at("uFace"), part.faces ?? [-1, -1, -1]);
    if (part.show) gl.uniform4fv(at("uShow"), part.show);
    const shape = shapeOf(part.solid);
    gl.bindVertexArray(shape.array);
    gl.drawElements(gl.TRIANGLES, shape.count, gl.UNSIGNED_SHORT, 0);
  };
  const drawBlocks = (blocks: Block[]) => {
    blocks.forEach((block, k) => {
      const base = place(block.at, block.turn ?? STILL, block.size ?? 1), open = block.open ?? 0, on = block.on ?? 1;
      gl.uniform1i(solid.at("uSelf"), k);
      gl.uniform1f(solid.at("uFade"), block.fade ?? 1);
      gl.uniform1f(solid.at("uAir"), block.air ?? 0);
      gl.uniform1f(solid.at("uLit"), 0.12 + 0.88 * on);
      gl.uniform1f(solid.at("uOpen"), open);
      const apart = open > 0.002;
      if (apart) for (const part of INNARDS) drawPart(part, block, base, on, open);
      for (const part of PARTS[block.kind]) if (part.only !== (apart ? "shut" : "open")) drawPart(part, block, base, on, open);
    });
  };

  return {
    draw(target, width, height, dpr, shot) {
      const w = Math.round(width * dpr), h = Math.round(height * dpr);
      if (stage.width < w || stage.height < h) {
        stage.width = Math.max(stage.width, w);
        stage.height = Math.max(stage.height, h);
      }
      const view = camera(shot.eye, shot.look, shot.tall, width / height, shot.shift), blocks = shot.blocks.slice(0, MOST), gloss = shot.gloss ?? 0.34;
      let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
      blocks.forEach(({ kind, at, turn = STILL, size = 1, open = 0, air = 0 }, k) => {
        const half = HALF[kind];
        boxes.spot.set([...at, air], k * 4);
        boxes.turn.set(turn, k * 4);
        boxes.size.set([half[0] * size, half[1] * size, half[2] * size * (1 + open * 0.2), 0], k * 4);
        if (air > 0.4) return;
        minX = Math.min(minX, at[0] - half[0] * size);
        maxX = Math.max(maxX, at[0] + half[0] * size);
        minZ = Math.min(minZ, at[2]);
        maxZ = Math.max(maxZ, at[2]);
      });
      const area: Vec3 = [(minX + maxX) / 2 || 0, (minZ + maxZ) / 2 || 0, Math.max((maxX - minX) / 2, (maxZ - minZ) / 2, 0.5) + 1.7];

      // Bóng đổ.
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      shade.use();
      sendBoxes(shade, blocks.length);
      gl.uniform3fv(shade.at("uArea"), area);
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadeFrame);
      gl.viewport(0, 0, SHADE, SHADE);
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      solid.use();
      sendBoxes(solid, blocks.length);
      gl.uniformMatrix4fv(solid.at("uCamera"), false, view);
      gl.uniform1f(solid.at("uTime"), shot.time ?? 0);
      gl.enable(gl.DEPTH_TEST);
      // Hình phản chiếu: vẽ các khối lộn ngược xuống dưới sàn, nhỏ hơn cho nhẹ và tự nhiên bị mờ.
      const gw = Math.max(16, Math.round(w / 3)), gh = Math.max(16, Math.round(h / 3));
      fitGlass(gw, gh);
      gl.bindFramebuffer(gl.FRAMEBUFFER, glassFrame);
      gl.viewport(0, 0, gw, gh);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (gloss > 0) {
        gl.frontFace(gl.CW);
        gl.uniform1f(solid.at("uMirror"), -1);
        gl.uniform3f(solid.at("uEye"), shot.eye[0], -shot.eye[1], shot.eye[2]);
        drawBlocks(blocks);
        gl.frontFace(gl.CCW);
      }
      gl.activeTexture(gl.TEXTURE4);
      gl.generateMipmap(gl.TEXTURE_2D);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      floor.use();
      gl.uniformMatrix4fv(floor.at("uBack"), false, back(view));
      gl.uniform3fv(floor.at("uArea"), area);
      gl.uniform2f(floor.at("uPixel"), 1 / gw, 1 / gh);
      gl.uniform1f(floor.at("uGloss"), gloss);
      gl.uniform1f(floor.at("uDark"), shot.dark ?? 0.62);
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      solid.use();
      gl.enable(gl.DEPTH_TEST);
      gl.uniform1f(solid.at("uMirror"), 1);
      gl.uniform3fv(solid.at("uEye"), shot.eye);
      drawBlocks(blocks);
      gl.disable(gl.SCISSOR_TEST);

      if (target.width !== w || target.height !== h) {
        target.width = w;
        target.height = h;
      }
      const paper = target.getContext("2d");
      if (paper) {
        paper.globalCompositeOperation = "copy";
        paper.drawImage(stage, 0, stage.height - h, w, h, 0, 0, w, h);
      }
      return view;
    },
    say(text) {
      const [columns, rows] = STRIP, bytes = new Uint8Array(columns * rows), cells = columnsOf(text);
      // Canh phải như máy tính tiền: số cuối luôn nằm một chỗ.
      const from = 69 - 4 - cells.length;
      cells.forEach((bits, i) => {
        for (let row = 0; row < 8; row += 1) if ((bits >> row) & 1 && from + i >= 0) bytes[(row + 5) * columns + from + i] = 255;
      });
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, strip);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, columns, rows, gl.RED, gl.UNSIGNED_BYTE, bytes);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    },
    dispose: release,
  };
}

export { both, spin };
