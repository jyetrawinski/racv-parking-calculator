export interface RateBracket {
  label: string;
  member: number;
  public: number;
}

export interface Rates {
  brackets: RateBracket[];
  afterHours: {
    member: number;
    public: number;
  };
}

export type MemberType = 'member' | 'public' | 'inhouse';
export type CalcMode = 'hourly' | 'daily';
