// Each hex digit encodes one five-pixel row.
const alphabet = {
  A: '0e11111f111111', B: '1e11111e11111e', C: '0e11101010110e', D: '1e11111111111e',
  E: '1f10101e10101f', F: '1f10101e101010', G: '0e11101711110f', H: '1111111f111111',
  I: '0e04040404040e', J: '0702020212120c', K: '11121418141211', L: '1010101010101f',
  M: '111b1515111111', N: '11191915131311', O: '0e11111111110e', P: '1e11111e101010',
  Q: '0e11111115120d', R: '1e11111e141211', S: '0f10100e01011e', T: '1f040404040404',
  U: '1111111111110e', V: '11111111110a04', W: '11111115151b11', X: '11110a040a1111',
  Y: '11110a04040404', Z: '1f01020408101f', Đ: '0e09091d09090e', ' ': '00000000000000'
};

export function pixelName(name) {
  const marks = { '\u0300': [1, 2], '\u0301': [2, 3], '\u0302': [1, 2, 3], '\u0303': [0, 1, 3, 4], '\u0306': [1, 2, 3], '\u0308': [1, 3], '\u0309': [2, 3], '\u031b': [4], '\u0323': [2] };
  return [...name.toUpperCase()].flatMap((letter, index) => {
    const [base, ...accents] = letter.normalize('NFD');
    if (!alphabet[base] || accents.some(mark => !marks[mark])) throw new Error(`Unsupported header letter ${letter}. Use Latin letters in profile/config.json.`);
    const pixels = alphabet[base].match(/../g).flatMap((hex, row) =>
      Array.from({ length: 5 }, (_, column) => parseInt(hex, 16) & (16 >> column) ? [index * 6 + column, row + 2] : null).filter(Boolean));
    for (const [layer, mark] of accents.entries()) {
      const row = mark === '\u0323' ? 9 : 1 - layer;
      pixels.push(...marks[mark].map(column => [index * 6 + column, row]));
    }
    return pixels;
  });
}
