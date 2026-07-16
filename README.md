# Braille Sign — 점자 안내판 3D 생성기

문구를 입력하면 **한국 점자 규정에 맞는 3D 프린팅용 점자 안내판(STL)** 을 만들어 주는 웹앱. 설치 없이 브라우저에서 돌아간다.

**👉 바로 쓰기: https://hahahajsrjung-sketch.github.io/braille-sign/app.html** · [소개 랜딩](https://hahahajsrjung-sketch.github.io/braille-sign/)

> "점자는 아무렇게나 찍으면 안 된다. '나이'를 잘못 줄여 쓰면 '니'로 읽힌다.
> 규정을 지키지 않은 점자판은 장식이지 안내판이 아니다."

## 무엇을 하나

"열림"이라고 치면, 점자 규정대로 점역하고 → 표준 규격의 볼록한 점과 양각 글자를 판 위에 배치하고 → 슬라이서에 바로 넣을 수 있는 STL을 내려준다.

```
⌨️ 문구 "열림"  (한글·영어·숫자, 여러 줄)
   │
   ▼
┌────────────── 🧠 점역 — 한국 점자 규정 2024 ──────────────┐
│  braillify(Rust→wasm) ⇆ 내장 엔진(교차 검증·글자별 해설)   │
│  약자·된소리표·붙임표·수표·로마자표 → ⠳⠐⠕⠢               │
└────────────────────────────┬──────────────────────────────┘
                             ▼
┌────────────── 📐 3D 형상 ──────────────────────────────────┐
│  점자: 돔형 솔리드 — 지름 1.5 · 높이 0.7 · 점간 2.5mm      │
│        (표준 규격 고정, 판 크기만 가변)                     │
│  묵자: 나눔고딕 글리프 → 윤곽/구멍 분류 → earcut → 양각    │
│  판:   자동/수동 크기, 라운드 모서리, SightSpace 각인       │
└────────────────────────────┬──────────────────────────────┘
                             ▼
              🖨️ 바이너리 STL (매니폴드 보장) → 3D 프린터
```

기본 레이아웃은 ADA 사인 스타일 — **위에는 눈으로 읽는 글자(양각 0.8mm), 아래에는 손으로 읽는 점자**. "점자만" 모드도 있다.

## 실제 변환 예 — 규정이 왜 중요한가

전부 실제 출력이다. 한 글자만 틀려도 시각장애인에게는 다른 말이 된다.

| 입력 | 규정을 모르면 | 이 프로그램 (근거 조항) |
|---|---|---|
| 나이 | ⠉⠕ — **"니"로 읽힘** | ⠉⠣⠕ — 약자 뒤 모음이 오면 ㅏ를 살려 적음 (제17항) |
| 팠 | ⠙⠌ — **"폐"와 동형** | ⠙⠣⠌ — '팠'만은 풀어 적는 예외 (제17항 붙임) |
| 3명 | ⠼⠉⠑⠻ — ㅁ이 **숫자 5와 동형** | ⠼⠉⠀⠑⠻ — 한 칸 띄어 적음 (제38항) |
| 정 | ⠨⠎⠶ — 3칸 낭비 | ⠨⠻ — ㅈ + '영' 약자 (제16항) |
| 흙 | ⠚⠪⠂⠁ — 4칸 | ⠚⠮⠁ — 겹받침에 걸치는 '을' 약자 (제15항) |

정확성 검증: 국립국어원 규정 원문 PDF의 점자 글리프를 디코드해 전체 표를 대조했고, [braillify](https://github.com/dev-five-git/braillify)와 129개 단어 교차 검증, 자동 테스트 59건이 돌아간다. 물리 규격(점 지름 1.5~1.6, 높이 0.6~0.9, 점간 2.3~2.5, 칸간 5.5~7.6, 줄간 10mm~)도 규정 범위 안의 기본값을 쓴다.

## 빠른 시작

그냥 쓰려면 → https://hahahajsrjung-sketch.github.io/braille-sign/app.html (루트는 소개 랜딩)

로컬 실행 (빌드 없음):

```bash
git clone https://github.com/hahahajsrjung-sketch/braille-sign
cd braille-sign
python3 -m http.server 8765     # → http://localhost:8765
```

테스트:

```bash
node test/test.mjs               # 점역 정답 57건 + STL 매니폴드 검증
```

쓰는 법: 문구 입력 → 판 크기 자동(또는 70×30 같이 직접 입력) → 3D 미리보기 확인 → **STL 다운로드** → 슬라이서에서 출력. 점이 위를 향하게, FDM은 노즐 0.4mm·레이어 0.1~0.15mm, 점 품질은 레진(SLA)이 가장 좋다.

## 구조

| 파일 | 역할 |
|---|---|
| `braille.js` | 내장 점역 엔진 — 약자·된소리·붙임표·수표·로마자표·UEB 영어. 글자별 해설 + 폴백 |
| `vendor/braillify/` | [braillify](https://github.com/dev-five-git/braillify) v2.0.1 (Apache-2.0) — 2024 개정 규정 wasm 점역기, 메인 엔진 |
| `geometry.js` | 점자 배치 → 닫힌 매니폴드 메시(돔/원뿔대) → 바이너리 STL |
| `textgeo.js` | 폰트 글리프 → 양각 텍스트 (곡선 평탄화 → 외곽/구멍 분류 → earcut → 압출) |
| `app.js` | UI · Three.js 3D 미리보기(WebGL 없으면 2D) · STL 다운로드 |
| `vendor/` | [opentype.js](https://github.com/opentypejs/opentype.js)(MIT) · [earcut](https://github.com/mapbox/earcut)(ISC) · 나눔고딕 볼드(OFL) |

## 비슷한 도구는 없었나

영어권에는 있다 — [TouchSee](https://touchsee.me/), [Brailio](https://brailio.com/)(상용), [CrystalDot](https://github.com/dawidpieper/CrystalDot), [OpenSCAD 라벨](https://github.com/makersmakingchange/3D-Printed-Braille-Labels) 등. 전부 영어 점자(UEB)·ADA 규격 기준이다.
**한글 점자를 약자까지 규정대로 점역해서 바로 STL로 만들어 주는 도구는 조사 시점(2026-07) 기준 이것이 유일하다.**

---

Made with ❤️ by **SightSpace** — 같은 미션의 프로젝트: [blind-guide](https://github.com/hahahajsrjung-sketch/blind-guide) (시각 상태에 맞춰 예술 작품을 말로 설명해 주는 웨어러블 AI)
