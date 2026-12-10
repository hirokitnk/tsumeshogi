import type { Problem } from './game';
import ply1 from '../../assets/problems/ply1.json';
import ply3 from '../../assets/problems/ply3.json';
import ply5 from '../../assets/problems/ply5.json';
import ply7 from '../../assets/problems/ply7.json';

export const PLIES = [1, 3, 5, 7] as const;
export type Ply = (typeof PLIES)[number];

export const PROBLEMS: Record<Ply, Problem[]> = { 1: ply1, 3: ply3, 5: ply5, 7: ply7 };
