export type SharpnessPreset = 'natural' | 'crisp' | 'ultra';
export type OutputFormat = 'image/jpeg' | 'image/png';

export interface LocalUpscaleConfig {
  sharpness: SharpnessPreset;
  outputFormat: OutputFormat;
  targetScale?: 2 | 4;
  maxDimension?: number;
}

export interface LocalUpscaleOutput {
  blob: Blob;
  objectUrl: string;
  width: number;
  height: number;
  durationMs: number;
  engine: 'webgl2' | 'canvas2d';
}

const VERTEX_SHADER_SRC = `#version 300 es
layout(location = 0) in vec2 a_position;
layout(location = 1) in vec2 a_texCoord;
out vec2 v_texCoord;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_texCoord = a_texCoord;
}
`;

// Pass 1: 16-tap Catmull-Rom bicubic resampling with gentle ringing clamp
const BICUBIC_FRAGMENT_SRC = `#version 300 es
precision highp float;

uniform sampler2D u_image;
uniform vec2 u_texSize;
in vec2 v_texCoord;
out vec4 outColor;

vec4 cubicWeights(float f) {
  float f2 = f * f;
  float f3 = f2 * f;
  // Catmull-Rom spline (a = -0.5)
  vec4 w;
  w.x = -0.5 * f + f2 - 0.5 * f3;
  w.y = 1.0 - 2.5 * f2 + 1.5 * f3;
  w.z = 0.5 * f + 2.0 * f2 - 1.5 * f3;
  w.w = -0.5 * f2 + 0.5 * f3;
  return w;
}

void main() {
  vec2 texelPos = v_texCoord * u_texSize - 0.5;
  vec2 f = fract(texelPos);
  vec2 base = floor(texelPos);

  vec4 wx = cubicWeights(f.x);
  vec4 wy = cubicWeights(f.y);

  vec4 sum = vec4(0.0);
  vec4 minSample = vec4(1.0);
  vec4 maxSample = vec4(0.0);

  for (int j = -1; j <= 2; j++) {
    float weightY = (j == -1) ? wy.x : ((j == 0) ? wy.y : ((j == 1) ? wy.z : wy.w));
    vec4 rowSum = vec4(0.0);
    for (int i = -1; i <= 2; i++) {
      float weightX = (i == -1) ? wx.x : ((i == 0) ? wx.y : ((i == 1) ? wx.z : wx.w));
      vec2 sampleCoord = (base + vec2(float(i), float(j)) + 0.5) / u_texSize;
      vec4 s = texture(u_image, clamp(sampleCoord, vec2(0.0), vec2(1.0)));
      if (i >= 0 && i <= 1 && j >= 0 && j <= 1) {
        minSample = min(minSample, s);
        maxSample = max(maxSample, s);
      }
      rowSum += s * weightX;
    }
    sum += rowSum * weightY;
  }

  // Clamp subtle bicubic overshoot to prevent halo ringing around high-contrast edges
  outColor = clamp(sum, minSample - 0.03, maxSample + 0.03);
}
`;

// Pass 2: Contrast-Adaptive Sharpening (CAS-inspired) + edge-aware micro-contrast
const CAS_FRAGMENT_SRC = `#version 300 es
precision highp float;

uniform sampler2D u_image;
uniform vec2 u_texSize;
uniform float u_sharpness;
in vec2 v_texCoord;
out vec4 outColor;

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

void main() {
  vec2 px = 1.0 / u_texSize;

  vec4 center = texture(u_image, v_texCoord);
  vec3 c = center.rgb;

  vec3 n = texture(u_image, clamp(v_texCoord + vec2(0.0, -px.y), 0.0, 1.0)).rgb;
  vec3 s = texture(u_image, clamp(v_texCoord + vec2(0.0, px.y), 0.0, 1.0)).rgb;
  vec3 w = texture(u_image, clamp(v_texCoord + vec2(-px.x, 0.0), 0.0, 1.0)).rgb;
  vec3 e = texture(u_image, clamp(v_texCoord + vec2(px.x, 0.0), 0.0, 1.0)).rgb;

  vec3 nw = texture(u_image, clamp(v_texCoord + vec2(-px.x, -px.y), 0.0, 1.0)).rgb;
  vec3 ne = texture(u_image, clamp(v_texCoord + vec2(px.x, -px.y), 0.0, 1.0)).rgb;
  vec3 sw = texture(u_image, clamp(v_texCoord + vec2(-px.x, px.y), 0.0, 1.0)).rgb;
  vec3 se = texture(u_image, clamp(v_texCoord + vec2(px.x, px.y), 0.0, 1.0)).rgb;

  vec3 minRGB = min(min(min(n, s), min(w, e)), c);
  vec3 maxRGB = max(max(max(n, s), max(w, e)), c);

  // Soft 3x3 cross + diagonal average for clean local detail extraction
  vec3 blur = (n + s + w + e) * 0.175 + (nw + ne + sw + se) * 0.075;
  vec3 detail = c - blur;

  // Attenuate sharpening in already razor-sharp or noisy flat regions
  float contrast = luma(maxRGB - minRGB);
  float adaptiveGain = u_sharpness * smoothstep(0.015, 0.18, contrast);

  vec3 sharpened = clamp(c + detail * adaptiveGain, minRGB - 0.04, maxRGB + 0.04);
  outColor = vec4(clamp(sharpened, 0.0, 1.0), center.a);
}
`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error('Failed to create WebGL shader.');
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || 'Unknown shader compile error';
    gl.deleteShader(shader);
    throw new Error(info);
  }
  return shader;
}

