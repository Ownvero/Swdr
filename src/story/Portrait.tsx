import { HStack } from '@astryxdesign/core/HStack';
import { useState } from 'react';
import type { Project } from '../model';
import { selectedPortrait } from './casting';
import type { PortraitSource } from './casting';
import type { Character } from './series-model';

/** Deterministic artwork. The opaque record id picks the palette and cut-paper shapes, never the name. */
function PortraitArt({ seed }: { seed: string }) {
  let hash = 2166136261;
  for (const ch of seed) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  function pick(count: number) {
    hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
    return (hash >>> 0) % count;
  }
  const hue = [197, 16, 37, 152, 343, 229, 179, 286][pick(8)];
  const light = [52, 62, 71, 77, 82][pick(5)];
  const skin = 'hsl(' + (15 + pick(14)) + ' 54% ' + light + '%)';
  const shade = 'hsl(12 38% ' + (light - 17) + '%)';
  const backdrop = 'hsl(' + hue + ' 33% 61%)';
  const coat = 'hsl(' + hue + ' 36% 26%)';
  const ink = 'hsl(220 27% 14%)';
  const hair = [ink, 'hsl(13 36% 25%)', 'hsl(31 33% 37%)', 'hsl(21 53% 29%)', 'hsl(33 33% 78%)'][pick(5)];
  const hairline = pick(6);
  const long = hairline === 0 || hairline === 2;
  const jaw = 126 + pick(16);
  const glasses = pick(4) === 1;
  const turn = pick(2);
  const curl = pick(2);
  const costume = pick(3);
  const beard = !long && pick(4) === 1;
  const lightInk = 'hsl(39 68% 89%)';
  const haircuts = [
    'M53 112 Q40 5 131 25 Q181 28 175 102 Q149 93 132 53 Q114 80 64 92Z',
    'M56 110 Q40 65 66 42 Q91 19 156 26 Q186 31 168 57 Q126 72 88 61 L83 87 L75 101Z',
    'M43 127 Q31 34 92 29 Q156 9 179 89 Q139 84 116 65 Q112 89 82 92 L79 121Z',
    'M54 109 Q31 98 47 73 Q32 47 65 42 Q63 10 98 25 Q115 3 131 20 Q166 7 166 40 Q199 49 174 72 Q145 85 126 63 Q105 81 88 71 L78 106Z',
    'M57 113 Q24 23 109 26 Q162 21 167 65 Q113 28 90 79 L77 105Z',
    'M57 109 Q47 75 69 49 L135 35 Q163 33 175 64 L157 75 L98 65 L88 98 L77 112Z'
  ];
  return <svg viewBox="0 0 240 240" width="100%" height="100%" aria-hidden="true" style={{ display: 'block' }}>
    <rect width="240" height="240" fill={backdrop} />
    <g transform={turn ? 'translate(240 0) scale(-1 1)' : undefined}>
      <circle cx="157" cy="91" r="79" fill={lightInk} opacity=".35" />
      <path d="M0 16 L173 240 H0Z" fill={coat} opacity=".16" />
      {long && <path d="M60 78 C45 146 20 160 48 198 H188 Q214 166 164 79Z" fill={hair} />}
      {hairline === 2 && <circle cx="68" cy="55" r="33" fill={hair} />}
      <path d="M87 125 L80 175 L39 201 L115 232 L173 189 L144 173 L138 133Z" fill={skin} />
      <path d="M88 118 L81 173 L113 193 L143 165 L139 132Z" fill={shade} />
      <path d="M76 66 Q123 16 163 65 L166 113 L173 124 L163 130 Q155 162 141 168 Q118 169 92 148 L78 132 Q55 132 60 104 Q65 92 78 100Z" fill={skin} />
      <path d={'M77 78 L131 58 L107 100 L96 127 L' + jaw + ' 166 L88 148 L74 132 Q55 132 60 104 L77 101Z'} fill={shade} />
      <path d={haircuts[hairline]} fill={hair} />
      {curl === 1 && <path d="M112 46 Q153 70 135 88 Q163 71 151 54Z" fill={hair} />}
      <path d="M99 97 Q115 85 131 95 L128 99 L106 96Z M146 96 Q154 86 165 96 L157 94 L147 99Z" fill={ink} />
      <path d="M106 107 L118 102 L129 107Z M148 106 L157 102 L163 106Z" fill={lightInk} />
      <path d="M105 106 Q119 99 128 106 M148 106 Q155 100 163 105" fill="none" stroke={ink} strokeWidth="2" />
      <circle cx="121" cy="106" r="3" fill={ink} /><circle cx="157" cy="105" r="2.7" fill={ink} />
      <path d="M143 102 L138 129 L149 125Z" fill={shade} />
      {beard && <path d="M85 112 L109 135 L137 128 L164 135 L155 163 L132 179 L92 150Z" fill={hair} opacity=".84" />}
      <path d={pick(2) ? 'M119 139 L145 141 L153 137 L145 145 L133 145Z' : 'M122 143 L140 138 L151 142 L141 145Z'} fill="hsl(5 39% 34%)" />
      {glasses && <g fill="none" stroke={ink} strokeWidth="2.8">
        <ellipse cx="116" cy="108" rx="18" ry="14" /><ellipse cx="158" cy="107" rx="14" ry="13" />
        <path d="M134 106 L144 106 M98 104 L72 99" />
      </g>}
      {long && <circle cx="71" cy="128" r="4.8" fill={lightInk} />}
      <path d="M0 240 Q9 193 82 170 L121 205 L145 171 Q213 190 228 240Z" fill={coat} />
      {costume === 0 ? <>
        <path d="M68 177 L80 151 L127 205 L142 161 L172 185 L142 240 L98 240Z" fill={ink} />
        <path d="M81 167 L53 191 L77 196 L61 204 L110 240Z M152 171 L185 193 L169 200 L182 207 L142 240Z" fill={lightInk} opacity=".23" />
      </> : costume === 1 ? <>
        <path d="M48 186 Q67 169 77 161 Q119 218 148 163 L178 181 Q116 244 48 186" fill={lightInk} />
        <path d="M2 236 L210 217 L219 228 L0 248Z" fill={lightInk} opacity=".58" />
      </> : <>
        <path d="M70 166 Q126 190 152 168 L158 202 L137 240 L96 240 L66 204Z" fill={ink} />
        <path d="M65 160 Q112 184 153 168 L164 181 Q110 207 65 177Z" fill={coat} />
      </>}
    </g>
  </svg>;
}

