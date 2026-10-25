import type { AlertRules } from '../../types/alert';

export interface AlertRepository {
  updateAlertRules(input: AlertRules): Promise<void>;
}
