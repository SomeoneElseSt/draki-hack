import Svg, { Circle, Rect } from 'react-native-svg';
import { colors } from '../../theme';

type Region = 'head' | 'neck' | 'chest' | 'abdomen' | 'pelvis' | 'arms' | 'upperLegs' | 'lowerLegs';

// First match wins, so specific words ("lower back") come before general ones ("back").
const REGION_KEYWORDS: [Region, string[]][] = [
  ['neck', ['throat', 'neck', 'tonsil']],
  ['head', ['head', 'migraine', 'eye', 'ear', 'nose', 'sinus', 'jaw', 'tooth', 'teeth', 'face', 'mouth', 'temple', 'scalp']],
  ['abdomen', ['lower back', 'stomach', 'abdom', 'belly', 'gut', 'nausea', 'bowel', 'kidney', 'liver']],
  ['chest', ['chest', 'heart', 'lung', 'breast', 'cough', 'rib', 'upper back', 'back']],
  ['pelvis', ['hip', 'pelvi', 'groin', 'bladder']],
  ['arms', ['shoulder', 'arm', 'elbow', 'wrist', 'hand', 'finger']],
  ['lowerLegs', ['knee', 'shin', 'calf', 'ankle', 'foot', 'feet', 'toe']],
  ['upperLegs', ['thigh', 'leg', 'hamstring', 'quad']],
];

export type Side = 'left' | 'right' | null;

export function sideFor(text: string): Side {
  const lower = text.toLowerCase();
  if (/\bleft\b/.test(lower)) return 'left';
  if (/\bright\b/.test(lower)) return 'right';
  return null;
}

export function regionFor(text: string): Region | null {
  const lower = text.toLowerCase();
  const match = REGION_KEYWORDS.find(([, words]) => words.some((word) => lower.includes(word)));
  return match ? match[0] : null;
}

type Props = { text?: string; texts?: string[]; size: number };

// Front-facing figure; every region the symptoms name is filled in the strong accent.
export function BodyMap({ text = '', texts, size }: Props) {
  const marks = (texts ?? [text]).map((entry) => ({ region: regionFor(entry), side: sideFor(entry) }));
  // The figure faces the viewer, so the person's left limb is drawn on the viewer's right.
  const fill = (part: Region, limbSide: Side = null) => {
    const marked = marks.some(({ region, side }) => region === part && (!side || !limbSide || side === limbSide));
    return marked ? colors.accentStrong : 'rgba(255,255,255,0.85)';
  };

  return (
    <Svg width={size} height={size} viewBox="-12 -2 64 84">
      <Circle cx={20} cy={8} r={6.5} fill={fill('head')} />
      <Rect x={17.5} y={14} width={5} height={4} rx={1.5} fill={fill('neck')} />
      <Rect x={11.5} y={18} width={17} height={12} rx={4} fill={fill('chest')} />
      <Rect x={12} y={30.5} width={16} height={10} rx={2} fill={fill('abdomen')} />
      <Rect x={12} y={41} width={16} height={6} rx={2.5} fill={fill('pelvis')} />
      <Rect x={5.5} y={18.5} width={5} height={24} rx={2.5} fill={fill('arms', 'right')} />
      <Rect x={29.5} y={18.5} width={5} height={24} rx={2.5} fill={fill('arms', 'left')} />
      <Rect x={12.5} y={47.5} width={6.5} height={13} rx={3} fill={fill('upperLegs', 'right')} />
      <Rect x={21} y={47.5} width={6.5} height={13} rx={3} fill={fill('upperLegs', 'left')} />
      <Rect x={12.5} y={61} width={6.5} height={17} rx={3} fill={fill('lowerLegs', 'right')} />
      <Rect x={21} y={61} width={6.5} height={17} rx={3} fill={fill('lowerLegs', 'left')} />
    </Svg>
  );
}
