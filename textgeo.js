/**
 * textgeo.js — 폰트 글리프(opentype.js Path) → 3D 양각 텍스트 솔리드
 * 곡선 평탄화 → 윤곽 분류(외곽/구멍) → earcut 삼각분할 → 벽+뚜껑 압출.
 * 좌표: mm, y-위쪽(+). 폰트 좌표(y-아래)는 입력 시 뒤집는다.
 */
(function (global, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else global.TextGeometry = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- 윤곽 추출 ----------
  function flattenCommands(commands, curveSegs) {
    const segs = curveSegs || 8;
    const contours = [];
    let cur = null;
    let raw = null; // 폰트 좌표(y-아래) 현재 위치
    const push = (x, y) => { raw = [x, y]; cur.push([x, -y]); };

    for (const c of commands) {
      if (c.type === 'M') {
        cur = []; contours.push(cur); push(c.x, c.y);
      } else if (c.type === 'L') {
        push(c.x, c.y);
      } else if (c.type === 'Q') {
        const [x0, y0] = raw;
        for (let i = 1; i <= segs; i++) {
          const t = i / segs, m = 1 - t;
          push(m * m * x0 + 2 * m * t * c.x1 + t * t * c.x,
               m * m * y0 + 2 * m * t * c.y1 + t * t * c.y);
        }
      } else if (c.type === 'C') {
        const [x0, y0] = raw;
        for (let i = 1; i <= segs; i++) {
          const t = i / segs, m = 1 - t;
          push(m*m*m*x0 + 3*m*m*t*c.x1 + 3*m*t*t*c.x2 + t*t*t*c.x,
               m*m*m*y0 + 3*m*m*t*c.y1 + 3*m*t*t*c.y2 + t*t*t*c.y);
        }
      }
      // 'Z'는 아래에서 시작점 중복 제거로 처리
    }

    // 정리: 연속 중복점·닫힘 중복점 제거, 퇴화 윤곽 버림
    const eps = 1e-7;
    return contours
      .map(pts => {
        const out = [];
        for (const p of pts) {
          const last = out[out.length - 1];
          if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > eps) out.push(p);
        }
        while (out.length > 1) {
          const a = out[0], b = out[out.length - 1];
          if (Math.hypot(a[0] - b[0], a[1] - b[1]) <= eps) out.pop(); else break;
        }
        return out;
      })
      .filter(pts => pts.length >= 3 && Math.abs(signedArea(pts)) > 1e-6);
  }

  function signedArea(pts) {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a / 2;
  }

  function pointInPolygon(pt, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if (((yi > pt[1]) !== (yj > pt[1])) &&
          pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  /** 윤곽들을 {outer, holes[]} 그룹으로 분류 (포함 깊이 짝수=외곽, 홀수=구멍) */
  function groupContours(contours) {
    const info = contours.map(pts => ({ pts, area: Math.abs(signedArea(pts)) }));
    info.forEach(ci => {
      ci.depth = 0;
      for (const cj of info) {
        if (cj !== ci && cj.area > ci.area && pointInPolygon(ci.pts[0], cj.pts)) ci.depth++;
      }
    });
    const groups = [];
    for (const ci of info) if (ci.depth % 2 === 0) { ci.group = { outer: ci.pts, holes: [] }; groups.push(ci.group); }
    for (const ci of info) {
      if (ci.depth % 2 === 1) {
        // 부모: 나를 포함하는 짝수 깊이 윤곽 중 가장 작은 것
        let parent = null;
        for (const cj of info) {
          if (cj.depth === ci.depth - 1 && cj.area > ci.area && pointInPolygon(ci.pts[0], cj.pts)) {
            if (!parent || cj.area < parent.area) parent = cj;
          }
        }
        if (parent) parent.group.holes.push(ci.pts);
      }
    }
    return groups;
  }

  function ensureWinding(pts, wantCCW) {
    return (signedArea(pts) > 0) === wantCCW ? pts : pts.slice().reverse();
  }

  // ---------- 압출 ----------
  /**
   * 그룹들을 zBase→zTop 닫힌 솔리드로 압출.
   * @param earcutFn earcut 함수 (browser: window.earcut / node: require('earcut'))
   * @returns 삼각형 배열 [[x1,y1,z1, x2,y2,z2, x3,y3,z3], ...]
   */
  function extrude(groups, zBase, zTop, earcutFn) {
    const tris = [];
    for (const g of groups) {
      const rings = [ensureWinding(g.outer, true), ...g.holes.map(h => ensureWinding(h, false))];
      // earcut 입력 평탄화
      const verts = []; const holeIdx = [];
      rings.forEach((r, ri) => {
        if (ri > 0) holeIdx.push(verts.length / 2);
        for (const p of r) verts.push(p[0], p[1]);
      });
      const idx = earcutFn(verts, holeIdx.length ? holeIdx : null);
      // 뚜껑 (위 CCW / 아래 뒤집기)
      for (let k = 0; k < idx.length; k += 3) {
        const p = [idx[k], idx[k + 1], idx[k + 2]].map(n => [verts[n * 2], verts[n * 2 + 1]]);
        const ccw = signedArea(p) > 0;
        const [a, b, c] = ccw ? p : [p[0], p[2], p[1]];
        tris.push([a[0], a[1], zTop, b[0], b[1], zTop, c[0], c[1], zTop]);
        tris.push([a[0], a[1], zBase, c[0], c[1], zBase, b[0], b[1], zBase]);
      }
      // 벽 (외곽 CCW·구멍 CW → 항상 바깥쪽 법선)
      for (const r of rings) {
        for (let i = 0; i < r.length; i++) {
          const a = r[i], b = r[(i + 1) % r.length];
          tris.push([a[0], a[1], zBase, b[0], b[1], zBase, b[0], b[1], zTop]);
          tris.push([a[0], a[1], zBase, b[0], b[1], zTop, a[0], a[1], zTop]);
        }
      }
    }
    return tris;
  }

  // ---------- 상위 API ----------
  /** 문자열 → 윤곽 그룹 + 치수 (baseline y=0, 시작 x=0, 크기 = em 높이 mm) */
  function textPolygons(font, text, sizeMm, curveSegs) {
    const path = font.getPath(text, 0, 0, sizeMm, { kerning: true });
    const groups = groupContours(flattenCommands(path.commands, curveSegs));
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const g of groups) for (const p of g.outer) {
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
    }
    if (!groups.length) { minX = maxX = minY = maxY = 0; }
    return { groups, bbox: { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY } };
  }

  function translate(groups, dx, dy) {
    return groups.map(g => ({
      outer: g.outer.map(p => [p[0] + dx, p[1] + dy]),
      holes: g.holes.map(h => h.map(p => [p[0] + dx, p[1] + dy])),
    }));
  }

  return { textPolygons, translate, extrude, flattenCommands, groupContours };
});
