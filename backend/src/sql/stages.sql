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
    building_id UUID REFERENCES buildings (id) ON DELETE CASCADE,   -- NULL for a site stage
    type stage_type,                          -- set for the 11 default stages, NULL for custom ones
    name_en VARCHAR(100) NOT NULL,
    name_ar VARCHAR(100) NOT NULL DEFAULT '',
    is_main BOOLEAN NOT NULL DEFAULT FALSE,     -- structure stage: finished in order, floor by floor
    is_site BOOLEAN NOT NULL DEFAULT FALSE,     -- whole-site work (roads, fences): one checkbox, no floors
    stage_order SMALLINT NOT NULL CHECK (stage_order >= 1),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT stage_dates_valid CHECK (end_date >= start_date),
    CONSTRAINT stage_place_check CHECK (is_site = (building_id IS NULL)),
    CONSTRAINT unique_stage_per_type UNIQUE (building_id, type),
    -- order numbers are counted per building (and separately for the site stages)
    CONSTRAINT unique_stage_order UNIQUE NULLS NOT DISTINCT (project_id, building_id, stage_order) DEFERRABLE INITIALLY IMMEDIATE
);

CREATE INDEX idx_stages_project ON stages (project_id);
CREATE INDEX idx_stages_building ON stages (building_id);

SELECT unnest(enum_range(NULL::stage_type));

SELECT * FROM stages;

CREATE TABLE stage_floors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    stage_id UUID NOT NULL REFERENCES stages (id) ON DELETE CASCADE,
    building_id UUID REFERENCES buildings (id) ON DELETE CASCADE,   -- NULL for the one row of a site stage
    floor_number INTEGER NOT NULL,                                  -- level: -1 = B1, 0 = Ground, 1, 2, ...
    is_done BOOLEAN NOT NULL DEFAULT FALSE,
    done_at TIMESTAMPTZ,
    done_by UUID REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT unique_floor_per_stage UNIQUE NULLS NOT DISTINCT (stage_id, building_id, floor_number),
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