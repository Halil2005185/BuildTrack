export interface Project {
    id: string;
    name: string;
    location: string;
    client: string;
    floors: number;          // all floor levels of all buildings, basements included
    buildings: number;       // how many buildings the site has
    start_date: string;      
    end_date: string;
    contingency: number;
    time_zone: string;       // "Europe/Istanbul": the clock of the site
    archived_at: Date | null;
    currency: string;        // of the company
    company_id: string;
    owner_id: string | null;
    created_by: string | null;   // null if that account was deleted
    created_at: Date;
    updated_at: Date;
    estimated_cost: number;  
    budget: number;          
    spent: number;           
    progress: number;        
}

export interface NewStage {
    type: string | null;
    nameEn: string;
    nameAr: string;
    isMain: boolean;
    order: number;
    startDate: string;
    endDate: string;
}