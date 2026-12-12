import { useId } from 'react';
import type { ProjectKind } from './model';

// Original project jackets. The seed controls the location of each ridge and tree.
// No photograph, user text, font or remote asset is needed for the offline fallback.
const papers = {
  series: ['#284d5e', '#a4b9b6', '#f3c9a0', '#fef1cb', '#406672', '#1b3949', '#102637'],
  film: ['#46283c', '#d07154', '#edbe88', '#fff0bd', '#993e33', '#532a34', '#231f32'],
  documentary: ['#365957', '#9db497', '#e6d6a5', '#ffedcf', '#536e5b', '#2f504c', '#172f34'],
  commercial: ['#383b60', '#b48189', '#ffbd83', '#ffefd7', '#845269', '#463e60', '#22223b'],
  stage: ['#57243a', '#c45656', '#de9468', '#ffe1a5', '#80374a', '#572139', '#301933'],
  creator: ['#42515e', '#9cadaf', '#eed2ac', '#fff1cd', '#62717a', '#34475c', '#192636']
} as const;

function tree(i: number, x: number, y: number, h: number) {
  return <path key={i} transform={`translate(${x} ${y}) scale(${h / 100})`} d="M-2 6h5L4-8l17 3-9-9 5 1-9-12 10 2-8-9 5-1-9-15 7 3-7-12 4 1-5-15 3 2-8-31-7 32 3-3-6 19 5-5-9 15 7-4-10 17 7-3-10 12 9-3L-21-8l8-2-6 8 16-6z" />;
}

export function Cover({ kind = 'series', seed = '', small = false }: {kind?: ProjectKind; seed?: string; small?: boolean}) {
  const id = useId().replace(/[^a-z0-9]/gi, '');
  const [sky, cloud, horizon, light, coast, hill, ink] = papers[kind];
  const phase = Array.from(seed).reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const wave = (i: number) => Math.abs(Math.sin((i + phase) * 15.277) * 1723.43) % 1;
  const ridge = (layer: number) => Array.from({ length: 101 }, (_, i) => {
    const y = 191 + layer * 22 - Math.cos(i * .18 + phase + layer) * 18 - Math.sin(i * .07 + layer) * 26 - wave(i + layer) * 8;
    return `${12 * i},${Math.round(y)}`;
  }).join(' ');
  const url = (key: string) => `url(#${id}${key})`;
  return <svg aria-hidden="true" className="cover-art" viewBox={small ? '520 0 680 360' : '0 0 1200 360'} preserveAspectRatio="xMaxYMid slice" focusable="false">
    <defs>
      <linearGradient id={id+'sky'} x2="0" y2="1">
        <stop stopColor={sky}/><stop offset=".35" stopColor={cloud}/><stop offset=".65" stopColor={horizon}/><stop offset="1" stopColor={coast}/>
      </linearGradient>
      <linearGradient id={id+'bay'} x2="0" y2="1"><stop stopColor={cloud}/><stop offset="1" stopColor={coast}/></linearGradient>
      <linearGradient id={id+'shade'}>
        <stop stopColor={ink}/><stop offset=".27" stopColor={ink} stopOpacity=".88"/><stop offset=".64" stopColor={ink} stopOpacity="0"/>
      </linearGradient>
      {!small && <filter id={id+'grain'}><feTurbulence type="fractalNoise" baseFrequency=".79" numOctaves="3" stitchTiles="stitch"/></filter>}
    </defs>
    <path fill={url('sky')} d="M0 0h1200v360H0z"/>
    <circle cx="848" cy="146" r="65" fill={light} />
    <g fill={light} opacity=".39">
      <path d="M530 95l103-10 28 2 80-4-24 5 73 3-97 4zm367 32 76-7 32 3 63 5-104 1zm-39 15 32-3 83 2-44 2z"/>
      <path d="M715 157l42-9 56 6-43 1zm253-92 127-4 18-8 87 5v8z"/>
    </g>
    {[0,1,2].map(i => <polygon key={i} points={`0,266 ${ridge(i)} 1200,266`} fill={coast} opacity={.32 + i * .19}/>)}
    <path d="M0 238h1200v122H0z" fill={url('bay')}/>
    <g fill={light}>
      {Array.from({length: small ? 26 : 112}, (_,i) => <rect key={i} x={580 + (i * 173) % 579} y={238 + wave(i) * 103} width={wave(i+6)*62} height={i%4===0?1.4:.75} opacity={wave(i+9)*.55}/>)}
      {Array.from({length: 25}, (_,i) => <rect key={i} x={793 + wave(i)*48} y={239 + i*3.8} width={wave(i+2)*75} height="1.8" opacity={.75-i*.024}/>)}
    </g>
    <g fill={hill}>
      <path d="M0 78L230 91 379 155 517 183 652 227 679 246 720 254 590 258H0zM1200 196l-103 9-78 29-38 9-40 18 259 1z"/>
      {Array.from({length:60},(_,i) => tree(i,432+4*i,167+i*1.35,15+wave(i)*36))}</g>
    <g fill={ink}>
      <path d="M0 56L348 127 443 186 500 205 542 237 598 258 607 272 732 311 783 357 819 360H0zm1200 130-56 33-70 13-41 17-30 26-61 16-20 19-47 15-52 35h377z"/>
      {Array.from({length:50},(_,i) => tree(i,376+4.7*i,131+i*3.04,58+wave(i)*111-i*1.1))}
      {Array.from({length:22},(_,i) => tree(i,1113+4.3*i,222-i*.93,15+wave(i)*51+i*3.3))}
      <path d="M688 116q11-3 17 3 5-8 18-9-12 4-17 13-7-6-18-7m41-19q9-2 13 4 6-6 13-5-11 4-13 9-5-6-13-8m-29 46q6-1 11 2 3-5 10-5-5 2-10 9z"/>
    </g>
    {kind === 'series' ? <g>
      <path fill={light} d="M1022 239l9-105h20l10 100z"/><path fill={hill} d="M1044 135h7l10 99-16 4z"/>
      <path fill={ink} d="M1020 240l5-13h33l5 9zm8-95-5-12h36l-5 12zm-1-30 14-11 14 11zm2 0h24v18h-24zm11-22h2v15h-2z"/>
      <path fill={light} d="M1032 118h18v12h-18z"/><path fill={ink} d="M1037 117h2v14h-2zm-3 44h3v8h-3zm0 36h3v8h-3z"/>
      <path stroke={ink} fill="none" d="M1023 135v-10h36v10m-34-9v9m32-9v9"/>
      <path fill={light} d="M1060 211h41v19l-41 7z"/><path fill={ink} d="M1052 212l17-16h25l12 16zm13 7h5v6h-5zm14 0h6v10h-6z"/>
      <path fill={ink} d="M731 274h44l-7 6h-31zm14-6h12v6h-12zm4-13h1v16h-1z"/>
    </g> : <g fill={ink}>
      {kind==='documentary' || kind==='film' ? Array.from({length:28},(_,i) => tree(i,957+9*i,303-i*3.7,53+wave(i)*115)) :
        <path d="M958 299v-71h18v-70h31v105h6V128h14v-26h3v26h10v114h12v-66h29v34h27v44z"/>}
    </g>}
    {!small && <><path fill={url('shade')} d="M0 0h1200v360H0z"/><path d="M0 0h1200v360H0z" filter={url('grain')} opacity=".13"/></>}
  </svg>;
}
