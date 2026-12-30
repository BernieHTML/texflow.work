// Phones, tablets and modest computers get lighter shadows and small rocks.
// Anything stronger is drawn exactly as designed.
export const light = matchMedia('(pointer: coarse)').matches
  || (navigator.hardwareConcurrency || 8) <= 4
  || (navigator.deviceMemory || 8) <= 4;

// Lets the browser handle scrolling and taps between slow set-up steps.
export const pause = () => new Promise((resolve) => { setTimeout(resolve); });

// Without a real graphics chip 3D runs at a frame or two a second, so stop here
// and let the page show its still pictures instead.
export const graphics = { antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true };
export function requireGraphicsChip(renderer) {
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  if (/swiftshader|llvmpipe|basic render/i.test(name)) throw new Error('no graphics chip');
}
