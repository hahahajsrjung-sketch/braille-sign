# 점자 안내판 3D 생성기

시각장애인용 점자 안내 문구("열림", "화장실" 등)를 입력하면 한국 점자 규정에 맞는
3D 프린팅용 STL 파일을 생성하는 웹앱. 빌드 과정 없는 순수 정적 페이지.

## 실행

```bash
cd ~/projects/braille-sign
python3 -m http.server 8765
# 브라우저에서 http://localhost:8765
```

## 테스트

```bash
node test/test.mjs   # 점역 정답 57건 + STL 매니폴드 검증
```

## 구조

| 파일 | 역할 |
|---|---|
| `braille.js` | 내장 점역 엔진 (한국 점자 규정: 약자·된소리·붙임표·수표·로마자표, UEB 영어) — 글자별 해설 제공 + 폴백 |
| `vendor/braillify/` | [braillify](https://github.com/dev-five-git/braillify) v2.0.1 (Apache-2.0) — 2024 개정 한국 점자 규정 기반 Rust/wasm 점역기. 브라우저에서 메인 엔진으로 사용 |
| `geometry.js` | 점자 배치 → 닫힌 매니폴드 메시(돔/원뿔대 점) → 바이너리 STL |
| `textgeo.js` | 폰트 글리프 → 양각 텍스트 솔리드 (곡선 평탄화 → 외곽/구멍 분류 → earcut 삼각분할 → 압출) |
| `app.js` | UI, Three.js 3D 미리보기(WebGL 없으면 2D만), STL 다운로드 |
| `vendor/opentype/`, `vendor/earcut/` | [opentype.js](https://github.com/opentypejs/opentype.js) (MIT) 글리프 파싱, [earcut](https://github.com/mapbox/earcut) (ISC) 삼각분할 |
| `vendor/fonts/` | 나눔고딕 볼드 (네이버, OFL) — 묵자·SightSpace 각인용 |

## 표시 방식

- **글자(묵자) + 점자 (기본)** — Brailio/ADA 사인 스타일: 위에 나눔고딕 양각 글자(기본 돌출 0.8mm), 아래 점자. 글자 크기·돌출 조절 가능
- **점자만** — 점자 블록만 배치
- 우측 아래 "SightSpace" 소형 양각 각인 (기본 켜짐, 체크박스로 해제)

## 점자 물리 규격 (기본값, 한국 점자 규정 2024 기준)

점 지름 1.5mm (허용 1.5~1.6) · 점 높이 0.7mm (표지판 기준 0.6~0.9) · 점간 2.5mm (2.3~2.5)
· 칸간 6.0mm (5.5~7.6) · 줄간 10.0mm (10 이상). 점자 크기는 표준 고정 — 판 크기만 조절.

## 참고한 오픈소스 (조사 2026-07)

- **[braillify](https://github.com/dev-five-git/braillify)** — 한국어 점역기 중 최신·최고 품질. 본 프로젝트에 내장.
- [hangul-braille-converter](https://github.com/hyonzin/hangul-braille-converter) — 파이썬 한글 점자 변환.
- [CrystalDot](https://github.com/dawidpieper/CrystalDot) — liblouis 기반 점자 표지판 STL 생성 GUI(영어권 중심).
- [3D-Printed-Braille-Labels](https://github.com/makersmakingchange/3D-Printed-Braille-Labels) — OpenSCAD 점자 라벨(영어).
- [braille-stl-generator-openscad](https://github.com/BrennenJohnston/braille-stl-generator-openscad) — OpenSCAD 파라메트릭 점자판(영어).
- [BrailleRap](https://github.com/braillerap/BrailleRap) — 오픈소스 점자 엠보싱 기기.

한글 점자를 규정(약자 포함)대로 점역해서 바로 STL까지 만들어 주는 도구는 조사 시점에 없었음 —
기존 도구는 영어 점자 전용이거나(3D 생성 계열), 점역만 하고 3D는 없음(braillify 계열).

## 3D 프린팅 팁

- 점이 위를 향하게 출력. FDM: 노즐 0.4mm, 레이어 0.1~0.15mm. 점 품질은 레진(SLA)이 가장 좋음.
- 규정상 점 높이 0.6mm 이상이어야 촉지 가능 — 출력 후 손끝으로 확인.