function createProgram(
  gl: WebGL2RenderingContext,
  vertexSrc: string,
  fragmentSrc: string
): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertexSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSrc);
  const program = gl.createProgram();
  if (!program) {
    throw new Error('Failed to create WebGL program.');
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program) || 'Unknown link error';
    gl.deleteProgram(program);
    throw new Error(info);
  }
  return program;
}

function sharpnessValue(preset: SharpnessPreset): number {
  switch (preset) {
    case 'natural':
      return 0.55;
    case 'crisp':
      return 0.95;
    case 'ultra':
      return 1.35;
  }
}

class WebGL2UpscaleRunner {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private bicubicProgram: WebGLProgram;
  private casProgram: WebGLProgram;
  private fboVao: WebGLVertexArrayObject;
  private screenVao: WebGLVertexArrayObject;
  private maxTextureSize: number;

  constructor() {
    this.canvas = document.createElement('canvas');
    const gl = this.canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) {
      throw new Error('WebGL2 unavailable');
    }
    this.gl = gl;
    this.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;

    this.bicubicProgram = createProgram(gl, VERTEX_SHADER_SRC, BICUBIC_FRAGMENT_SRC);
    this.casProgram = createProgram(gl, VERTEX_SHADER_SRC, CAS_FRAGMENT_SRC);

    // Pass 1 VAO (FBO render): UNPACK_FLIP_Y_WEBGL=0 stores image top-left at (0,0)
    // and FBO row 0 corresponds to NDC y=-1, preserving (0,0) at top-left in midTex.
    this.fboVao = this.createQuadVao(
      new Float32Array([
        -1, -1, 0, 0,
         1, -1, 1, 0,
        -1,  1, 0, 1,
         1,  1, 1, 1,
      ])
    );

    // Pass 2 VAO (Default framebuffer -> toBlob): canvas top-left is NDC (-1, +1),
    // which must sample (u=0, v=0) from midTex so output orientation is never flipped.
    this.screenVao = this.createQuadVao(
      new Float32Array([
        -1, -1, 0, 1,
         1, -1, 1, 1,
        -1,  1, 0, 0,
         1,  1, 1, 0,
      ])
    );
  }

  private createQuadVao(quadData: Float32Array): WebGLVertexArrayObject {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    if (!vao) throw new Error('Failed to create VAO');
    gl.bindVertexArray(vao);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, quadData, gl.STATIC_DRAW);

    // Explicit locations 0 (a_position) and 1 (a_texCoord) match VERTEX_SHADER_SRC
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    gl.bindVertexArray(null);
    return vao;
  }

  getMaxSize(): number {
    return this.maxTextureSize;
  }

  async upscale(
    source: HTMLImageElement | ImageBitmap,
    outWidth: number,
    outHeight: number,
    config: LocalUpscaleConfig
  ): Promise<Blob> {
    const gl = this.gl;
    const inWidth = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
    const inHeight = source instanceof HTMLImageElement ? source.naturalHeight : source.height;

    this.canvas.width = outWidth;
    this.canvas.height = outHeight;

    // Allocate GPU textures for two-pass bicubic + sharpening pipeline
    const srcTex = gl.createTexture();
    const midTex = gl.createTexture();
    const fbo = gl.createFramebuffer();

    if (!srcTex || !midTex || !fbo) {
      throw new Error('Failed to allocate GPU textures.');
    }

    try {
      // Never flip during texture unpack; handle orientation deterministically via screenVao
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.bindTexture(gl.TEXTURE_2D, srcTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

      // Intermediate texture at 4K output dimensions
      gl.bindTexture(gl.TEXTURE_2D, midTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        outWidth,
        outHeight,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null
      );

      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        midTex,
        0
      );

      // Pass 1: Catmull-Rom 16-tap Bicubic Upscale -> midTex
      gl.viewport(0, 0, outWidth, outHeight);
      gl.useProgram(this.bicubicProgram);
      gl.bindVertexArray(this.fboVao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, srcTex);
      gl.uniform1i(gl.getUniformLocation(this.bicubicProgram, 'u_image'), 0);
      gl.uniform2f(
        gl.getUniformLocation(this.bicubicProgram, 'u_texSize'),
        inWidth,
        inHeight
      );
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Pass 2: Contrast-Adaptive Sharpening -> default canvas framebuffer
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, outWidth, outHeight);
      gl.useProgram(this.casProgram);
      gl.bindVertexArray(this.screenVao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, midTex);
      gl.uniform1i(gl.getUniformLocation(this.casProgram, 'u_image'), 0);
      gl.uniform2f(
        gl.getUniformLocation(this.casProgram, 'u_texSize'),
        outWidth,
        outHeight
      );
      gl.uniform1f(
        gl.getUniformLocation(this.casProgram, 'u_sharpness'),
        sharpnessValue(config.sharpness)
      );
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.finish();

      const quality = config.outputFormat === 'image/jpeg' ? 0.92 : undefined;
      return await new Promise<Blob>((resolve, reject) => {
        this.canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error('Failed to encode upscaled image file.'));
          },
          config.outputFormat,
          quality
        );
      });
    } finally {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindVertexArray(null);
      gl.deleteTexture(srcTex);
      gl.deleteTexture(midTex);
      gl.deleteFramebuffer(fbo);
    }
  }
}

