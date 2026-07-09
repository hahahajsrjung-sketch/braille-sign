/**
 * geometry.js — 점자 셀 배치 → 3D 메시(삼각형 목록) 생성 + 바이너리 STL 직렬화
 * 단위: mm. 좌표계: 판 중심이 (0,0), 판 윗면이 z = thickness.
 */
(function (global, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else global.BrailleGeometry = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 한국 점자 규격 기본값 (시각장애인 편의시설 안내표지 기준)
  const DEFAULT_SPEC = {
    dotBaseDiameter: 1.5,  // 점 밑면 지름 (1.5~1.6mm)
    dotHeight: 0.7,        // 점 높이 (0.6~0.9mm)
    dotPitch: 2.5,         // 같은 칸 안 점 중심 간격
    cellPitch: 6.0,        // 칸(셀) 간격 (첫 점 기준)
    linePitch: 10.0,       // 줄 간격
    dotShape: 'dome',      // 'dome'(돔형) | 'cone'(원뿔대)
    domeSegments: 24,      // 돔 원주 분할
    domeRings: 8,          // 돔 높이 분할
  };

  // 셀 내부 점 위치 (점 번호 1~6 → [colOffset, rowOffset])
  // 1 4        col: 0, dotPitch
  // 2 5        row: 0, -dotPitch, -2*dotPitch
  // 3 6
  const DOT_POS = {
    1: [0, 0], 2: [0, 1], 3: [0, 2],
    4: [1, 0], 5: [1, 1], 6: [1, 2],
  };

  /**
   * 점자 줄들을 판 위에 배치해 각 점의 (x, y) 중심 좌표 계산.
   * @param lines convert() 결과의 lines (셀 배열의 배열)
   * @returns {{ dots: Array<[x,y]>, blockW, blockH, cellCount }}
   */
  function layoutDots(lines, spec) {
    const s = { ...DEFAULT_SPEC, ...spec };
    const dots = [];
    const cellW = s.dotPitch;                 // 셀 내 점 열 간격
    const cellH = s.dotPitch * 2;             // 셀 내 점 행 범위
    const maxCells = Math.max(...lines.map(l => l.length), 0);
    const blockW = maxCells > 0 ? (maxCells - 1) * s.cellPitch + cellW + s.dotBaseDiameter : 0;
    const blockH = lines.length > 0 ? (lines.length - 1) * s.linePitch + cellH + s.dotBaseDiameter : 0;

    const offY = s.offsetY || 0; // 블록 전체 수직 오프셋 (묵자+점자 복합 레이아웃용)
    lines.forEach((cells, li) => {
      const lineCells = cells.length;
      const lineW = lineCells > 0 ? (lineCells - 1) * s.cellPitch + cellW + s.dotBaseDiameter : 0;
      // 각 줄을 블록 안에서 가운데 정렬
      const x0 = -lineW / 2 + s.dotBaseDiameter / 2;
      const y0 = blockH / 2 - s.dotBaseDiameter / 2 - li * s.linePitch + offY;
      cells.forEach((cell, ci) => {
        for (const n of cell.dots) {
          const [col, row] = DOT_POS[n];
          dots.push([x0 + ci * s.cellPitch + col * s.dotPitch, y0 - row * s.dotPitch]);
        }
      });
    });

    return { dots, blockW, blockH, maxCells };
  }

  // ---------- 메시 생성 ----------
  // 삼각형: [x1,y1,z1, x2,y2,z2, x3,y3,z3] — 바깥쪽에서 볼 때 반시계(CCW)

  function boxTriangles(w, h, t, cornerRadius, cornerSegs) {
    // 모서리 라운드 옵션이 있으면 다각형 압출로 처리
    const pts = [];
    const r = Math.max(0, Math.min(cornerRadius || 0, w / 2 - 0.01, h / 2 - 0.01));
    if (r > 0) {
      const segs = cornerSegs || 8;
      const corners = [
        [w / 2 - r, h / 2 - r, 0],           // 우상 (각도 시작 0)
        [-w / 2 + r, h / 2 - r, Math.PI / 2],
        [-w / 2 + r, -h / 2 + r, Math.PI],
        [w / 2 - r, -h / 2 + r, Math.PI * 1.5],
      ];
      for (const [cx, cy, a0] of corners) {
        for (let i = 0; i <= segs; i++) {
          const a = a0 + (Math.PI / 2) * (i / segs);
          pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
        }
      }
    } else {
      pts.push([w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2], [w / 2, -h / 2]);
    }
    return extrudePolygon(pts, 0, t);
  }

  /** 볼록 다각형(반시계)을 z0→z1로 압출 */
  function extrudePolygon(pts, z0, z1) {
    const tris = [];
    const n = pts.length;
    // 윗면(팬 삼각분할, CCW 그대로) / 밑면(뒤집기)
    for (let i = 1; i < n - 1; i++) {
      tris.push([pts[0][0], pts[0][1], z1, pts[i][0], pts[i][1], z1, pts[i + 1][0], pts[i + 1][1], z1]);
      tris.push([pts[0][0], pts[0][1], z0, pts[i + 1][0], pts[i + 1][1], z0, pts[i][0], pts[i][1], z0]);
    }
    // 옆면
    for (let i = 0; i < n; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % n];
      tris.push([ax, ay, z0, bx, by, z0, bx, by, z1]);
      tris.push([ax, ay, z0, bx, by, z1, ax, ay, z1]);
    }
    return tris;
  }

  /** 원형 링 옆면(원기둥 벽) z0→z1, 반지름 r */
  function tubeTriangles(cx, cy, r, z0, z1, segs) {
    const tris = [];
    for (let j = 0; j < segs; j++) {
      const t0 = (j / segs) * Math.PI * 2, t1 = ((j + 1) / segs) * Math.PI * 2;
      const a0 = [cx + r * Math.cos(t0), cy + r * Math.sin(t0)];
      const a1 = [cx + r * Math.cos(t1), cy + r * Math.sin(t1)];
      tris.push([a0[0], a0[1], z0, a1[0], a1[1], z0, a1[0], a1[1], z1]);
      tris.push([a0[0], a0[1], z0, a1[0], a1[1], z1, a0[0], a0[1], z1]);
    }
    return tris;
  }

  /** 원판 뚜껑 (z, 반지름 r). facingUp=false면 아래를 향함 */
  function diskTriangles(cx, cy, r, z, segs, facingUp) {
    const tris = [];
    for (let j = 0; j < segs; j++) {
      const t0 = (j / segs) * Math.PI * 2, t1 = ((j + 1) / segs) * Math.PI * 2;
      const a0 = [cx + r * Math.cos(t0), cy + r * Math.sin(t0)];
      const a1 = [cx + r * Math.cos(t1), cy + r * Math.sin(t1)];
      if (facingUp) tris.push([cx, cy, z, a0[0], a0[1], z, a1[0], a1[1], z]);
      else tris.push([cx, cy, z, a1[0], a1[1], z, a0[0], a0[1], z]);
    }
    return tris;
  }

  /**
   * 돔형 점 (닫힌 솔리드): 판 윗면(zTop)에서 시작하는 구면캡(밑면 반지름 r, 높이 h)
   * + 판 속으로 sink만큼 내려가는 원기둥 + 바닥 뚜껑. 슬라이서에서 판과 자연 합집합.
   */
  function domeTriangles(cx, cy, zTop, r, h, segs, rings, sink) {
    const zBase = zTop - (sink || 0);
    const tris = [];
    if (sink > 0) {
      tris.push(...tubeTriangles(cx, cy, r, zBase, zTop, segs));
    }
    tris.push(...diskTriangles(cx, cy, r, zBase, segs, false)); // 바닥 뚜껑(아래 방향)
    const R = (r * r + h * h) / (2 * h); // 구 반지름
    const zc = zTop + h - R;             // 구 중심 z
    const phi0 = Math.asin((zTop - zc) / R);
    const rows = [];
    for (let i = 0; i <= rings; i++) {
      const phi = phi0 + (Math.PI / 2 - phi0) * (i / rings);
      rows.push({ rad: R * Math.cos(phi), z: zc + R * Math.sin(phi) });
    }
    // 첫 링 반지름을 정확히 r로 고정 (부동소수 오차로 벽과 어긋나지 않게)
    rows[0].rad = r; rows[0].z = zTop;
    for (let i = 0; i < rings; i++) {
      const a = rows[i], b = rows[i + 1];
      for (let j = 0; j < segs; j++) {
        const t0 = (j / segs) * Math.PI * 2, t1 = ((j + 1) / segs) * Math.PI * 2;
        const p00 = [cx + a.rad * Math.cos(t0), cy + a.rad * Math.sin(t0), a.z];
        const p01 = [cx + a.rad * Math.cos(t1), cy + a.rad * Math.sin(t1), a.z];
        const p10 = [cx + b.rad * Math.cos(t0), cy + b.rad * Math.sin(t0), b.z];
        const p11 = [cx + b.rad * Math.cos(t1), cy + b.rad * Math.sin(t1), b.z];
        if (b.rad > 1e-6) {
          tris.push([...p00, ...p01, ...p11]);
          tris.push([...p00, ...p11, ...p10]);
        } else {
          tris.push([...p00, ...p01, ...p10]); // 꼭짓점 붕괴(마지막 링)
        }
      }
    }
    return tris;
  }

  /** 원뿔대형 점 (닫힌 솔리드): 밑면 r, 윗면 r*topRatio, 높이 h. 판 속으로 sink만큼 파묻힘 */
  function coneTriangles(cx, cy, zPlateTop, r, h, segs, topRatio, sink) {
    const tris = [];
    const rt = r * (topRatio == null ? 0.5 : topRatio);
    const zBase = zPlateTop - (sink || 0);
    const zTop = zPlateTop + h;
    if (sink > 0) tris.push(...tubeTriangles(cx, cy, r, zBase, zPlateTop, segs));
    tris.push(...diskTriangles(cx, cy, r, zBase, segs, false)); // 바닥 뚜껑
    for (let j = 0; j < segs; j++) {
      const t0 = (j / segs) * Math.PI * 2, t1 = ((j + 1) / segs) * Math.PI * 2;
      const b0 = [cx + r * Math.cos(t0), cy + r * Math.sin(t0), zPlateTop];
      const b1 = [cx + r * Math.cos(t1), cy + r * Math.sin(t1), zPlateTop];
      const u0 = [cx + rt * Math.cos(t0), cy + rt * Math.sin(t0), zTop];
      const u1 = [cx + rt * Math.cos(t1), cy + rt * Math.sin(t1), zTop];
      tris.push([...b0, ...b1, ...u1]);
      tris.push([...b0, ...u1, ...u0]);
    }
    tris.push(...diskTriangles(cx, cy, rt, zTop, segs, true)); // 윗면 뚜껑
    return tris;
  }

  /**
   * 전체 모델 생성.
   * @param lines Braille.convert().lines
   * @param plate {width, height, thickness, cornerRadius}
   * @param spec  점자 규격 (DEFAULT_SPEC 오버라이드, offsetY로 점자 블록 수직 이동)
   * @param extras 추가 솔리드 삼각형 배열들 (양각 텍스트 등, 이미 배치된 좌표)
   * @returns {{ triangles: number[][], layout, fits: boolean, margins: {x, y} }}
   */
  function buildModel(lines, plate, spec, extras) {
    const s = { ...DEFAULT_SPEC, ...spec };
    const layout = layoutDots(lines, s);
    const tris = boxTriangles(plate.width, plate.height, plate.thickness, plate.cornerRadius, 8);
    const sink = Math.min(0.4, plate.thickness / 2); // 점을 판 속에 살짝 파묻어 슬라이서 합집합 유도
    for (const [x, y] of layout.dots) {
      if (s.dotShape === 'cone') {
        tris.push(...coneTriangles(x, y, plate.thickness, s.dotBaseDiameter / 2, s.dotHeight, s.domeSegments, 0.5, sink));
      } else {
        tris.push(...domeTriangles(x, y, plate.thickness, s.dotBaseDiameter / 2, s.dotHeight, s.domeSegments, s.domeRings, sink));
      }
    }
    if (extras) for (const solid of extras) tris.push(...solid);
    const offY = (spec && spec.offsetY) || 0;
    const marginX = (plate.width - layout.blockW) / 2;
    const marginTop = plate.height / 2 - (layout.blockH / 2 + offY);
    const marginBottom = plate.height / 2 - (layout.blockH / 2 - offY);
    return {
      triangles: tris,
      layout,
      fits: marginX >= 0 && marginTop >= 0 && marginBottom >= 0,
      margins: { x: marginX, y: Math.min(marginTop, marginBottom) },
    };
  }

  /** 문구에 딱 맞는 판 크기 추천 (여백 margin mm) */
  function suggestPlateSize(lines, spec, margin) {
    const s = { ...DEFAULT_SPEC, ...spec };
    const m = margin == null ? 6 : margin;
    const { blockW, blockH } = layoutDots(lines, s);
    return {
      width: Math.ceil(blockW + m * 2),
      height: Math.ceil(blockH + m * 2),
    };
  }

  // ---------- STL ----------
  function toBinarySTL(triangles, headerText) {
    const buf = new ArrayBuffer(84 + triangles.length * 50);
    const view = new DataView(buf);
    const header = (headerText || 'braille-sign').slice(0, 80);
    for (let i = 0; i < header.length; i++) view.setUint8(i, header.charCodeAt(i) & 0x7f);
    view.setUint32(80, triangles.length, true);
    let off = 84;
    for (const t of triangles) {
      const ux = t[3] - t[0], uy = t[4] - t[1], uz = t[5] - t[2];
      const vx = t[6] - t[0], vy = t[7] - t[1], vz = t[8] - t[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      view.setFloat32(off, nx, true); view.setFloat32(off + 4, ny, true); view.setFloat32(off + 8, nz, true);
      for (let k = 0; k < 9; k++) view.setFloat32(off + 12 + k * 4, t[k], true);
      view.setUint16(off + 48, 0, true);
      off += 50;
    }
    return buf;
  }

  return { DEFAULT_SPEC, layoutDots, buildModel, suggestPlateSize, toBinarySTL };
});
