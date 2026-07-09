/**
 * braillify wasm 브라우저 로더 (wasm-bindgen bundler 타깃을 번들러 없이 로드)
 * 성공 시 window.braillify = { translateToUnicode } 설정 후 'braillify-ready' 이벤트 발생.
 * 실패해도 앱은 내장 엔진으로 동작한다.
 */
import * as bg from './index_bg.js';

async function load() {
  const url = new URL('./index_bg.wasm', import.meta.url);
  const imports = { './index_bg.js': bg };
  let result;
  try {
    result = await WebAssembly.instantiateStreaming(fetch(url), imports);
  } catch (e) {
    // 서버가 wasm MIME 타입을 안 주는 경우 폴백
    const buf = await (await fetch(url)).arrayBuffer();
    result = await WebAssembly.instantiate(buf, imports);
  }
  bg.__wbg_set_wasm(result.instance.exports);
  window.braillify = { translateToUnicode: bg.translateToUnicode };
  window.dispatchEvent(new Event('braillify-ready'));
}

load().catch((e) => console.warn('braillify 로드 실패 — 내장 점역 엔진으로 동작합니다:', e));