type AvatarSize = 'xsm' | 'sm' | 'md' | 'lg' | 'xl' | number | 'fill';

export function CharacterAvatar({ project, character, size = 40, shape = 'circle', decorative, highlighted }: {
  project: Project;
  character: Pick<Character, 'name' | 'id' | 'avatarDesign'> & PortraitSource;
  size?: AvatarSize;
  shape?: 'circle' | 'rounded' | 'square';
  decorative?: boolean;
  highlighted?: boolean;
}) {
  const width = typeof size === 'number' ? size : { xsm: 24, sm: 32, md: 40, lg: 48, xl: 64, fill: '100%' }[size];
  const photo = selectedPortrait(project, character);
  const [failed, setFailed] = useState<string>();
  const crop = photo?.portrait?.crop;
  const position = crop ? crop.x + '% ' + crop.y + '%' : '50% 50%';
  return <HStack as="span" role="img" aria-label={character.name} aria-hidden={decorative || undefined}
    style={{
      display: 'inline-flex', flexShrink: 0, width, aspectRatio: '1', overflow: 'hidden',
      borderRadius: shape === 'square' ? 0 : shape === 'circle' ? 'var(--radius-full)' : 'var(--radius-container)',
      boxShadow: highlighted
        ? '0 0 0 var(--spacing-0-5, .125rem) var(--color-background-surface), 0 0 0 var(--spacing-1) var(--color-accent), var(--shadow-med)'
        : undefined
    }}>
    {photo && failed !== photo.url ? <img onError={() => setFailed(photo.url)} src={photo.url} alt="" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover',
      objectPosition: position, transformOrigin: position, transform: 'scale(' + (crop?.zoom ?? 1) + ')' }} />
      : <PortraitArt seed={character.avatarDesign ? 'poster' + character.avatarDesign : character.id} />}
  </HStack>;
}
