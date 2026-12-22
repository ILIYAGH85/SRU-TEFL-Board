export function documentFixture() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 2 /Kids [3 0 R 4 0 R] >>',
    ...[5, 6].map(
      (id) =>
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents ${id} 0 R /Resources << /Font << /F1 7 0 R >> >> >>`,
    ),
    ...['Alpha', 'Beta'].map((word) => {
      const content = 'BT /F1 18 Tf 50 100 Td (' + word + ') Tj ET'
      return '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream'
    }),
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let text = '%PDF-1.4\n',
    refs = '0000000000 65535 f \n'
  objects.forEach((obj, i) => {
    refs += String(text.length).padStart(10, '0') + ' 00000 n \n'
    text += i + 1 + ' 0 obj\n' + obj + '\nendobj\n'
  })
  return Buffer.from(
    text +
      'xref\n0 8\n' +
      refs +
      'trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n' +
      text.length +
      '\n%%EOF\n',
  )
}
