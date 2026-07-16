/* app.js — UI 연결: 입력 → 점자 변환 → 묵자+점자 레이아웃 → 미리보기(2D/3D) → STL 다운로드 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const els = {
    text: $('text'), autoSize: $('autoSize'),
    plateW: $('plateW'), plateH: $('plateH'), plateT: $('plateT'),
    dotDia: $('dotDia'), dotH: $('dotH'), dotPitch: $('dotPitch'),
    cellPitch: $('cellPitch'), linePitch: $('linePitch'),
    dotShape: $('dotShape'), cornerR: $('cornerR'), useAbbr: $('useAbbr'),
    signMode: $('signMode'), textSize: $('textSize'), textRelief: $('textRelief'),
    brandMark: $('brandMark'), textOpts: $('textOpts'),
    brailleText: $('brailleText'), breakdown: $('breakdown'), warnings: $('warnings'),
    sizeInfo: $('sizeInfo'), downloadBtn: $('downloadBtn'),
    viewer3d: $('viewer3d'), topview: $('topview'),
  };

  const BRAND_TEXT = 'SightSpace';
  const BRAND_EM = 5;        // 브랜드 각인 글자 크기 (mm) — 5mm에서 획 굵기 ≈0.45mm로 FDM 0.4mm 노즐에서도 출력됨
  const BRAND_RELIEF = 0.6;  // 브랜드 각인 돌출 (mm)
  const BRAND_MARGIN = 2.5;  // 판 모서리로부터 여백 (mm)

  let currentModel = null;
  const fontState = { font: null, failed: false };

  function readSpec() {
    return {
      dotBaseDiameter: +els.dotDia.value || 1.5,
      dotHeight: +els.dotH.value || 0.7,
      dotPitch: +els.dotPitch.value || 2.5,
      cellPitch: +els.cellPitch.value || 6.0,
      linePitch: +els.linePitch.value || 10.0,
      dotShape: els.dotShape.value,
    };
  }

  function update() {
    const text = els.text.value;
    const spec = readSpec();
    const result = Braille.convert(text, { useAbbreviations: els.useAbbr.checked });

    // 점역 엔진 선택: braillify(2024 개정 규정, wasm)가 로드되면 우선 사용, 아니면 내장 엔진
    let engineName = '내장 엔진';
    let geoLines = result.lines;
    let unicodeOut = result.unicode;
    let engineMismatch = false;
    if (window.braillify && els.useAbbr.checked) {
      try {
        const bLines = text.replace(/\r/g, '').split('\n')
          .map(l => window.braillify.translateToUnicode(l));
        unicodeOut = bLines.join('\n');
        geoLines = bLines.map(u => Braille.unicodeToCells(u));
        engineName = 'braillify 2.0 (2024 개정 규정)';
        engineMismatch = unicodeOut !== result.unicode;
      } catch (e) {
        console.warn('braillify 변환 실패 — 내장 엔진 사용:', e);
      }
    }

    // ---------- 레이아웃 계산 ----------
    const mode = els.signMode.value; // 'both' | 'braille'
    const wantText = mode === 'both';
    const showText = wantText && !!fontState.font;
    els.textOpts.style.display = wantText ? '' : 'none';

    const bl = BrailleGeometry.layoutDots(geoLines, spec); // 점자 블록 치수

    let comp = null; // 묵자+점자 복합 레이아웃
    if (showText) {
      const f = fontState.font;
      const em = +els.textSize.value || 10;
      const relief = +els.textRelief.value || 0.8;
      const asc = (f.ascender / f.unitsPerEm) * em;
      const desc = (-f.descender / f.unitsPerEm) * em;
      const lineH = em * 1.25;
      const rawLines = text.replace(/\r/g, '').split('\n');
      const linePolys = rawLines.map(l => l.trim() ? TextGeometry.textPolygons(f, l, em, 8) : null);
      const textH = (rawLines.length - 1) * lineH + asc + desc;
      const gap = 5; // 묵자-점자 간격
      const textWmax = Math.max(0, ...linePolys.map(p => p ? p.bbox.width : 0));
      comp = {
        em, relief, asc, lineH, rawLines, linePolys, textH, gap, textWmax,
        totalH: textH + gap + bl.blockH,
        reqW: Math.max(textWmax, bl.blockW),
      };
    }

    // 자동 크기 (브랜드 각인 켜져 있으면 하단에 전용 영역 확보)
    const brandOn = els.brandMark.checked && !!fontState.font;
    const brandW = BRAND_EM * 5.0;  // "SightSpace" 폭 근사 (em × 글자수 비례)
    const brandH = BRAND_EM * 0.78; // 캡높이 근사
    const brandZone = brandOn ? brandH + 3 : 0; // 브랜드 띠 + 점자와의 간격 3mm
    if (els.autoSize.checked) {
      const m = 6, mV = 4.5; // 좌우 6mm, 상하 4.5mm (상단 여백은 타이트하게)
      const reqW = Math.max(comp ? comp.reqW : bl.blockW, brandOn ? brandW + BRAND_MARGIN * 2 - m * 2 : 0);
      const reqH = comp ? comp.totalH : bl.blockH;
      els.plateW.value = Math.max(Math.ceil(reqW + m * 2), 20);
      els.plateH.value = Math.max(Math.ceil(reqH + mV * 2 + brandZone), 20);
    }
    els.plateW.disabled = els.plateH.disabled = els.autoSize.checked;

    const plate = {
      width: +els.plateW.value || 70,
      height: +els.plateH.value || 30,
      thickness: +els.plateT.value || 3,
      cornerRadius: +els.cornerR.value || 0,
    };
    const sink = Math.min(0.4, plate.thickness / 2);

    // 양각 텍스트 솔리드 생성
    // 브랜드 각인이 있으면 콘텐츠를 그만큼 위로 밀어 점자-브랜드 간격 확보
    const shiftY = brandZone / 2;
    let specGeo = shiftY ? { ...spec, offsetY: shiftY } : spec;
    const extras = [];
    if (comp) {
      specGeo = { ...spec, offsetY: shiftY - comp.totalH / 2 + bl.blockH / 2 }; // 점자를 아래쪽으로
      const topY = shiftY + comp.totalH / 2;
      comp.baselines = [];
      comp.rawLines.forEach((l, i) => {
        const baselineY = topY - comp.asc - i * comp.lineH;
        comp.baselines.push(baselineY);
        const tp = comp.linePolys[i];
        if (!tp || !tp.groups.length) return;
        const dx = -tp.bbox.width / 2 - tp.bbox.minX; // 가운데 정렬
        extras.push(TextGeometry.extrude(
          TextGeometry.translate(tp.groups, dx, baselineY),
          plate.thickness - sink, plate.thickness + comp.relief, window.earcut));
      });
    }

    // SightSpace 브랜드 각인 (우측 아래)
    let brand = null;
    if (els.brandMark.checked && fontState.font) {
      const bp = TextGeometry.textPolygons(fontState.font, BRAND_TEXT, BRAND_EM, 6);
      const dx = plate.width / 2 - BRAND_MARGIN - bp.bbox.maxX;
      const dy = -plate.height / 2 + BRAND_MARGIN - bp.bbox.minY;
      extras.push(TextGeometry.extrude(
        TextGeometry.translate(bp.groups, dx, dy),
        plate.thickness - sink, plate.thickness + BRAND_RELIEF, window.earcut));
      brand = { baselineY: dy, rightX: plate.width / 2 - BRAND_MARGIN };
    }

    const model = BrailleGeometry.buildModel(geoLines, plate, specGeo, extras);
    currentModel = { model, plate, text };

    // 점자 유니코드 표시
    els.brailleText.textContent = unicodeOut || '⠀';

    // 셀 해설
    els.breakdown.innerHTML = '';
    for (const cell of result.lines.flat()) {
      if (!cell.dots.length && cell.src === ' ') continue;
      const span = document.createElement('span');
      const uni = Braille.dotsToUnicode(cell.dots);
      span.textContent = `${uni} ${cell.src}${cell.note ? ' · ' + cell.note : ''} (${cell.dots.join(',') || '-'})`;
      els.breakdown.appendChild(span);
    }

    // 경고
    const warns = [...result.warnings];
    if (engineMismatch) {
      warns.push('ℹ 내장 엔진 해설과 점역 결과가 일부 다릅니다 — 모델은 braillify 결과를 따릅니다 (아래 해설은 참고용).');
    }
    if (wantText && !fontState.font) {
      warns.push(fontState.failed
        ? '⚠ 폰트 로드에 실패해 글자 없이 점자만 표시합니다.'
        : '폰트 로딩 중… 잠시 후 글자가 나타납니다.');
    }
    if (!model.fits) {
      warns.push(`⚠ 점자가 판을 벗어납니다. 필요 크기: 가로 ${Math.ceil((comp ? comp.reqW : bl.blockW) + 4)}mm × 세로 ${Math.ceil((comp ? comp.totalH : bl.blockH) + 4)}mm 이상 (점자 규격은 축소할 수 없습니다).`);
    }
    if (comp && comp.textWmax > plate.width - 4) {
      warns.push(`⚠ 글자가 판보다 넓습니다 (${comp.textWmax.toFixed(0)}mm). 글자 크기를 줄이거나 판을 키우세요.`);
    }
    els.warnings.textContent = warns.join('\n');

    els.sizeInfo.innerHTML =
      `점자 영역: <b>${model.layout.blockW.toFixed(1)} × ${model.layout.blockH.toFixed(1)}mm</b>` +
      (comp ? ` · 글자+점자 높이: ${comp.totalH.toFixed(1)}mm` : '') +
      ` · 점역: ${engineName}`;

    drawTopView(model, plate, spec, comp, brand);
    update3D(model, plate);
  }

  // ---------- 2D 윗면 미리보기 ----------
  function drawTopView(model, plate, spec, comp, brand) {
    const cv = els.topview;
    const cssW = cv.clientWidth || cv.parentElement.clientWidth || 600;
    const pad = 36; // 아래 치수 텍스트 공간 포함
    const scale = Math.min((cssW - 20) / plate.width, 180 / plate.height);
    const cssH = plate.height * scale + pad;
    cv.width = cssW * devicePixelRatio;
    cv.height = cssH * devicePixelRatio;
    cv.style.height = cssH + 'px';
    const ctx = cv.getContext('2d');
    ctx.scale(devicePixelRatio, devicePixelRatio);
    ctx.clearRect(0, 0, cssW, cssH);

    const ox = cssW / 2, oy = (plate.height * scale + 12) / 2;
    // 판
    ctx.fillStyle = '#eef1f5';
    ctx.strokeStyle = '#c4ccd6';
    roundRect(ctx, ox - plate.width * scale / 2, oy - plate.height * scale / 2,
      plate.width * scale, plate.height * scale, (plate.cornerRadius || 0) * scale);
    ctx.fill(); ctx.stroke();
    // 묵자(글자)
    if (comp) {
      ctx.fillStyle = '#1a1d21';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = `700 ${comp.em * scale}px NanumGothicLocal, sans-serif`;
      comp.rawLines.forEach((l, i) => {
        if (l.trim()) ctx.fillText(l, ox, oy - comp.baselines[i] * scale);
      });
    }
    // 브랜드 각인
    if (brand) {
      ctx.fillStyle = 'rgba(26,29,33,0.55)';
      ctx.textAlign = 'right';
      ctx.font = `700 ${BRAND_EM * scale}px NanumGothicLocal, sans-serif`;
      ctx.fillText(BRAND_TEXT, ox + brand.rightX * scale, oy - brand.baselineY * scale);
    }
    // 점
    ctx.fillStyle = '#2563eb';
    for (const [x, y] of model.layout.dots) {
      ctx.beginPath();
      ctx.arc(ox + x * scale, oy - y * scale, (spec.dotBaseDiameter / 2) * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    // 치수 텍스트
    ctx.fillStyle = '#5b6470';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${plate.width} × ${plate.height} × ${plate.thickness}mm`, ox, oy + plate.height * scale / 2 + 14);
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---------- 3D 미리보기 (Three.js, WebGL 미지원 시 생략) ----------
  let three = null;
  function init3D() {
    try {
      init3DInner();
    } catch (e) {
      els.viewer3d.style.display = 'none';
      console.warn('3D 미리보기를 사용할 수 없습니다:', e.message);
    }
  }
  function init3DInner() {
    if (typeof THREE === 'undefined') {
      els.viewer3d.style.display = 'none';
      return;
    }
    const canvas = els.viewer3d;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdfe3e9);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 2000);
    camera.position.set(0, -90, 80);
    camera.up.set(0, 0, 1);
    const controls = new THREE.OrbitControls(camera, canvas);
    controls.enableDamping = true;

    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const key = new THREE.DirectionalLight(0xffffff, 0.8);
    key.position.set(40, -60, 100);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.3);
    fill.position.set(-60, 40, 30);
    scene.add(fill);

    const material = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.55, metalness: 0.05 });
    let mesh = null;

    function setTriangles(triangles) {
      if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
      const pos = new Float32Array(triangles.length * 9);
      triangles.forEach((t, i) => pos.set(t, i * 9));
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.computeVertexNormals();
      mesh = new THREE.Mesh(geo, material);
      scene.add(mesh);
    }

    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== w * devicePixelRatio) {
        renderer.setSize(w, h, false);
        renderer.setPixelRatio(devicePixelRatio);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
    }

    (function loop() {
      resize();
      controls.update();
      renderer.render(scene, camera);
      requestAnimationFrame(loop);
    })();

    three = { setTriangles, camera, controls };
  }

  function update3D(model, plate) {
    if (!three) return;
    three.setTriangles(model.triangles);
    const dist = Math.max(plate.width, plate.height) * 1.6 + 30;
    if (!update3D.done) {
      three.camera.position.set(0, -dist * 0.8, dist * 0.7);
      three.controls.target.set(0, 0, plate.thickness);
      update3D.done = true;
    }
  }

  // ---------- STL 다운로드 ----------
  function downloadSTL() {
    if (!currentModel) return;
    const { model, text } = currentModel;
    const buf = BrailleGeometry.toBinarySTL(model.triangles, 'braille sign: ' + text.slice(0, 60));
    const blob = new Blob([buf], { type: 'model/stl' });
    const a = document.createElement('a');
    const safe = text.trim().split('\n')[0].replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 30) || 'braille';
    a.href = URL.createObjectURL(blob);
    a.download = `점자판_${safe}.stl`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ---------- 폰트 로드 (나눔고딕 볼드, OFL) ----------
  fetch('vendor/fonts/NanumGothic-Bold.ttf')
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
    .then(buf => { fontState.font = opentype.parse(buf); update(); })
    .catch(e => { fontState.failed = true; console.warn('폰트 로드 실패:', e); update(); });

  // ---------- 이벤트 ----------
  ['input', 'change'].forEach(ev => {
    document.querySelectorAll('input, textarea, select').forEach(el => el.addEventListener(ev, update));
  });
  els.downloadBtn.addEventListener('click', downloadSTL);
  window.addEventListener('resize', update);
  window.addEventListener('braillify-ready', update);

  init3D();
  update();
})();
