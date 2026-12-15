/**
 * The page's one WebGL renderer. Every body on the page is drawn by it, on one canvas that is
 * never on the page; each drawing is then copied onto the body's own flat canvas behind its
 * content. So a page holds a single WebGL context however many objects it shows, and each drawing
 * sits in the page's own stacking order like any other element.
 *
 * A frame is drawn in two passes: every body first gets its own rectangle of the buffer and is
 * rendered there, then the rectangles are copied out, which costs one pass over the buffer per
 * frame instead of one per body. Edges are smoothed in a multisampled buffer of the renderer's
 * own, resolved once a frame over the part in use: a canvas that smooths its own buffer resolves
 * all of it for every copy.
 *
 * No library: one mesh shared by every body (the vertex shader shapes it), two programs, and one
 * small texture per body holding its content's colors.
 */
import type { TaFinish } from "../math/material";
import { taBuildMesh, TA_VERTEX_FLOATS } from "../math/mesh";
import type { TaDepths, TaRadii } from "../math/outline";
import type { TaMat3, TaVec3 } from "../math/pose";
import { taPackSheets, TA_SHEET_SIDE } from "../math/sheet";
import { TA_BODY_FRAGMENT, TA_BODY_VERTEX, TA_FLOOR_FRAGMENT, TA_FLOOR_VERTEX } from "./shaders";

/** A color, each channel 0..1, with a strength. */
export type TaTone = readonly [number, number, number, number];

/** Everything one drawing of a body needs. */
export interface TaDrawing {
  /** The body's own canvas. */
  readonly target: CanvasRenderingContext2D;
  /** The size of that canvas, in its own pixels. */
  readonly width: number;
  readonly height: number;
  /** The area of the scene the canvas covers, px about the middle of the face: x, y, width, height. */
  readonly area: readonly [number, number, number, number];
  readonly halfWidth: number;
  readonly halfHeight: number;
  readonly radii: TaRadii;
  readonly depths: TaDepths;
  readonly rotation: TaMat3;
  /** How its surfaces are turned for the light: its own rotation, or that of the face it stands on. */
  readonly turn: TaMat3;
  /** How far its face is drawn off its base, per px of depth: an object standing on another's face. */
  readonly lean: readonly [number, number];
  readonly drift: number;
  readonly rise: number;
  readonly perspective: number;
  /** The floor's normal, toward the viewer, and its place along it. */
  readonly floorUp: TaVec3;
  readonly floorAt: number;
  /** The direction shadows fall from, in the scene. */
  readonly key: TaVec3;
  /** The texture of the content's colors. */
  readonly swatch: WebGLTexture;
  /** A plain color for the front, when the content does not cover it. */
  readonly plain: readonly [number, number, number] | undefined;
  readonly finish: TaFinish;
  readonly light: TaVec3;
  /** The shadow's color and darkness; a strength of 0 draws none. */
  readonly shade: TaTone;
  /** The glow's color and strength. */
  readonly glow: TaTone;
}

/** The step the buffer's sides grow in, so small changes do not reallocate it. */
const BUFFER_STEP = 256;

/** Frames the buffer may stay much larger than needed before it is given back. */
const BUFFER_PATIENCE = 120;

