-- Keep the exact Task ID text for each saved entry, including leading zeros.
-- Drafts may contain incomplete or invalid IDs; finalized rows may not.
CREATE OR REPLACE FUNCTION timesheet_entry_array(payload jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE decoded jsonb;
BEGIN
  decoded := CASE WHEN jsonb_typeof(payload) = 'string' THEN (payload #>> '{}')::jsonb ELSE payload END;
  RETURN CASE WHEN jsonb_typeof(decoded) = 'object' THEN decoded->'entries' ELSE decoded END;
END;
$$;

CREATE OR REPLACE FUNCTION timesheet_task_id_valid(value text)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT btrim(coalesce(value, '')) ~ '^(?:[0-9]+(/[0-9]+)?|CR_[0-9]+)$';
$$;

CREATE OR REPLACE FUNCTION timesheet_final_task_ids_valid(payload jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE item jsonb;
DECLARE items jsonb;
BEGIN
  items := timesheet_entry_array(payload);
  IF jsonb_typeof(items) <> 'array' THEN RETURN false; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP
    IF coalesce(item->>'absenceMarking', '') <> '' THEN CONTINUE; END IF;
    IF coalesce((item->>'hasUnresolvedAllocation')::boolean, false) THEN RETURN false; END IF;
    IF NOT timesheet_task_id_valid(item->>'taskId') THEN RETURN false; END IF;
  END LOOP;
  RETURN true;
END;
$$;

ALTER TABLE timesheet_drafts
  ADD CONSTRAINT timesheet_final_task_ids_valid_check
  CHECK (status = 'draft' OR timesheet_final_task_ids_valid(entries)) NOT VALID;

CREATE TABLE timesheet_draft_task_ids (
  draft_id uuid NOT NULL REFERENCES timesheet_drafts(id) ON DELETE CASCADE,
  entry_index integer NOT NULL CHECK (entry_index >= 0),
  task_id text NOT NULL,
  PRIMARY KEY (draft_id, entry_index)
);

ALTER TABLE timesheet_draft_task_ids ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read own timesheet task ids" ON timesheet_draft_task_ids
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM timesheet_drafts d WHERE d.id = draft_id AND d.user_id = auth.uid()
  ));
GRANT SELECT ON timesheet_draft_task_ids TO authenticated;

CREATE OR REPLACE FUNCTION sync_timesheet_draft_task_ids()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE items jsonb;
BEGIN
  DELETE FROM timesheet_draft_task_ids WHERE draft_id = NEW.id;
  items := timesheet_entry_array(NEW.entries);
  IF jsonb_typeof(items) = 'array' THEN
    INSERT INTO timesheet_draft_task_ids (draft_id, entry_index, task_id)
    SELECT NEW.id, ordinality::integer - 1, coalesce(item->>'taskId', '')
    FROM jsonb_array_elements(items) WITH ORDINALITY AS entries(item, ordinality);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER sync_timesheet_draft_task_ids_trigger
  AFTER INSERT OR UPDATE OF entries ON timesheet_drafts
  FOR EACH ROW EXECUTE FUNCTION sync_timesheet_draft_task_ids();

-- Backfill exact values without changing historical draft payloads.
INSERT INTO timesheet_draft_task_ids (draft_id, entry_index, task_id)
SELECT d.id, ordinality::integer - 1, coalesce(item->>'taskId', '')
FROM timesheet_drafts d
CROSS JOIN LATERAL jsonb_array_elements(timesheet_entry_array(d.entries)) WITH ORDINALITY AS entries(item, ordinality)
ON CONFLICT (draft_id, entry_index) DO NOTHING;
