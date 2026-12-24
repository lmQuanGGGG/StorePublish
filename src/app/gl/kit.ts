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
