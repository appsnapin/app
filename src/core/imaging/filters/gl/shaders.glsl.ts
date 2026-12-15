export const VERTEX_SHADER = `#version 300 es
in vec2 a_pos;
in vec2 a_uv;
out vec2 v_uv;

void main() {
  v_uv = a_uv;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_tex;
uniform sampler2D u_lut;
uniform vec2 u_resolution;

uniform float u_exposure;
uniform float u_brightness;
uniform float u_contrast;
uniform float u_highlights;
uniform float u_shadows;
uniform float u_saturation;
uniform float u_temperature;
uniform float u_tint;
uniform float u_grain;
uniform float u_vignette;
uniform float u_sharpen;
uniform float u_blur;
uniform float u_fade;
uniform float u_centerPop;
uniform float u_bloomAmount;
uniform float u_bloomThreshold;

uniform mat3 u_filterMatrix;
uniform vec3 u_splitShadow;
uniform vec3 u_splitHighlight;
uniform float u_splitBalance;
uniform float u_splitAmount;
uniform float u_filterIntensity;

vec3 srgbToLinear(vec3 c) {
  vec3 low = c / 12.92;
  vec3 high = pow((c + 0.055) / 1.055, vec3(2.4));
  return mix(low, high, step(vec3(0.04045), c));
}

vec3 linearToSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  vec3 low = c * 12.92;
  vec3 high = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
  return mix(low, high, step(vec3(0.0031308), c));
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 applyAdjustments(vec3 lin) {
  // 2. Exposure
  lin *= pow(2.0, u_exposure);

  // 3. White balance (temperature & tint in linear RGB)
  float t = u_temperature / 100.0;
  float ti = u_tint / 100.0;
  lin.r *= (1.0 + t * 0.18 + ti * 0.06);
  lin.g *= (1.0 - ti * 0.10);
  lin.b *= (1.0 - t * 0.18 + ti * 0.06);

  // 4. Tone: shadows/highlights + contrast + brightness
  float luma = dot(lin, vec3(0.2126, 0.7152, 0.0722));
  float shadowMask = 1.0 - smoothstep(0.0, 0.45, luma);
  float highMask = smoothstep(0.45, 1.0, luma);
  lin += lin * (u_shadows / 100.0) * shadowMask * 0.65;
  lin += lin * (u_highlights / 100.0) * highMask * 0.45;

  // Contrast around 0.18 mid-grey
  float cFactor = 1.0 + (u_contrast / 100.0) * 0.85;
  lin = max(vec3(0.0), (lin - 0.18) * cFactor + 0.18);
  lin += (u_brightness / 100.0) * 0.18;

  // 5. Saturation (luma-preserving)
  float l2 = dot(lin, vec3(0.2126, 0.7152, 0.0722));
  float sat = 1.0 + (u_saturation / 100.0);
  lin = mix(vec3(l2), lin, max(0.0, sat));

  return clamp(lin, 0.0, 1.5);
}

void main() {
  vec2 texel = 1.0 / max(u_resolution, vec2(1.0));
  vec4 src = texture(u_tex, v_uv);
  vec3 base = src.rgb;

  // Optional subtle blur / sharpen
  if (u_blur > 0.05) {
    float r = u_blur * 0.75;
    vec3 acc = base * 0.25;
    acc += texture(u_tex, v_uv + vec2(r, 0.0) * texel).rgb * 0.1875;
    acc += texture(u_tex, v_uv - vec2(r, 0.0) * texel).rgb * 0.1875;
    acc += texture(u_tex, v_uv + vec2(0.0, r) * texel).rgb * 0.1875;
    acc += texture(u_tex, v_uv - vec2(0.0, r) * texel).rgb * 0.1875;
    base = acc;
  } else if (u_sharpen > 0.5) {
    vec3 n = texture(u_tex, v_uv + vec2(0.0, -1.0) * texel).rgb;
    vec3 s = texture(u_tex, v_uv + vec2(0.0, 1.0) * texel).rgb;
    vec3 e = texture(u_tex, v_uv + vec2(1.0, 0.0) * texel).rgb;
    vec3 w = texture(u_tex, v_uv + vec2(-1.0, 0.0) * texel).rgb;
    vec3 lap = base * 4.0 - (n + s + e + w);
    base = clamp(base + lap * (u_sharpen / 100.0) * 0.45, 0.0, 1.0);
  }

  vec3 linBase = srgbToLinear(base);
  vec3 adjusted = applyAdjustments(linBase);

  // Filter branch (in linear light, blended by u_filterIntensity)
  vec3 graded = u_filterMatrix * adjusted;
  vec3 srgbForLut = linearToSrgb(graded);
  vec3 curved = vec3(
    texture(u_lut, vec2(srgbForLut.r, 0.5)).r,
    texture(u_lut, vec2(srgbForLut.g, 0.5)).g,
    texture(u_lut, vec2(srgbForLut.b, 0.5)).b
  );
  vec3 gradedLin = srgbToLinear(curved);

  // Split tone
  if (u_splitAmount > 0.001) {
    float lum = dot(gradedLin, vec3(0.2126, 0.7152, 0.0722));
    float bal = smoothstep(0.0, 1.0, clamp(lum + (u_splitBalance - 0.5), 0.0, 1.0));
    vec3 tone = mix(u_splitShadow, u_splitHighlight, bal);
    gradedLin = mix(gradedLin, gradedLin * (0.5 + tone), u_splitAmount);
  }

  // Fade (lift black point)
  if (u_fade > 0.001) {
    gradedLin = mix(gradedLin, vec3(0.18), u_fade * 0.45);
  }

  // Optional bloom
  if (u_bloomAmount > 0.001) {
    float l = dot(gradedLin, vec3(0.2126, 0.7152, 0.0722));
    float b = max(0.0, l - u_bloomThreshold);
    gradedLin += vec3(b) * u_bloomAmount * 0.5;
  }

  vec3 linOut = mix(adjusted, gradedLin, u_filterIntensity);

  // Center-pop (Flash)
  vec2 centered = v_uv - 0.5;
  float dist = length(centered * vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0));
  if (u_centerPop > 0.001) {
    float pop = 1.0 + u_centerPop * (1.0 - smoothstep(0.0, 0.75, dist));
    linOut *= pop;
  }

  // 7. Vignette
  if (u_vignette > 0.01) {
    float v = smoothstep(0.35, 0.95, dist);
    linOut *= (1.0 - v * (u_vignette / 100.0) * 0.65);
  }

  // Film grain (resolution-normalized)
  if (u_grain > 0.01) {
    float scale = max(1.0, min(u_resolution.x, u_resolution.y) / 540.0);
    vec2 grainCoord = floor(gl_FragCoord.xy / scale);
    float n = hash12(grainCoord) - 0.5;
    float l = dot(linOut, vec3(0.2126, 0.7152, 0.0722));
    float weight = 1.0 - abs(l - 0.35);
    linOut += n * (u_grain / 100.0) * 0.14 * max(0.2, weight);
  }

  // 8. Encode sRGB + blue-noise-like dither
  vec3 srgb = linearToSrgb(linOut);
  float dither = (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
  outColor = vec4(clamp(srgb + dither, 0.0, 1.0), src.a);
}
`;
