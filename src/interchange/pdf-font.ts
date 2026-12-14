import noto from './fonts/noto-mono.json' with { type: 'json' };

// The font file is complete and unmodified, so the Identity CIDToGIDMap remains
// valid. Only emit a ToUnicode map for characters actually present in the PDF.
const glyphs: Readonly<Record<string, number>> = noto.glyphs;
const hex = (value: number) => value.toString(16).padStart(4, '0');

export function hasPdfGlyph(character: string): boolean {
  return Object.hasOwn(glyphs, character);
}

export class PdfFont {
  private readonly characters = new Set<string>();

  encode(text: string): string {
    let encoded = '';
    for (const character of text) {
      if (!hasPdfGlyph(character)) {
        const code = hex(character.codePointAt(0)!).toUpperCase();
        throw new Error('The PDF font cannot print U+' + code + '. Use browser print or an editable export to keep all text.');
      }
      this.characters.add(character);
      encoded += hex(glyphs[character]);
    }
    return '<' + encoded + '>';
  }

  private toUnicode(): string {
    const pairs = Array.from(this.characters, character => {
      // PDF CMaps use UTF-16BE, including both code units of supplementary text.
      const unicode = character.split('').map(unit => hex(unit.charCodeAt(0))).join('');
      return '<' + hex(glyphs[character]) + '> <' + unicode + '>';
    });
    const lines = [
      '/CIDInit /ProcSet findresource begin', '12 dict begin', 'begincmap',
      '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
      '/CMapName /NotoSansMono-UCS def', '/CMapType 2 def',
      '1 begincodespacerange', '<0000> <ffff>', 'endcodespacerange'
    ];
    for (let index = 0; index < pairs.length; index += 100) {
      const group = pairs.slice(index, index + 100);
      lines.push(group.length + ' beginbfchar', ...group, 'endbfchar');
    }
    lines.push('endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end');
    return lines.join('\n');
  }

  // PDF object strings are byte strings. Never UTF-8 encode the binary FontFile2.
  objects(first: number): string[] {
    const cmap = this.toUnicode();
    const data = atob(noto.deflated);
    const name = '/NotoSansMono-Regular';
    return [
      `<< /Type /Font /Subtype /Type0 /BaseFont ${name} /Encoding /Identity-H /DescendantFonts [${first + 1} 0 R] /ToUnicode ${first + 2} 0 R >>`,
      `<< /Type /Font /Subtype /CIDFontType2 /BaseFont ${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${first + 3} 0 R /DW 600 /CIDToGIDMap /Identity >>`,
      `<< /Length ${cmap.length} >>\nstream\n${cmap}\nendstream`,
      `<< /Type /FontDescriptor /FontName ${name} /Flags 33 /FontBBox [-616 -389 1800 1229] /ItalicAngle 0 /Ascent 1069 /Descent -293 /CapHeight 714 /StemV 80 /FontFile2 ${first + 4} 0 R >>`,
      `<< /Filter /FlateDecode /Length1 ${noto.length} /Length ${data.length} >>\nstream\n${data}\nendstream`
    ];
  }
}