let sharedRunner: WebGL2UpscaleRunner | null = null;
let webgl2Disabled = false;

function getWebGLRunner(): WebGL2UpscaleRunner | null {
  if (webgl2Disabled) return null;
  if (sharedRunner) return sharedRunner;
  try {
    sharedRunner = new WebGL2UpscaleRunner();
    return sharedRunner;
  } catch {
    webgl2Disabled = true;
    return null;
  }
}

async function canvas2DFallbackUpscale(
  source: HTMLImageElement | ImageBitmap,
  outWidth: number,
  outHeight: number,
  config: LocalUpscaleConfig
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = outWidth;
  canvas.height = outHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable.');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, outWidth, outHeight);

  const quality = config.outputFormat === 'image/jpeg' ? 0.92 : undefined;
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode upscaled image.'));
      },
      config.outputFormat,
      quality
    );
  });
}

export function computeTarget4KDimensions(
  inWidth: number,
  inHeight: number,
  targetScale: 2 | 4 = 4,
  maxDimension = 3840
): { width: number; height: number } {
  const longEdge = Math.max(inWidth, inHeight);
  const desiredLong = Math.min(maxDimension, longEdge * targetScale);
  // Ensure at least 1.5x upscale when image is already large, capped at maxDimension
  const effectiveLong = Math.max(longEdge, Math.min(maxDimension, desiredLong));
  const ratio = effectiveLong / longEdge;
  return {
    width: Math.max(1, Math.round(inWidth * ratio)),
    height: Math.max(1, Math.round(inHeight * ratio)),
  };
}

export async function upscaleSourceLocally(
  source: HTMLImageElement | ImageBitmap,
  config: LocalUpscaleConfig
): Promise<LocalUpscaleOutput> {
  const start = performance.now();
  const inWidth = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const inHeight = source instanceof HTMLImageElement ? source.naturalHeight : source.height;

  const maxDim = config.maxDimension ?? 3840;
  const runner = getWebGLRunner();
  const safeMaxDim = runner ? Math.min(maxDim, runner.getMaxSize()) : maxDim;

  const { width: outWidth, height: outHeight } = computeTarget4KDimensions(
    inWidth,
    inHeight,
    config.targetScale ?? 4,
    safeMaxDim
  );

  let blob: Blob;
  let engine: 'webgl2' | 'canvas2d' = 'canvas2d';

  if (runner) {
    try {
      blob = await runner.upscale(source, outWidth, outHeight, config);
      engine = 'webgl2';
    } catch {
      blob = await canvas2DFallbackUpscale(source, outWidth, outHeight, config);
      engine = 'canvas2d';
    }
  } else {
    blob = await canvas2DFallbackUpscale(source, outWidth, outHeight, config);
  }

  const objectUrl = URL.createObjectURL(blob);
  return {
    blob,
    objectUrl,
    width: outWidth,
    height: outHeight,
    durationMs: Math.max(1, Math.round(performance.now() - start)),
    engine,
  };
}

export function isWebGL2Supported(): boolean {
  return getWebGLRunner() !== null;
}
