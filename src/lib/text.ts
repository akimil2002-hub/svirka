// Ukloni kvačice da pretraga "dzin" nađe "Džin"
export function fold(s: string) {
  return s
    .toLowerCase()
    .replace(/đ/g, 'dj')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
}
