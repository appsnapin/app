import type { PhotoAdjust } from '../../../types';
import { getFilterById } from '../definitions';
import { bakeFilterLut } from './lut';
import { FRAGMENT_SHADER, VERTEX_SHADER } from './shaders.glsl';

export class WebGLFilterPipeline {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private tex: WebGLTexture;
  private lutTex: WebGLTexture;
  private vao: WebGLVertexArrayObject;
  private lost = false;

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas) {
    const gl = canvas.getContext('webgl2', {
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
    }) as WebGL2RenderingContext | null;

    if (!gl) {
      throw new Error('WebGL2 unavailable');
    }
    this.gl = gl;

    if ('addEventListener' in canvas) {
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.lost = true;
      });
    }

    this.program = this.createProgram(VERTEX_SHADER, FRAGMENT_SHADER);
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);

    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    // Fullscreen quad: pos (x,y), uv (u,v)
    const verts = new Float32Array([
      -1, -1, 0, 1,
       1, -1, 1, 1,
      -1,  1, 0, 0,
       1,  1, 1, 0,
    ]);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(this.program, 'a_pos');
    const uvLoc = gl.getAttribLocation(this.program, 'a_uv');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 16, 8);

    this.tex = this.createTexture(gl.LINEAR);
    this.lutTex = this.createTexture(gl.LINEAR);
  }

  isLost(): boolean {
    return this.lost || this.gl.isContextLost();
  }

  getMaxTextureSize(): number {
    return this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) as number;
  }

  render(source: TexImageSource, width: number, height: number, adjust: PhotoAdjust): void {
    const gl = this.gl;
    if (this.isLost()) throw new Error('WebGL context lost');

    gl.canvas.width = width;
    gl.canvas.height = height;
    gl.viewport(0, 0, width, height);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    // Source texture
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.uniform1i(gl.getUniformLocation(this.program, 'u_tex'), 0);

    // Filter LUT
    const filter = getFilterById(adjust.filterId);
    const lutData = bakeFilterLut(filter);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.lutTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, lutData);
    gl.uniform1i(gl.getUniformLocation(this.program, 'u_lut'), 1);

    const intensity = adjust.filterIntensity / 100;

    gl.uniform2f(gl.getUniformLocation(this.program, 'u_resolution'), width, height);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_exposure'), adjust.exposure + filter.base.exposure * intensity);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_brightness'), adjust.brightness);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_contrast'), adjust.contrast + filter.base.contrast * intensity);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_highlights'), adjust.highlights + filter.base.highlights * intensity);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_shadows'), adjust.shadows + filter.base.shadows * intensity);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_saturation'), adjust.saturation + filter.base.saturation * intensity);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_temperature'), adjust.temperature + filter.base.temperature * intensity);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_tint'), adjust.tint + filter.base.tint * intensity);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_grain'), Math.min(100, adjust.grain + filter.base.grain * intensity));
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_vignette'), Math.min(100, adjust.vignette + filter.base.vignette * intensity));
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_sharpen'), adjust.sharpen);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_blur'), adjust.blur);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_fade'), filter.base.fade * intensity);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_centerPop'), (filter.base.centerPop ?? 0) * intensity);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_bloomAmount'), (filter.bloom?.amount ?? 0) * intensity);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_bloomThreshold'), filter.bloom?.threshold ?? 0.75);

    gl.uniformMatrix3fv(
      gl.getUniformLocation(this.program, 'u_filterMatrix'),
      false,
      new Float32Array(filter.matrix3x3),
    );
    gl.uniform3fv(gl.getUniformLocation(this.program, 'u_splitShadow'), filter.splitTone.shadowRGB);
    gl.uniform3fv(gl.getUniformLocation(this.program, 'u_splitHighlight'), filter.splitTone.highlightRGB);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_splitBalance'), filter.splitTone.balance);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_splitAmount'), filter.splitTone.amount);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_filterIntensity'), intensity);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private createTexture(filter: number): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    return tex;
  }

  private createProgram(vsSource: string, fsSource: string): WebGLProgram {
    const gl = this.gl;
    const vs = this.compile(gl.VERTEX_SHADER, vsSource);
    const fs = this.compile(gl.FRAGMENT_SHADER, fsSource);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog) || 'Shader link failed');
    }
    return prog;
  }

  private compile(type: number, source: string): WebGLShader {
    const gl = this.gl;
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) || 'Shader compile failed');
    }
    return shader;
  }
}
