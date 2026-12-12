// Lo que devuelve bjjsim/web_api.py, en TypeScript.

export type RivalStyle = "equilibrado" | "presiona" | "defensivo";
export type Side = "mine" | "theirs" | "neutral";

export interface PositionInfo {
  id: string;
  label: string;
  side: Side;
}

export interface Info {
  version: string;
  positions: PositionInfo[];
  rival_styles: RivalStyle[];
  levels: Record<string, number>;
  techniques: number;
}

export interface Edge {
  from: string;
  to: string;
  move_id: string;
  kind: "success" | "fail";
}

export interface MoveOption {
  id: string;
  name: string;
  prob: number;
  gain: string;
  is_submission: boolean;
  in_register: boolean;
  level: string | null;
  tipo: string[];
  to: string | null;
  fail_to: string | null;
  value: number;
}

export interface LogEntry {
  turn: number;
  position: string;
  position_label: string;
  move_id: string;
  move_name: string;
  prob: number;
  roll: number;
  success: boolean;
  result: string;
  score: string;
  lesson: string;
}

export interface MatchState {
  seed: number;
  rival_style: RivalStyle;
  turns: number;
  turn: number;
  position: string;
  position_label: string;
  my_points: number;
  rival_points: number;
  my_adv: number;
  rival_adv: number;
  over: boolean;
  finished_by: "mi_sumision" | "su_sumision" | null;
  winner: string | null;
  options: MoveOption[];
  log: LogEntry[];
  path: string[];
  suggestions: string[];
}

export interface PlayResult {
  entry: LogEntry;
  state: MatchState;
}
