export function needsLatinRendering(name: string) {
  const letters = name.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}]/gu, '');
  return !/^[A-Za-z]+$/.test(letters);
}
