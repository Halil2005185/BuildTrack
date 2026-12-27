export interface Plan {
  id: string;
  name: string;
  size: number;   // bytes
  uploaded_by_name: string | null;
  created_at: string;
}
