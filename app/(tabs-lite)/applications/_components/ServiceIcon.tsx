import React from 'react'
import { View } from 'react-native'
import Svg, { Circle, G, Path, Rect } from 'react-native-svg'

// Green-themed (same as the rest of the app), flat service icons drawn with SVG (no image files), each on a soft tinted tile.
// Keyed by the service title used on the Applications page.

type Art = { tile: string; glyph: React.ReactNode }

const ART: Record<string, Art> = {
  'Leave Application': {
    tile: '#e8f3ec',
    glyph: (
      <G>
        <Rect x="7" y="10" width="34" height="31" rx="6" fill="#ffffff" stroke="#2e8b57" strokeWidth="2.5" />
        <Path d="M7 17a6 6 0 0 1 6-6h22a6 6 0 0 1 6 6v4H7z" fill="#2e8b57" />
        <Rect x="14" y="5" width="4" height="10" rx="2" fill="#166534" />
        <Rect x="30" y="5" width="4" height="10" rx="2" fill="#166534" />
        <Circle cx="16" cy="28" r="2.4" fill="#5fb98a" />
        <Circle cx="24" cy="28" r="2.4" fill="#14532d" />
        <Circle cx="32" cy="28" r="2.4" fill="#1f6b3f" />
        <Circle cx="16" cy="35" r="2.4" fill="#14532d" />
        <Circle cx="24" cy="35" r="2.4" fill="#5fb98a" />
      </G>
    ),
  },
  'Edit Punch': {
    tile: '#e8f3ec',
    glyph: (
      <G>
        <Rect x="8" y="6" width="28" height="36" rx="5" fill="#ffffff" stroke="#5fb98a" strokeWidth="2.5" />
        <Rect x="14" y="14" width="16" height="3" rx="1.5" fill="#9bd3b4" />
        <Rect x="14" y="21" width="12" height="3" rx="1.5" fill="#bfe0cc" />
        <Rect x="14" y="28" width="8" height="3" rx="1.5" fill="#d9eee2" />
        <Path d="M38 18l6 6-14 14-7 1 1-7z" fill="#1f6b3f" />
        <Path d="M38 18l6 6-3 3-6-6z" fill="#5fb98a" />
        <Path d="M24 32l-1 7 7-1z" fill="#d9eee2" />
      </G>
    ),
  },
  'Shift Change': {
    tile: '#e8f3ec',
    glyph: (
      <G>
        <Circle cx="24" cy="24" r="17" fill="#ffffff" stroke="#166534" strokeWidth="3" />
        <Path d="M24 13v11l7 4" stroke="#166534" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M36 8l6 3-5 5z" fill="#5fb98a" />
        <Path d="M12 40l-6-3 5-5z" fill="#14532d" />
      </G>
    ),
  },
  'Out Duty': {
    tile: '#e8f3ec',
    glyph: (
      <G>
        <Path d="M6 36l9-4 9 4 9-4 9 4V14l-9-4-9 4-9-4-9 4z" fill="#d9eee2" />
        <Path d="M15 32V10M24 36V14M33 32V10" stroke="#bfe0cc" strokeWidth="2" />
        <Path d="M24 6a9 9 0 0 0-9 9c0 7 9 18 9 18s9-11 9-18a9 9 0 0 0-9-9z" fill="#1f6b3f" />
        <Circle cx="24" cy="15" r="3.6" fill="#ffffff" />
      </G>
    ),
  },
  'OT Apply': {
    tile: '#e8f3ec',
    glyph: (
      <G>
        <Rect x="6" y="15" width="36" height="25" rx="5" fill="#1f6b3f" />
        <Path d="M17 15v-3a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3" stroke="#14532d" strokeWidth="3" fill="none" />
        <Rect x="6" y="24" width="36" height="3" fill="#14532d" opacity="0.35" />
        <Rect x="20" y="22" width="8" height="7" rx="2" fill="#bfe0cc" />
        <Circle cx="38" cy="38" r="8" fill="#ffffff" stroke="#2e8b57" strokeWidth="2.5" />
        <Path d="M38 33v5l3 2" stroke="#2e8b57" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      </G>
    ),
  },
  'Work From Home': {
    tile: '#e8f3ec',
    glyph: (
      <G>
        <Path d="M8 23L24 8l16 15z" fill="#1f6b3f" />
        <Rect x="11" y="22" width="26" height="19" rx="2" fill="#d9eee2" />
        <Rect x="20" y="29" width="8" height="12" rx="1.5" fill="#2e8b57" />
        <Rect x="13" y="26" width="5" height="5" rx="1" fill="#ffffff" />
        <Rect x="30" y="26" width="5" height="5" rx="1" fill="#ffffff" />
        <Rect x="31" y="9" width="4" height="8" rx="1" fill="#14532d" />
      </G>
    ),
  },
  'Punch Apply': {
    tile: '#e8f3ec',
    glyph: (
      <G>
        <Path d="M12 20a12 12 0 0 1 24 0" stroke="#2e8b57" strokeWidth="3" strokeLinecap="round" fill="none" />
        <Path d="M16 38c-2-5-2-9-2-13a10 10 0 0 1 20 0c0 4 0 8 2 13" stroke="#166534" strokeWidth="3" strokeLinecap="round" fill="none" />
        <Path d="M20 40c-1.5-4-1.5-8-1.500-12a5.500 5.500 0 0 1 11 0c0 4 0 8 1.500 12" stroke="#5fb98a" strokeWidth="3" strokeLinecap="round" fill="none" />
        <Path d="M24 28v11" stroke="#5fb98a" strokeWidth="3" strokeLinecap="round" />
      </G>
    ),
  },
  Encashment: {
    tile: '#e8f3ec',
    glyph: (
      <G>
        <Rect x="5" y="12" width="38" height="24" rx="4" fill="#1f6b3f" />
        <Rect x="9" y="16" width="30" height="16" rx="2" fill="none" stroke="#d9eee2" strokeWidth="1.5" />
        <Circle cx="24" cy="24" r="7" fill="#bfe0cc" stroke="#166534" strokeWidth="2" />
        <Path d="M24 20v8M21.500 22.500h4a1.500 1.500 0 0 1 0 3h-3a1.500 1.500 0 0 0 0 3h4" stroke="#14532d" strokeWidth="1.600" strokeLinecap="round" fill="none" />
        <Circle cx="12" cy="24" r="1.800" fill="#d9eee2" />
        <Circle cx="36" cy="24" r="1.800" fill="#d9eee2" />
      </G>
    ),
  },
  'Comp Off': {
    tile: '#e8f3ec',
    glyph: (
      <G>
        <Circle cx="24" cy="24" r="18" fill="#1f6b3f" />
        <Path d="M13 20h18l-5-5M35 28H17l5 5" stroke="#ffffff" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Circle cx="38" cy="10" r="5" fill="#5fb98a" />
        <Path d="M38 7.500v5M35.500 10h5" stroke="#ffffff" strokeWidth="1.800" strokeLinecap="round" />
      </G>
    ),
  },
}

const FALLBACK: Art = {
  tile: '#e8f3ec',
  glyph: <Circle cx="24" cy="24" r="14" fill="#1f6b3f" />,
}

export default function ServiceIcon({ name, size = 48 }: { name: string; size?: number }) {
  const art = ART[name] ?? FALLBACK
  return (
    <View
      style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: art.tile, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={size * 0.72} height={size * 0.72} viewBox="0 0 48 48">{art.glyph}</Svg>
    </View>
  )
}
