/** The AI messages of a company, as its admin sees them. */
export interface AiBalance {
  bought: number;
  used: number;
  left: number;
  /** 20% or less of the last package is left. */
  low: boolean;
}

/** Only for the platform admin. USD. */
export interface AiAccounting extends AiBalance {
  paid: number;
  cost: number;   // estimated
}

export interface AiPackage {
  id: string;
  messages: number;
  price: number;
  created_at: string;
}
