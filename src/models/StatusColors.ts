
export interface StatusColors {
  [status: string]: RGB | undefined;
  available?: RGB;
  away?: RGB;
  busy?: RGB;
  donotdisturb?: RGB;
}

export interface RGB {
  red: number;
  green: number;
  blue: number;
}