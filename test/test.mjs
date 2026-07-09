// node test/test.mjs — 점자 변환 + 형상 생성 검증
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const Braille = require('../braille.js');
const Geo = require('../geometry.js');

let pass = 0, fail = 0;

function check(name, actual, expected) {
  if (actual === expected) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name}\n      기대: ${expected}\n      실제: ${actual}`); }
}

function uni(text, opts) {
  return Braille.convert(text, opts).unicode;
}

console.log('— 한글 기본 (풀어쓰기) —');
check('아', uni('아'), '⠣');                    // ㅇ생략 + ㅏ(126)
check('오', uni('오'), '⠥');                    // ㅗ(136)
check('구', uni('구'), '⠈⠍');                  // ㄱ(4) ㅜ(134)
check('밥', uni('밥'), '⠘⠃');                  // ㅂ(45) 바약자? 아니— 바(45)+ㅂ받침(12) → 약자 '바' 적용됨
check('물', uni('물'), '⠑⠯');                  // ㅁ(15) + 울약자(12346)

console.log('— 약자 —');
check('가', uni('가'), '⠫');                    // 1246
check('나', uni('나'), '⠉');                    // 14
check('사', uni('사'), '⠇');                    // 123
check('하', uni('하'), '⠚');                    // 245
check('간', uni('간'), '⠫⠒');                  // 가약자 + ㄴ받침(25)
check('것', uni('것'), '⠸⠎');                  // 456 + 234
check('먹', uni('먹'), '⠑⠹');                  // ㅁ(15) + 억(1456)
check('열', uni('열'), '⠳');                    // 1256
check('영', uni('영'), '⠻');                    // 12456
check('은', uni('은'), '⠵');                    // 1356
check('인', uni('인'), '⠟');                    // 12345

console.log('— 된소리 —');
check('까', uni('까'), '⠠⠫');                  // 된소리표(6) + 가약자
check('싸', uni('싸'), '⠠⠇');                  // 6 + 사
check('꿈', uni('꿈'), '⠠⠈⠍⠢');              // 6 + ㄱ + ㅜ + ㅁ받침

console.log('— 안내 표지 단어 —');
check('열림', uni('열림'), '⠳⠐⠕⠢');          // 열(1256) ㄹ(5) ㅣ(135) ㅁ(26)
check('닫힘', uni('닫힘'), '⠊⠔⠚⠕⠢');        // 다(24) ㄷ받침(35) ㅎ(245) ㅣ(135) ㅁ(26)
check('안내', uni('안내'), '⠣⠒⠉⠗');          // 아(126) ㄴ(25) ㄴ(14) ㅐ(1235)
check('남자', uni('남자'), '⠉⠢⠨');            // 나(14) ㅁ받침(26) 자(46)
check('여자', uni('여자'), '⠱⠨');              // ㅕ(156) 자(46)
check('화장실', uni('화장실'), '⠚⠧⠨⠶⠠⠕⠂'); // ㅎ ㅘ / 자 ㅇ받침 / ㅅ ㅣ ㄹ받침
check('안녕하세요', uni('안녕하세요'), '⠣⠒⠉⠻⠚⠠⠝⠬'),
check('비상구', uni('비상구'), '⠘⠕⠇⠶⠈⠍');  // ㅂㅣ 사+ㅇ받침 ㄱㅜ

console.log('— 붙임표 —');
check('아예 (붙임표)', uni('아예'), '⠣⠤⠌');     // 아 + 붙임표(36) + 예(34)
check('와예 → 왜? 아니고: 화애X', uni('사이'), '⠇⠕'); // 사+이 는 붙임표 없음

console.log('— 숫자 —');
check('3', uni('3'), '⠼⠉');
check('102', uni('102'), '⠼⠁⠚⠃');            // 수표 1 0 2
check('2층', uni('2층'), '⠼⠃⠰⠪⠶');          // 수표 2 ㅊ ㅡ ㅇ받침

console.log('— 영어 —');
check('exit', uni('exit'), '⠑⠭⠊⠞');
check('Exit', uni('Exit'), '⠠⠑⠭⠊⠞');          // 대문자표 + exit
check('EXIT', uni('EXIT'), '⠠⠠⠑⠭⠊⠞');        // 대문자 단어표
check('open', uni('open'), '⠕⠏⠑⠝');

console.log('— 약어 —');
check('그리고', uni('그리고'), '⠁⠥');
check('그래서인지 (약어+뒤 음절)', uni('그래서인지'), '⠁⠎⠟⠨⠕');

console.log('— 국립국어원 규정 검증 케이스 —');
check('계단', uni('계단'), '⠈⠌⠊⠒');
check('엘리베이터', uni('엘리베이터'), '⠝⠂⠐⠕⠘⠝⠕⠓⠎');
check('팠 (제17항 붙임: ㅏ 생략 금지)', uni('팠'), '⠙⠣⠌');
check('갔 (약자 유지)', uni('갔'), '⠫⠌');
check('다예 (약자+붙임표 유지)', uni('다예'), '⠊⠤⠌');
check('나이 (제17항: 약자 금지)', uni('나이'), '⠉⠣⠕');
check('3명 (숫자-한글 띄어쓰기)', uni('3명'), '⠼⠉⠀⠑⠻');
check('5월 (붙여 씀)', uni('5월'), '⠼⠑⠏⠂');
check('101호 (ㅎ=0과 동형)', uni('101호'), '⠼⠁⠚⠁⠀⠚⠥');
check('정 (제16항: ㅈ+영약자)', uni('정'), '⠨⠻');
check('흙 (겹받침 걸침 약자)', uni('흙'), '⠚⠮⠁');
check('A동 (로마자표/종료표)', uni('A동'), '⠴⠠⠁⠲⠊⠿');

console.log('\n— 형상 생성 —');
{
  const r = Braille.convert('열림');
  const model = Geo.buildModel(r.lines, { width: 70, height: 30, thickness: 3, cornerRadius: 3 });
  check('판에 들어감', String(model.fits), 'true');
  check('점 개수 = 총 점 수', String(model.layout.dots.length),
    String(r.lines.flat().reduce((s, c) => s + c.dots.length, 0)));
  const stl = Geo.toBinarySTL(model.triangles);
  check('STL 크기 일치', String(stl.byteLength), String(84 + model.triangles.length * 50));
  // 모든 z 좌표가 0 ~ 두께+점높이 범위
  let zOk = true;
  for (const t of model.triangles) for (let k = 2; k < 9; k += 3) {
    if (t[k] < -1e-9 || t[k] > 3 + 0.7 + 1e-9) zOk = false;
  }
  check('z 범위 정상', String(zOk), 'true');
  const sug = Geo.suggestPlateSize(r.lines);
  check('추천 크기 > 점자 영역', String(sug.width > model.layout.blockW && sug.height > model.layout.blockH), 'true');

  // 매니폴드 검증: 모든 변이 정확히 두 삼각형에서 서로 반대 방향으로 공유되어야 함
  for (const shape of ['dome', 'cone']) {
    const m = Geo.buildModel(r.lines, { width: 70, height: 30, thickness: 3, cornerRadius: 3 }, { dotShape: shape });
    const q = (v) => Math.round(v * 1e5) / 1e5;
    const edges = new Map();
    let degenerate = 0;
    for (const t of m.triangles) {
      const v = [0, 1, 2].map(i => `${q(t[i*3])},${q(t[i*3+1])},${q(t[i*3+2])}`);
      if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) { degenerate++; continue; }
      for (let i = 0; i < 3; i++) {
        const a = v[i], b = v[(i + 1) % 3];
        const key = a + '|' + b;
        edges.set(key, (edges.get(key) || 0) + 1);
      }
    }
    let open = 0, dup = 0;
    for (const [key, count] of edges) {
      const [a, b] = key.split('|');
      const rev = edges.get(b + '|' + a) || 0;
      if (count !== 1) dup++;
      if (rev !== 1) open++;
    }
    check(`매니폴드 (${shape}) — 열린/중복 변 없음`, `open=${open},dup=${dup},degen=${degenerate}`, 'open=0,dup=0,degen=0');
  }
}

console.log('\n— 묵자(양각 텍스트) + 점자 통합 모델 —');
{
  const fs = await import('fs');
  const opentype = require('/private/tmp/claude-501/-Users-jinseorang/48bbe59d-9bfb-4df7-acf4-08d2f9559011/scratchpad/braillify-test/node_modules/opentype.js');
  const earcut = require('../vendor/earcut/earcut.min.js');
  const TG = require('../textgeo.js');
  const fontPath = new URL('../vendor/fonts/NanumGothic-Bold.ttf', import.meta.url).pathname;
  const buf = fs.readFileSync(fontPath);
  const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

  const r = Braille.convert('열림');
  const plate = { width: 40, height: 40, thickness: 3, cornerRadius: 3 };
  const sink = 0.4;
  const extras = [];
  // 묵자 "열림" (위) + 브랜드 (우하단)
  const tp = TG.textPolygons(font, '열림', 10, 8);
  extras.push(TG.extrude(TG.translate(tp.groups, -tp.bbox.width / 2 - tp.bbox.minX, 5), plate.thickness - sink, plate.thickness + 0.8, earcut));
  const bp = TG.textPolygons(font, 'SightSpace', 2.5, 6);
  extras.push(TG.extrude(TG.translate(bp.groups, plate.width / 2 - 2.5 - bp.bbox.maxX, -plate.height / 2 + 2.5 - bp.bbox.minY), plate.thickness - sink, plate.thickness + 0.5, earcut));

  const model = Geo.buildModel(r.lines, plate, { offsetY: -8 }, extras);
  check('통합 모델 생성', String(model.triangles.length > 5000), 'true');

  const q = (v) => Math.round(v * 1e5) / 1e5;
  const edges = new Map();
  let degen = 0;
  for (const t of model.triangles) {
    const v = [0, 1, 2].map(i => `${q(t[i*3])},${q(t[i*3+1])},${q(t[i*3+2])}`);
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) { degen++; continue; }
    for (let i = 0; i < 3; i++) edges.set(v[i] + '|' + v[(i + 1) % 3], (edges.get(v[i] + '|' + v[(i + 1) % 3]) || 0) + 1);
  }
  let open = 0, dup = 0;
  for (const [key, count] of edges) {
    const [a, b] = key.split('|');
    if (count !== 1) dup++;
    if ((edges.get(b + '|' + a) || 0) !== 1) open++;
  }
  check('통합 모델 매니폴드', `open=${open},dup=${dup},degen=${degen}`, 'open=0,dup=0,degen=0');
}

console.log(`\n결과: ${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