const compile = (
  gl: WebGL2RenderingContext,
  vertex: string,
  fragment: string,
): WebGLProgram | null => {
  const program = gl.createProgram();
  const shaders = [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const;
  for (const [kind, source] of shaders) {
    const shader = gl.createShader(kind);
    if (shader === null) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    // Flagged now, freed with the program.
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true && !gl.isContextLost()) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
};

/** The locations of a program's uniforms, looked up once. */
const uniformsOf = (gl: WebGL2RenderingContext, program: WebGLProgram) => {
  const known = new Map<string, WebGLUniformLocation | null>();
  return (name: string): WebGLUniformLocation | null => {
    if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
    return known.get(name) ?? null;
  };
};

/** The renderer. */
export class TaRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly #gl: WebGL2RenderingContext;
  readonly #body: WebGLProgram;
  readonly #floor: WebGLProgram;
  readonly #bodyAt: (name: string) => WebGLUniformLocation | null;
  readonly #floorAt: (name: string) => WebGLUniformLocation | null;
  readonly #mesh: WebGLVertexArrayObject;
  readonly #bare: WebGLVertexArrayObject;
  readonly #buffers: WebGLBuffer[];
  readonly #walls: readonly [number, number];
  readonly #front: readonly [number, number];
  readonly #maxSide: number;
  readonly #samples: number;
  /** The multisampled buffer every body is drawn into, and its size. */
  #smooth: { frame: WebGLFramebuffer; color: WebGLRenderbuffer; depth: WebGLRenderbuffer };
  #smoothSize = { width: 0, height: 0 };
  #idle = 0;

  private constructor(
    canvas: HTMLCanvasElement,
    gl: WebGL2RenderingContext,
    body: WebGLProgram,
    floor: WebGLProgram,
  ) {
    this.canvas = canvas;
    this.#gl = gl;
    this.#body = body;
    this.#floor = floor;
    this.#bodyAt = uniformsOf(gl, body);
    this.#floorAt = uniformsOf(gl, floor);
    this.#maxSide = Math.min(
      TA_SHEET_SIDE,
      Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 2048,
      Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) || 2048,
    );
    this.#samples = Math.min(4, Number(gl.getParameter(gl.MAX_SAMPLES)) || 0);
    this.#smooth = {
      frame: gl.createFramebuffer(),
      color: gl.createRenderbuffer(),
      depth: gl.createRenderbuffer(),
    };

    const mesh = taBuildMesh();
    this.#walls = mesh.walls;
    this.#front = mesh.front;
    this.#mesh = gl.createVertexArray();
    gl.bindVertexArray(this.#mesh);
    const vertices = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
    const stride = TA_VERTEX_FLOATS * 4;
    const layout = [
      [0, 4, 0],
      [1, 4, 4],
      [2, 2, 8],
      [3, 1, 10],
    ] as const;
    for (const [location, size, offset] of layout) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset * 4);
    }
    const indices = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    this.#bare = gl.createVertexArray();
    gl.bindVertexArray(null);
    this.#buffers = [vertices, indices];

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0, 0, 0, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }

  /** Makes the renderer, or `null` where WebGL 2 is not to be had. */
  static make(): TaRenderer | null {
    if (typeof document === "undefined") return null;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = BUFFER_STEP;
      canvas.height = BUFFER_STEP;
      // The canvas's own buffer is plain: edges are smoothed in a buffer of the renderer's, which
      // is resolved once a frame over the part in use and no more.
      const gl = canvas.getContext("webgl2", {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
        powerPreference: "default",
      });
      if (gl === null) return null;
      const body = compile(gl, TA_BODY_VERTEX, TA_BODY_FRAGMENT);
      const floor = compile(gl, TA_FLOOR_VERTEX, TA_FLOOR_FRAGMENT);
      if (body === null || floor === null) {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return null;
      }
      return new TaRenderer(canvas, gl, body, floor);
    } catch {
      return null;
    }
  }

  /** Whether the GPU took the context away. */
  get lost(): boolean {
    return this.#gl.isContextLost();
  }

  /** The longest side a body's canvas may have, in its own pixels. */
  get maxSide(): number {
    return this.#maxSide;
  }

  /**
   * Uploads a small canvas of colors as a texture.
   *
   * @param source - The canvas.
   * @param into - The texture to fill again, when the body already has one.
   * @returns The texture, or `undefined` when the canvas cannot be read (it holds a picture from
   *   another site).
   */
  swatch(source: HTMLCanvasElement, into?: WebGLTexture): WebGLTexture | undefined {
    const gl = this.#gl;
    const texture = into ?? gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    } catch {
      if (into === undefined) gl.deleteTexture(texture);
      return undefined;
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  /** Frees a body's texture. */
  release(texture: WebGLTexture): void {
    this.#gl.deleteTexture(texture);
  }

  /** Grows the buffer to hold a sheet, and gives memory back after a long while of not needing it. */
  #fit(width: number, height: number): void {
    const { canvas } = this;
    const round = (value: number): number =>
      Math.max(BUFFER_STEP, Math.ceil(value / BUFFER_STEP) * BUFFER_STEP);
    const wanted = { width: round(width), height: round(height) };
    if (wanted.width > canvas.width || wanted.height > canvas.height) {
      canvas.width = Math.max(canvas.width, wanted.width);
      canvas.height = Math.max(canvas.height, wanted.height);
      this.#idle = 0;
      return;
    }
    if (canvas.width * canvas.height <= wanted.width * wanted.height * 3) {
      this.#idle = 0;
      return;
    }
    this.#idle++;
    if (this.#idle < BUFFER_PATIENCE) return;
    canvas.width = wanted.width;
    canvas.height = wanted.height;
    this.#idle = 0;
  }

  /** Sizes the multisampled buffer to the canvas's. */
  #fitSmooth(): void {
    const gl = this.#gl;
    const { width, height } = this.canvas;
    if (this.#smoothSize.width === width && this.#smoothSize.height === height) return;
    this.#smoothSize = { width, height };
    const { frame, color, depth } = this.#smooth;
    gl.bindRenderbuffer(gl.RENDERBUFFER, color);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.#samples, gl.RGBA8, width, height);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorageMultisample(
      gl.RENDERBUFFER,
      this.#samples,
      gl.DEPTH_COMPONENT16,
      width,
      height,
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  }

  #drawOne(job: TaDrawing): void {
    const gl = this.#gl;
    const depth = job.depths;
    const wall = Math.max(0, depth.thickness - depth.bevel - depth.round);

    if (job.shade[3] > 0.001 || job.glow[3] > 0.001) {
      const at = this.#floorAt;
      gl.useProgram(this.#floor);
      gl.bindVertexArray(this.#bare);
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.uniform4f(at("uArea"), ...job.area);
      gl.uniform2f(at("uHalf"), job.halfWidth, job.halfHeight);
      gl.uniform4f(at("uRadii"), ...job.radii);
      gl.uniform1f(at("uThick"), depth.thickness);
      gl.uniformMatrix3fv(at("uRot"), true, job.rotation);
      gl.uniform2f(at("uMove"), job.drift, job.rise);
      gl.uniform1f(at("uPersp"), job.perspective);
      gl.uniform3f(at("uFloorUp"), job.floorUp.x, job.floorUp.y, job.floorUp.z);
      gl.uniform1f(at("uFloorAt"), job.floorAt);
      gl.uniform3f(at("uKey"), job.key.x, job.key.y, job.key.z);
      gl.uniform4f(at("uShade"), ...job.shade);
      gl.uniform4f(at("uGlow"), ...job.glow);
      // The side of the floor away from the light.
      const across = Math.hypot(job.light.x, job.light.y);
      gl.uniform2f(
        at("uAway"),
        across < 0.05 ? 0 : -job.light.x / across,
        across < 0.05 ? 0 : -job.light.y / across,
      );
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    const at = this.#bodyAt;
    gl.useProgram(this.#body);
    gl.bindVertexArray(this.#mesh);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, job.swatch);
    gl.uniform1i(at("uSwatch"), 0);
    gl.uniform2f(at("uHalf"), job.halfWidth, job.halfHeight);
    gl.uniform4f(at("uRadii"), ...job.radii);
    gl.uniform3f(at("uDepth"), depth.bevel, wall, depth.round);
    gl.uniformMatrix3fv(at("uRot"), true, job.rotation);
    gl.uniformMatrix3fv(at("uTurn"), true, job.turn);
    gl.uniform2f(at("uLean"), ...job.lean);
    gl.uniform2f(at("uMove"), job.drift, job.rise);
    gl.uniform1f(at("uPersp"), job.perspective);
    gl.uniform4f(at("uArea"), ...job.area);
    gl.uniform3f(at("uLight"), job.light.x, job.light.y, job.light.z);
    gl.uniform4f(
      at("uFinish"),
      job.finish.shine,
      job.finish.focus,
      job.finish.rim,
      job.finish.clear,
    );
    const bounce = job.glow[3];
    gl.uniform3f(at("uBounce"), job.glow[0] * bounce, job.glow[1] * bounce, job.glow[2] * bounce);
    gl.uniform4f(at("uPlain"), 0, 0, 0, 0);
    gl.uniform1f(at("uFront"), 0);
    gl.drawElements(gl.TRIANGLES, this.#walls[1], gl.UNSIGNED_SHORT, this.#walls[0] * 2);
    if (job.plain !== undefined) gl.uniform4f(at("uPlain"), ...job.plain, 1);
    gl.uniform1f(at("uFront"), 1);
    gl.drawElements(gl.TRIANGLES, this.#front[1], gl.UNSIGNED_SHORT, this.#front[0] * 2);
  }

  /**
   * Draws bodies and copies each drawing onto its canvas.
   *
   * @param jobs - The drawings of this frame.
   */
  draw(jobs: readonly TaDrawing[]): void {
    const gl = this.#gl;
    if (jobs.length === 0 || gl.isContextLost()) return;
    for (const sheet of taPackSheets(jobs, this.#maxSide)) {
      this.#fit(sheet.width, sheet.height);
      this.#fitSmooth();
      const tall = this.canvas.height;
      // Only the part of the buffer this sheet uses is cleared, drawn and resolved.
      const used = [0, tall - sheet.height, sheet.width, sheet.height] as const;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.#smooth.frame);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(...used);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const cell of sheet.cells) {
        const job = jobs[cell.index];
        if (job === undefined) continue;
        const bottom = tall - cell.y - cell.height;
        gl.viewport(cell.x, bottom, cell.width, cell.height);
        gl.scissor(cell.x, bottom, cell.width, cell.height);
        this.#drawOne(job);
      }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.#smooth.frame);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.scissor(...used);
      const [x, y, wide, high] = used;
      gl.blitFramebuffer(
        x,
        y,
        x + wide,
        y + high,
        x,
        y,
        x + wide,
        y + high,
        gl.COLOR_BUFFER_BIT,
        gl.NEAREST,
      );
      gl.flush();
      for (const cell of sheet.cells) {
        const job = jobs[cell.index];
        if (job === undefined) continue;
        const pen = job.target;
        if (pen.canvas.width !== cell.width) pen.canvas.width = cell.width;
        if (pen.canvas.height !== cell.height) pen.canvas.height = cell.height;
        pen.globalCompositeOperation = "copy";
        pen.drawImage(
          this.canvas,
          cell.x,
          cell.y,
          cell.width,
          cell.height,
          0,
          0,
          cell.width,
          cell.height,
        );
      }
    }
  }

  /** Lets everything go, the context included. */
  dispose(): void {
    const gl = this.#gl;
    gl.deleteProgram(this.#body);
    gl.deleteProgram(this.#floor);
    gl.deleteVertexArray(this.#mesh);
    gl.deleteVertexArray(this.#bare);
    for (const buffer of this.#buffers) gl.deleteBuffer(buffer);
    gl.deleteFramebuffer(this.#smooth.frame);
    gl.deleteRenderbuffer(this.#smooth.color);
    gl.deleteRenderbuffer(this.#smooth.depth);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    this.canvas.width = 1;
    this.canvas.height = 1;
  }
}
