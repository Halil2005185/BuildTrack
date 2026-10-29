-- دالة تضع وقت التعديل الحالي
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_projects_updated   BEFORE UPDATE ON projects   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_cost_items_updated BEFORE UPDATE ON cost_items FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_stages_updated     BEFORE UPDATE ON stages     FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_reports_updated    BEFORE UPDATE ON reports    FOR EACH ROW EXECUTE FUNCTION set_updated_at();