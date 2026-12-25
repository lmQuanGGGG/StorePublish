// Mấy việc lặt vặt mà cảnh WebGL nào trên trang cũng cần: dịch shader, nạp ảnh, chọn độ nét.

export type Program = {
  use(): void;
  at(name: string): WebGLUniformLocation | null;
};

/** Dịch và ghép một cặp shader; sai thì báo lỗi kèm lời nhắn của trình duyệt. */
export function build(gl: WebGL2RenderingContext, vertex: string, fragment: string): Program {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const shaders = gl.getAttachedShaders(program) ?? [];
    throw new Error([gl.getProgramInfoLog(program), ...shaders.map((shader) => gl.getShaderInfoLog(shader))].join("\n"));
  }
  const known = new Map<string, WebGLUniformLocation | null>();
  return {
    use: () => gl.useProgram(program),
    at(name) {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
      return known.get(name) ?? null;
    },
  };
}

/** `shared`: ảnh ở máy chủ khác, phải xin phép dùng chung thì WebGL mới đọc được. */
export async function picture(src: string, shared = false): Promise<HTMLImageElement> {
  const image = new Image();
  if (shared) image.crossOrigin = "anonymous";
  image.src = src;
  await image.decode();
  return image;
}

/** Độ nét vẽ: màn hình càng nhiều điểm ảnh càng nét, nhưng có trần để máy yếu không phải vẽ quá nhiều. */
export const sharpness = (width: number, height: number, most = 2, pixels = 3.4e6) => Math.min(window.devicePixelRatio || 1, most, Math.sqrt(pixels / Math.max(1, width * height)));

/**
 * Máy vẽ không kịp thì bớt nét từng nấc. Bớt rồi mà nhịp vẫn thế (điện thoại đang tiết kiệm pin, máy bận việc khác) thì trả lại như cũ và thôi hẳn.
 * Chạy êm được một lúc thì thử nâng lại một lần, phòng khi vừa rồi máy chỉ bận tạm.
 * Mỗi khung hình gọi hàm trả về một lần, kèm khoảng cách tới khung trước tính bằng giây.
 */
export function pacer(apply: (share: number) => void) {
  const gaps: number[] = [];
  let share = 1, before = 0, slow = 0, calm = 0, retried = false, done = false;
  const set = (next: number) => apply((share = next));
  return (gap: number) => {
    if (done || gap > 0.2 || gaps.push(gap) < 24) return;
    const usual = gaps.sort((a, b) => a - b)[12], late = usual > 0.024;
    gaps.length = 0;
    if (before && usual > before * 0.9) {
      done = true;
      return set(share / 0.7);
    }
    before = 0;
    slow = late ? slow + 1 : 0;
    calm = late ? 0 : calm + 1;
    if (share > 0.5 && slow > (retried ? 0 : 1)) {
      done = retried;
      before = usual;
      slow = 0;
      set(share * 0.7);
    } else if (share < 1 && calm > 9 && !retried) {
      retried = true;
      set(share / 0.7);
    }
  };
}

/**
 * Giữ độ nét cho canvas của một cảnh lớn: vẽ đủ điểm ảnh theo màn hình (tới 6,4 triệu, tức gần trọn màn hình 4K), máy vẽ không kịp thì tự bớt.
 * `fit` gọi khi khung đổi cỡ. `beat` gọi mỗi khung hình, ngay trước khi vẽ, vì đổi độ nét là canvas bị xoá trắng.
 */
export function keepSharp(resize: (width: number, height: number, ratio: number) => void, pixels = 6.4e6) {
  let width = 1, height = 1, share = 1;
  const apply = () => resize(width, height, sharpness(width, height, 2, pixels) * share);
  const beat = pacer((next) => {
    share = next;
    apply();
  });
  const fit = (w: number, h: number) => {
    width = w;
    height = h;
    apply();
  };
  return { fit, beat };
}

/** Báo khi máy thu hồi WebGL (thiếu bộ nhớ, đổi card đồ hoạ); trả về hàm gỡ và trả lại bộ nhớ. */
export function guard(gl: WebGL2RenderingContext, onLost: () => void) {
  const canvas = gl.canvas as HTMLCanvasElement;
  const lost = (event: Event) => {
    event.preventDefault();
    onLost();
  };
  canvas.addEventListener("webglcontextlost", lost);
  return () => {
    canvas.removeEventListener("webglcontextlost", lost);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
}
