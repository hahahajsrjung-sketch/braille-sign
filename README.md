# 점자 안내판 3D 생성기 🖐️

## 이게 뭐예요?

앞이 보이지 않는 사람들은 손끝으로 **볼록한 점**을 만져서 글을 읽어요. 이 점들을 **점자**라고 해요.
엘리베이터 버튼이나 화장실 문 옆에 붙어 있는 오돌토돌한 판, 본 적 있지요? 그게 바로 점자 안내판이에요.

이 프로그램은 **여러분이 쓴 글자를 점자로 바꿔서, 3D 프린터로 뽑을 수 있는 안내판 설계도(STL 파일)로 만들어 줘요.**

예를 들어 "열림"이라고 입력하면:

1. 컴퓨터가 "열림"을 점자 규칙에 맞게 점들로 바꿔요 → ⠳⠐⠕⠢
2. 판 위쪽에는 눈으로 읽는 글자, 아래쪽에는 손으로 읽는 점자를 예쁘게 배치해요
3. "STL 다운로드" 버튼을 누르면 3D 프린터가 알아듣는 파일이 나와요
4. 3D 프린터로 출력하면 진짜 만질 수 있는 점자 안내판 완성! 🎉

## 왜 만들었어요?

점자 안내판은 시각장애인에게 꼭 필요하지만, 주문 제작하면 비싸고 오래 걸려요.
이 프로그램이 있으면 **누구나 학교나 도서관의 3D 프린터로 직접** 만들 수 있어요.
영어 점자를 만들어 주는 프로그램은 외국에 있었지만, **한글 점자를 규칙대로 정확하게** 만들어 주는 것은 이게 처음이에요.

## 어떻게 써요?

인터넷만 있으면 돼요. 사이트에 들어가서:

1. **문구 입력** — "열림", "화장실", "2층 회의실"처럼 만들고 싶은 말을 써요 (한글, 영어, 숫자 다 돼요)
2. **미리보기 확인** — 화면에서 3D 모양을 돌려보며 확인해요
3. **STL 다운로드** — 버튼 한 번이면 끝!
4. 파일을 3D 프린터 프로그램(슬라이서)에 넣고 출력해요

판 크기는 자동으로 맞춰 주고, 원하면 직접 정할 수도 있어요 (예: 가로 70mm × 세로 30mm).

## 점자는 아무렇게나 찍으면 안 돼요!

점자는 점 하나하나의 **크기와 간격이 법으로 정해져** 있어요. 점이 너무 작거나 촘촘하면 손끝으로 읽을 수 없거든요.
그리고 한글 점자에는 **약자**라는 줄임 규칙이 있어서, 이걸 지키지 않으면 시각장애인이 전혀 다른 글자로 읽게 돼요.
(예: "나이"를 잘못 줄여 쓰면 "니"로 읽혀요!)

그래서 이 프로그램은:

- 국립국어원의 **한국 점자 규정(2024년 개정)** 을 그대로 따라요
- 점 크기·간격도 표준 규격(점 지름 1.5mm, 점 높이 0.7mm, 점 사이 2.5mm...)을 지켜요
- 점자 변환이 정확한지 **자동 검사 59가지**를 통과했어요

---

## 기술 문서 (개발자용)

### 실행

```bash
python3 -m http.server 8765   # 프로젝트 폴더에서
# 브라우저에서 http://localhost:8765
```

빌드 과정 없는 순수 정적 웹앱. 테스트: `node test/test.mjs` (점역 정답 + STL 매니폴드 검증).

### 구조

| 파일 | 역할 |
|---|---|
| `braille.js` | 내장 점역 엔진 (한국 점자 규정: 약자·된소리·붙임표·수표·로마자표, UEB 영어) — 글자별 해설 + 폴백 |
| `vendor/braillify/` | [braillify](https://github.com/dev-five-git/braillify) v2.0.1 (Apache-2.0) — 2024 개정 규정 기반 Rust/wasm 점역기, 메인 엔진 |
| `geometry.js` | 점자 배치 → 닫힌 매니폴드 메시(돔/원뿔대 점) → 바이너리 STL |
| `textgeo.js` | 폰트 글리프 → 양각 텍스트 (곡선 평탄화 → 외곽/구멍 분류 → earcut 삼각분할 → 압출) |
| `app.js` | UI, Three.js 3D 미리보기(WebGL 없으면 2D만), STL 다운로드 |
| `vendor/opentype/`, `vendor/earcut/` | [opentype.js](https://github.com/opentypejs/opentype.js) (MIT), [earcut](https://github.com/mapbox/earcut) (ISC) |
| `vendor/fonts/` | 나눔고딕 볼드 (네이버, OFL) — 묵자·SightSpace 각인용 |

### 표시 방식

- **글자(묵자) + 점자 (기본)** — ADA 사인 스타일: 위에 나눔고딕 양각 글자(돌출 0.8mm), 아래 점자
- **점자만** — 점자 블록만
- 우측 아래 "SightSpace" 양각 각인 (5mm, 기본 켜짐)

### 점자 물리 규격 (기본값, 한국 점자 규정 2024)

점 지름 1.5mm (1.5~1.6) · 점 높이 0.7mm (표지판 0.6~0.9) · 점간 2.5mm (2.3~2.5) · 칸간 6.0mm (5.5~7.6) · 줄간 10.0mm.
점자 크기는 표준 고정 — 판 크기만 조절.

### 3D 프린팅 팁

- 점이 위를 향하게 출력. FDM: 노즐 0.4mm, 레이어 0.1~0.15mm. 점 품질은 레진(SLA)이 가장 좋음
- 출력 후 점 높이가 0.6mm 이상인지 손끝으로 확인

### 참고한 오픈소스 (조사 2026-07)

[braillify](https://github.com/dev-five-git/braillify) · [hangul-braille-converter](https://github.com/hyonzin/hangul-braille-converter) · [CrystalDot](https://github.com/dawidpieper/CrystalDot) · [3D-Printed-Braille-Labels](https://github.com/makersmakingchange/3D-Printed-Braille-Labels) · [braille-stl-generator-openscad](https://github.com/BrennenJohnston/braille-stl-generator-openscad) · [BrailleRap](https://github.com/braillerap/BrailleRap)

한글 점자를 규정(약자 포함)대로 점역해 바로 STL까지 만들어 주는 도구는 조사 시점에 없었음.

---

Made with ❤️ by **SightSpace**
