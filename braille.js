/**
 * braille.js — 한글/영어/숫자 → 점자 셀(점 번호 배열) 변환 엔진
 *
 * 근거: 한국 점자 규정(문화체육관광부 고시, 국립국어원), UEB Grade 1(영어)
 * 점 번호: 왼쪽 위→아래 1,2,3 / 오른쪽 위→아래 4,5,6
 *
 * 브라우저(window.Braille)와 Node(module.exports) 양쪽에서 동작.
 */
(function (global, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else global.Braille = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- 유틸 ----------
  const d = (...dots) => dots; // 점 번호 배열

  function dotsToUnicode(dots) {
    let bits = 0;
    for (const n of dots) bits |= 1 << (n - 1);
    return String.fromCharCode(0x2800 + bits);
  }

  // ---------- 한글 자모 분해 ----------
  const CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  const JUNG = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
  const JONG = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];

  function decompose(ch) {
    const code = ch.charCodeAt(0);
    if (code < 0xac00 || code > 0xd7a3) return null;
    const i = code - 0xac00;
    return { cho: CHO[Math.floor(i / 588)], jung: JUNG[Math.floor((i % 588) / 28)], jong: JONG[i % 28] };
  }

  // ---------- 한국 점자 표 ----------
  // 초성 (초성 ㅇ은 생략)
  const CHO_MAP = {
    'ㄱ': [d(4)], 'ㄴ': [d(1,4)], 'ㄷ': [d(2,4)], 'ㄹ': [d(5)], 'ㅁ': [d(1,5)],
    'ㅂ': [d(4,5)], 'ㅅ': [d(6)], 'ㅈ': [d(4,6)], 'ㅊ': [d(5,6)], 'ㅋ': [d(1,2,4)],
    'ㅌ': [d(1,2,5)], 'ㅍ': [d(1,4,5)], 'ㅎ': [d(2,4,5)],
    'ㅇ': [], // 초성 ㅇ 생략
    // 된소리: 된소리표(6) + 해당 초성
    'ㄲ': [d(6), d(4)], 'ㄸ': [d(6), d(2,4)], 'ㅃ': [d(6), d(4,5)], 'ㅆ': [d(6), d(6)], 'ㅉ': [d(6), d(4,6)],
  };

  // 중성
  const JUNG_MAP = {
    'ㅏ': [d(1,2,6)], 'ㅑ': [d(3,4,5)], 'ㅓ': [d(2,3,4)], 'ㅕ': [d(1,5,6)],
    'ㅗ': [d(1,3,6)], 'ㅛ': [d(3,4,6)], 'ㅜ': [d(1,3,4)], 'ㅠ': [d(1,4,6)],
    'ㅡ': [d(2,4,6)], 'ㅣ': [d(1,3,5)],
    'ㅐ': [d(1,2,3,5)], 'ㅔ': [d(1,3,4,5)], 'ㅖ': [d(3,4)], 'ㅢ': [d(2,4,5,6)],
    'ㅚ': [d(1,3,4,5,6)], 'ㅘ': [d(1,2,3,6)], 'ㅝ': [d(1,2,3,4)],
    'ㅙ': [d(1,2,3,6), d(1,2,3,5)],  // ㅘ + ㅐ
    'ㅞ': [d(1,2,3,4), d(1,2,3,5)],  // ㅝ + ㅐ
    'ㅟ': [d(1,3,4), d(1,2,3,5)],    // ㅜ + ㅐ
    'ㅒ': [d(3,4,5), d(1,2,3,5)],    // ㅑ + ㅐ
  };

  // 종성(받침)
  const JONG_MAP = {
    'ㄱ': [d(1)], 'ㄴ': [d(2,5)], 'ㄷ': [d(3,5)], 'ㄹ': [d(2)], 'ㅁ': [d(2,6)],
    'ㅂ': [d(1,2)], 'ㅅ': [d(3)], 'ㅇ': [d(2,3,5,6)], 'ㅈ': [d(1,3)], 'ㅊ': [d(2,3)],
    'ㅋ': [d(2,3,5)], 'ㅌ': [d(2,3,6)], 'ㅍ': [d(2,5,6)], 'ㅎ': [d(3,5,6)],
    'ㄲ': [d(1), d(1)], 'ㅆ': [d(3,4)],
    'ㄳ': [d(1), d(3)], 'ㄵ': [d(2,5), d(1,3)], 'ㄶ': [d(2,5), d(3,5,6)],
    'ㄺ': [d(2), d(1)], 'ㄻ': [d(2), d(2,6)], 'ㄼ': [d(2), d(1,2)], 'ㄽ': [d(2), d(3)],
    'ㄾ': [d(2), d(2,3,6)], 'ㄿ': [d(2), d(2,5,6)], 'ㅀ': [d(2), d(3,5,6)],
    'ㅄ': [d(1,2), d(3)],
  };

  // 약자: 초성+ㅏ 글자 (받침 결합 가능)
  const CHAR_ABBR = {
    '가': [d(1,2,4,6)], '나': [d(1,4)], '다': [d(2,4)], '마': [d(1,5)], '바': [d(4,5)],
    '사': [d(1,2,3)], '자': [d(4,6)], '카': [d(1,2,4)], '타': [d(1,2,5)], '파': [d(1,4,5)], '하': [d(2,4,5)],
  };
  // 된소리 + ㅏ 약자 (까 따 빠 싸 짜): 된소리표 + 예사소리 약자
  const SSANG_TO_PLAIN = { 'ㄲ': '가', 'ㄸ': '다', 'ㅃ': '바', 'ㅆ': '사', 'ㅉ': '자' };

  // 약자: 모음+받침 (다른 초성과도 결합)
  const RIME_ABBR = {
    'ㅓㄱ': [d(1,4,5,6)],      // 억
    'ㅓㄴ': [d(2,3,4,5,6)],    // 언
    'ㅓㄹ': [d(2,3,4,5)],      // 얼
    'ㅕㄴ': [d(1,6)],          // 연
    'ㅕㄹ': [d(1,2,5,6)],      // 열
    'ㅕㅇ': [d(1,2,4,5,6)],    // 영
    'ㅗㄱ': [d(1,3,4,6)],      // 옥
    'ㅗㄴ': [d(1,2,3,5,6)],    // 온
    'ㅗㅇ': [d(1,2,3,4,5,6)],  // 옹
    'ㅜㄴ': [d(1,2,4,5)],      // 운
    'ㅜㄹ': [d(1,2,3,4,6)],    // 울
    'ㅡㄴ': [d(1,3,5,6)],      // 은
    'ㅡㄹ': [d(2,3,4,6)],      // 을
    'ㅣㄴ': [d(1,2,3,4,5)],    // 인
  };

  // 통글자 약자: 것
  const GEOT = [d(4,5,6), d(2,3,4)];

  // 겹받침/쌍받침 분해 (약자 걸침용: 흙 = ㅎ + 을약자 + ㄱ)
  const JONG_SPLIT = {
    'ㄲ': ['ㄱ','ㄱ'], 'ㄳ': ['ㄱ','ㅅ'], 'ㄵ': ['ㄴ','ㅈ'], 'ㄶ': ['ㄴ','ㅎ'],
    'ㄺ': ['ㄹ','ㄱ'], 'ㄻ': ['ㄹ','ㅁ'], 'ㄼ': ['ㄹ','ㅂ'], 'ㄽ': ['ㄹ','ㅅ'],
    'ㄾ': ['ㄹ','ㅌ'], 'ㄿ': ['ㄹ','ㅍ'], 'ㅀ': ['ㄹ','ㅎ'], 'ㅄ': ['ㅂ','ㅅ'],
  };

  // '나~하' 약자 뒤에 모음(ㅇ초성)이 이어지면 약자 금지 (예: "나이"가 '니'로 읽히는 혼동 방지)
  const A_ABBR_RESTRICTED = ['ㄴ','ㄷ','ㅁ','ㅂ','ㅈ','ㅋ','ㅌ','ㅍ','ㅎ','ㄸ','ㅃ','ㅉ'];

  const ROMAN_SIGN = d(3,5,6);     // 로마자표 (한글 문장 속 로마자 시작)
  const ROMAN_END_SIGN = d(2,5,6); // 로마자 종료표

  // 약어 (단어 전체)
  const WORD_ABBR = {
    '그래서': [d(1), d(2,3,4)],
    '그러나': [d(1), d(1,4)],
    '그러면': [d(1), d(2,5)],
    '그러므로': [d(1), d(2,6)],
    '그런데': [d(1), d(1,3,4,5)],
    '그리고': [d(1), d(1,3,6)],
    '그리하여': [d(1), d(1,5,6)],
  };

  // 숫자
  const NUM_SIGN = d(3,4,5,6);
  const DIGIT_MAP = {
    '1': d(1), '2': d(1,2), '3': d(1,4), '4': d(1,4,5), '5': d(1,5),
    '6': d(1,2,4), '7': d(1,2,4,5), '8': d(1,2,5), '9': d(2,4), '0': d(2,4,5),
  };

  // 영어 (UEB 알파벳)
  const EN_MAP = {
    a: d(1), b: d(1,2), c: d(1,4), e: d(1,5), f: d(1,2,4), g: d(1,2,4,5), h: d(1,2,5),
    i: d(2,4), j: d(2,4,5), k: d(1,3), l: d(1,2,3), m: d(1,3,4), n: d(1,3,4,5), o: d(1,3,5),
    p: d(1,2,3,4), q: d(1,2,3,4,5), r: d(1,2,3,5), s: d(2,3,4), t: d(2,3,4,5),
    u: d(1,3,6), v: d(1,2,3,6), w: d(2,4,5,6), x: d(1,3,4,6), y: d(1,3,4,5,6), z: d(1,3,5,6),
    d: d(1,4,5),
  };
  const CAP_SIGN = d(6);            // 대문자 기호
  const CAP_WORD_SIGN = [d(6), d(6)]; // 대문자 단어 기호

  // 문장부호 (한국 점자 규정)
  const PUNCT_MAP = {
    '.': [d(2,5,6)], ',': [d(5)], '?': [d(2,3,6)], '!': [d(2,3,5)],
    '·': [d(5), d(2,3)], ':': [d(5), d(2)], ';': [d(5,6), d(2,3)],
    '(': [d(2,3,6), d(3)], ')': [d(6), d(3,5,6)],
    '-': [d(3,6)], '~': [d(3,6), d(3,6)],
  };

  const HYPHEN = d(3,6); // 붙임표(모음 연쇄 구분)

  // ---------- 변환 ----------
  /**
   * @returns {Array<{dots:number[], src:string, note:string}>} 셀 목록 (빈 dots = 빈칸/띄어쓰기)
   */
  function convertLine(text, opts = {}) {
    const useAbbr = opts.useAbbreviations !== false; // 약자 사용 (규정상 기본)
    const cells = [];
    let numberMode = false;   // 직전이 숫자(수표 유지)
    let engCapWord = false;
    let prevHangul = null;    // 직전 한글 음절 분해 결과 (붙임표 판단용)
    let prevDigit = false;    // 직전이 숫자 (숫자-한글 혼동 방지 빈칸용)
    const hasHangul = /[가-힣]/.test(text); // 로마자표 필요 여부

    const push = (dots, src, note) => cells.push({ dots, src, note: note || '' });

    // 약어(단어) 우선 매칭을 위해 어절 단위 선처리
    let i = 0;
    while (i < text.length) {
      const ch = text[i];

      // 공백
      if (ch === ' ' || ch === '\t') {
        push([], ' ', '띄어쓰기');
        numberMode = false; engCapWord = false; prevHangul = null; prevDigit = false;
        i++; continue;
      }

      // 약어 매칭 (어절 시작에서만)
      if (useAbbr) {
        const wordStart = i === 0 || /\s/.test(text[i - 1]);
        if (wordStart) {
          // 약어 뒤에 다른 음절이 붙어도 사용 (그래서인지 등) — 긴 약어부터 매칭
          let matched = null;
          const abbrKeys = Object.keys(WORD_ABBR).sort((a, b) => b.length - a.length);
          for (const w of abbrKeys) {
            if (text.startsWith(w, i)) { matched = w; break; }
          }
          if (matched) {
            WORD_ABBR[matched].forEach((dots, k) => push(dots, matched, k === 0 ? '약어' : ''));
            prevHangul = null; numberMode = false;
            i += matched.length; continue;
          }
        }
      }

      // 숫자
      if (/[0-9]/.test(ch)) {
        if (!numberMode) push(NUM_SIGN, ch, '수표');
        push(DIGIT_MAP[ch], ch, '숫자 ' + ch);
        numberMode = true; prevDigit = true; prevHangul = null;
        i++; continue;
      }
      numberMode = false;

      // 영어
      if (/[A-Za-z]/.test(ch)) {
        // 한글 문장 속 로마자: 시작에 로마자표
        const runStart = i === 0 || !/[A-Za-z]/.test(text[i - 1]);
        if (hasHangul && runStart) push(ROMAN_SIGN, ch, '로마자표');
        const lower = ch.toLowerCase();
        if (/[A-Z]/.test(ch)) {
          // 대문자 단어인지 확인 (연속 대문자 2자 이상)
          let runEnd = i;
          while (runEnd < text.length && /[A-Z]/.test(text[runEnd])) runEnd++;
          if (!engCapWord) {
            if (runEnd - i >= 2) {
              push(CAP_WORD_SIGN[0], ch, '대문자 단어표');
              push(CAP_WORD_SIGN[1], ch, '');
              engCapWord = true;
            } else {
              push(CAP_SIGN, ch, '대문자표');
            }
          }
        } else {
          engCapWord = false;
        }
        push(EN_MAP[lower], ch, '로마자 ' + ch);
        // 한글 문장 속 로마자: 끝에 로마자 종료표
        const runEnd2 = i + 1 === text.length || !/[A-Za-z]/.test(text[i + 1]);
        if (hasHangul && runEnd2) { push(ROMAN_END_SIGN, ch, '로마자 종료표'); engCapWord = false; }
        prevHangul = null; prevDigit = false;
        i++; continue;
      }
      engCapWord = false;

      // 한글 음절
      const de = decompose(ch);
      if (de) {
        const startIdx = cells.length;
        const nextDe = i + 1 < text.length ? decompose(text[i + 1]) : null;
        emitHangul(de, ch, push, prevHangul, useAbbr, nextDe);
        if (cells.length === startIdx) push([], ch, '변환 불가');
        // 숫자 바로 뒤 한글 첫 칸이 숫자 점형(0~9)과 동형이면 띄어 씀 (제38항: ㄴㄷㅁㅋㅌㅍㅎ·운)
        if (prevDigit && cells.length > startIdx) {
          const digitShapes = new Set(Object.values(DIGIT_MAP).map(dd => dd.join('')));
          const first = cells[startIdx].dots.slice().sort().join('');
          if (first && digitShapes.has(first)) {
            cells.splice(startIdx, 0, { dots: [], src: ' ', note: '숫자-한글 구분 빈칸' });
          }
        }
        prevHangul = de; prevDigit = false;
        i++; continue;
      }
      prevDigit = false;

      // 문장부호
      if (PUNCT_MAP[ch]) {
        PUNCT_MAP[ch].forEach((dots, k) => push(dots, ch, k === 0 ? '문장부호' : ''));
        prevHangul = null;
        i++; continue;
      }

      // 미지원 문자
      push([], ch, '미지원 문자(무시됨)');
      prevHangul = null;
      i++;
    }

    return cells;
  }

  function emitHangul(de, ch, push, prevHangul, useAbbr, nextDe) {
    const { cho, jung, jong } = de;

    // 붙임표: 모음으로 끝난 글자 뒤 '예', 또는 ㅏㅑㅘ 등으로 끝난 뒤 '애'
    if (prevHangul && !prevHangul.jong && cho === 'ㅇ') {
      const prevJung = prevHangul.jung;
      if (jung === 'ㅖ') {
        push(HYPHEN, ch, '붙임표(모음+예)');
      } else if (jung === 'ㅐ' && ['ㅑ','ㅘ','ㅜ','ㅝ'].includes(prevJung)) {
        push(HYPHEN, ch, '붙임표(모음+애)');
      }
    }

    if (useAbbr) {
      // 통글자 약자: 것 / 껏
      if (ch === '것') { push(GEOT[0], ch, '약자 "것"'); push(GEOT[1], ch, ''); return; }
      if (cho === 'ㄲ' && jung === 'ㅓ' && jong === 'ㅅ') {
        push(d(6), ch, '된소리표'); push(GEOT[0], ch, '약자 "것"'); push(GEOT[1], ch, '');
        return;
      }

      // '성, 썽, 정, 쩡, 청'은 초성 + 약자 '영'으로 적음 (옛말 '셩' 유래 규정)
      if (jung === 'ㅓ' && jong === 'ㅇ' && ['ㅅ','ㅆ','ㅈ','ㅉ','ㅊ'].includes(cho)) {
        emitCho(cho, ch, push);
        push(RIME_ABBR['ㅕㅇ'][0], ch, '약자 "영"(성·정·청 규정)');
        return;
      }

      // '팠'은 ㅏ를 생략하지 않고 풀어 적음 (약자로 쓰면 '폐'와 동형 — 제17항 붙임)
      const isPass = cho === 'ㅍ' && jung === 'ㅏ' && jong === 'ㅆ';

      // 초성+ㅏ 약자 (가 나 다 … 하) — 받침 결합 가능
      // 단, '나~하'는 받침 없이 모음(ㅇ초성) 글자가 이어지면 약자 금지 ("나이"≠"니", 제17항).
      // 뒤 글자가 '예'면 붙임표가 들어가므로 약자 유지 (해설 예: 다예).
      if (jung === 'ㅏ' && !isPass) {
        const vowelFollows = !jong && nextDe && nextDe.cho === 'ㅇ' && nextDe.jung !== 'ㅖ';
        const restricted = vowelFollows && A_ABBR_RESTRICTED.includes(cho);
        if (!restricted) {
          const baseChar = { 'ㄱ':'가','ㄴ':'나','ㄷ':'다','ㅁ':'마','ㅂ':'바','ㅅ':'사','ㅈ':'자','ㅋ':'카','ㅌ':'타','ㅍ':'파','ㅎ':'하' }[cho];
          if (baseChar) {
            push(CHAR_ABBR[baseChar][0], ch, `약자 "${baseChar}"`);
            if (jong) emitJong(jong, ch, push);
            return;
          }
          const plain = SSANG_TO_PLAIN[cho];
          if (plain) { // 까 따 빠 싸 짜
            push(d(6), ch, '된소리표');
            push(CHAR_ABBR[plain][0], ch, `약자 "${plain}"`);
            if (jong) emitJong(jong, ch, push);
            return;
          }
        }
      }

      // 모음+받침 약자 (억 언 … 인) — 초성과 결합 가능
      if (jong) {
        const rime = RIME_ABBR[jung + jong];
        if (rime) {
          emitCho(cho, ch, push);
          push(rime[0], ch, `약자 "${jungJongName(jung, jong)}"`);
          return;
        }
        // 겹받침/쌍받침에 걸치는 약자: 흙 = ㅎ + 을 + ㄱ, 볶 = ㅂ + 옥 + ㄱ
        const split = JONG_SPLIT[jong];
        if (split) {
          const rime2 = RIME_ABBR[jung + split[0]];
          if (rime2) {
            emitCho(cho, ch, push);
            push(rime2[0], ch, `약자 "${jungJongName(jung, split[0])}"`);
            emitJong(split[1], ch, push);
            return;
          }
        }
      }
    }

    // 일반 풀어쓰기: 초성 + 중성 + 종성
    emitCho(cho, ch, push);
    (JUNG_MAP[jung] || []).forEach((dots, k) => push(dots, ch, k === 0 ? '모음 ' + jung : ''));
    if (jong) emitJong(jong, ch, push);
  }

  function jungJongName(jung, jong) {
    const syl = { 'ㅓㄱ':'억','ㅓㄴ':'언','ㅓㄹ':'얼','ㅕㄴ':'연','ㅕㄹ':'열','ㅕㅇ':'영','ㅗㄱ':'옥','ㅗㄴ':'온','ㅗㅇ':'옹','ㅜㄴ':'운','ㅜㄹ':'울','ㅡㄴ':'은','ㅡㄹ':'을','ㅣㄴ':'인' };
    return syl[jung + jong] || jung + jong;
  }

  function emitCho(cho, ch, push) {
    const cells = CHO_MAP[cho] || [];
    cells.forEach((dots, k) => {
      let note = '';
      if (cells.length === 2 && k === 0) note = '된소리표';
      else note = '초성 ' + cho;
      push(dots, ch, note);
    });
  }

  function emitJong(jong, ch, push) {
    (JONG_MAP[jong] || []).forEach((dots, k) => push(dots, ch, k === 0 ? '받침 ' + jong : ''));
  }

  /** 여러 줄 텍스트 → 줄별 셀 배열 */
  function convert(text, opts = {}) {
    const lines = String(text).replace(/\r/g, '').split('\n').map(l => convertLine(l, opts));
    return {
      lines,
      unicode: lines.map(cells => cells.map(c => dotsToUnicode(c.dots)).join('')).join('\n'),
      warnings: lines.flat().filter(c => c.note.includes('미지원')).map(c => `"${c.src}" 문자는 지원되지 않아 빈칸 처리됩니다.`),
    };
  }

  /** 점자 유니코드 문자열 → 셀 배열 (외부 점역 엔진 출력으로 형상 생성할 때 사용) */
  function unicodeToCells(str) {
    const cells = [];
    for (const ch of str) {
      const code = ch.codePointAt(0);
      if (code >= 0x2800 && code <= 0x28ff) {
        const bits = code - 0x2800;
        const dots = [];
        for (let n = 1; n <= 8; n++) if (bits & (1 << (n - 1))) dots.push(n);
        cells.push({ dots, src: ch, note: '' });
      } else if (ch === ' ' || ch === '\t') {
        cells.push({ dots: [], src: ' ', note: '띄어쓰기' });
      }
    }
    return cells;
  }

  return { convert, convertLine, dotsToUnicode, unicodeToCells };
});
