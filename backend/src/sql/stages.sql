-- أنواع المراحل الإحدى عشرة
CREATE TYPE stage_type AS ENUM (
    'CARPENTRY',   
    'STEEL',       
    'CONCRETE',    
    'WALLS',       
    'FRAMES',      
    'ELECTRICAL',  
    'WATER',       
    'PLASTER',     
    'FLOORING',    
    'CEILINGS',    
    'FACADES'      
);

CREATE TABLE stages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    type stage_type NOT NULL,
    stage_order SMALLINT NOT NULL CHECK (stage_order BETWEEN 1 AND 11),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT stage_dates_valid CHECK (end_date >= start_date),
    CONSTRAINT unique_stage_per_type UNIQUE (project_id, type),
    CONSTRAINT unique_stage_order UNIQUE (project_id, stage_order)
);

CREATE INDEX idx_stages_project ON stages (project_id);

SELECT unnest(enum_range(NULL::stage_type));

SELECT * FROM stages;

CREATE TABLE stage_floors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    stage_id UUID NOT NULL REFERENCES stages (id) ON DELETE CASCADE,
    floor_number INTEGER NOT NULL CHECK (floor_number > 0),
    is_done BOOLEAN NOT NULL DEFAULT FALSE,
    done_at TIMESTAMPTZ,
    done_by UUID REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT unique_floor_per_stage UNIQUE (stage_id, floor_number),
    CONSTRAINT done_at_matches CHECK (
        (
            is_done = TRUE
            AND done_at IS NOT NULL
        )
        OR (
            is_done = FALSE
            AND done_at IS NULL
        )
    )
)

SELECT * FROM stage_floors;