// Each pair of hex digits encodes one five-pixel row.
const alphabet = {
  A: '0e11111f111111', B: '1e11111e11111e', C: '0e11101010110e', D: '1e11111111111e',
  E: '1f10101e10101f', F: '1f10101e101010', G: '0e11101711110f', H: '1111111f111111',
  I: '0e04040404040e', J: '0702020212120c', K: '11121418141211', L: '1010101010101f',
  M: '111b1515111111', N: '11191915131311', O: '0e11111111110e', P: '1e11111e101010',
  Q: '0e11111115120d', R: '1e11111e141211', S: '0f10100e01011e', T: '1f040404040404',
  U: '1111111111110e', V: '11111111110a04', W: '11111115151b11', X: '11110a040a1111',
  Y: '11110a04040404', Z: '1f01020408101f', Đ: '0e09091d09090e', ' ': '00000000000000',
  a: '00000e011f110f', b: '10101e1111111e', c: '00000e1110110e', d: '01010f1111110f',
  e: '00000e111f100e', f: '0609081c080808', g: '000f11110f010e', h: '10101e11111111',
  i: '04000c0404040e', j: '0200060202120c', k: '10101214181412', l: '0c04040404040e',
  m: '00001a15151515', n: '00001e11111111', o: '00000e1111110e', p: '001e11111e1010',
  q: '000f11110f0101', r: '00001619101010', s: '00000f100e011e', t: '08081c08080906',
  u: '0000111111110f', v: '00001111110a04', w: '0000111115150a', x: '0000110a040a11',
  y: '001111110f010e', z: '00001f0204081f', đ: '0207020e12120e'
};

export function pixelName(name) {
  const marks = {
    '\u0300': [[1, 0], [2, 1]], '\u0301': [[3, 0], [2, 1]], '\u0302': [[2, 0], [1, 1], [3, 1]],
    '\u0303': [[1, 0], [2, 1], [3, 1], [4, 0]], '\u0306': [[1, 0], [2, 1], [3, 0]],
    '\u0308': [[1, 0], [3, 0]], '\u0309': [[2, 0], [3, 0], [2, 1]], '\u0323': [[2, 9]]
  };
  return [...name].flatMap((letter, index) => {
    const [base, ...accents] = letter.normalize('NFD');
    if (!alphabet[base] || accents.some(mark => mark !== '\u031b' && !marks[mark])) throw new Error(`Unsupported header letter ${letter}. Use Latin letters in profile/config.json.`);
    const pixels = alphabet[base].match(/../g).flatMap((hex, row) =>
      Array.from({ length: 5 }, (_, column) => parseInt(hex, 16) & (16 >> column) ? [column, row + 3] : null).filter(Boolean));
    for (const mark of accents) {
      const lower = base === base.toLowerCase();
      const offset = lower && mark !== '\u0323' ? 2 : 0;
      if (mark === '\u031b') pixels.push(...(lower ? [[5, 3], [4, 4], [5, 4]] : [[5, 1], [4, 2], [5, 2]]));
      else pixels.push(...marks[mark].map(([column, row]) => [column, row + offset + (mark === '\u0323' ? 1 : 0)]));
    }
    return pixels.map(([column, row]) => [index * 6 + column, row]);
  });
}
