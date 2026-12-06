export interface Employee {
  id: string;
  name: string;
  email: string;
  role: "EMPLOYEE";
  created_at: string;
}

export interface CreateEmployeeInput {
  name: string;
  email: string;
  password: string;
}
