export interface ButtonProps { variant?: 'primary' | 'secondary' | 'or'; block?: boolean; href?: string; disabled?: boolean; onClick?: () => void; children: React.ReactNode }
export interface AnswerProps { index: 1 | 2 | 3 | 4; state?: 'idle' | 'selected' | 'correct' | 'wrong'; onClick?: () => void; children: React.ReactNode }
export interface QuestionCardProps { category: string; difficulty?: 1 | 2 | 3; children: React.ReactNode }
export interface ChipProps { tone?: 'neutral' | 'or' | 'bleu' | 'outline'; icon?: 'flame'; children: React.ReactNode }
export interface SegmentBarProps { value: number; total?: number; height?: number; tone?: 'bleu' | 'or'; label?: string }
export interface OopsPanelProps { level?: number; title?: string; answer: string; xp?: number; cta?: string; onContinue?: () => void; children: React.ReactNode }
export interface MedalProps { title: string; description: string; locked?: boolean }
export interface SaxProps { level?: number; mood?: 'neutre' | 'joie' | 'pense' | 'encourage' | 'oups'; size?: number }
