-- Translate the applied Spanish contract to English names and values.
-- Historical migration 20261219000000_contrato.sql stays immutable.

begin;

alter table zonas rename to zones;
alter table inventario rename to inventory;
alter table necesidades rename to requirements;
alter table movimientos rename to stock_movements;
alter table restricciones rename to constraints;
alter table avisos rename to field_reports;
alter table preguntas rename to questions;
alter table aprobaciones rename to approvals;
alter table eventos rename to events;
alter table auditoria rename to audit_log;

alter table zones rename column nombre to name;
alter table zones rename column tipo to type;
alter table zones rename column piso to floor;
alter table zones rename column poligono to polygon;
alter table zones rename column estado to status;

alter table inventory rename column unidad to unit;
alter table inventory rename column zona_id to zone_id;
alter table inventory rename column reservado to reserved;
alter table inventory rename column actualizado to updated_at;

alter table requirements rename column actividad to activity;
alter table requirements rename column descripcion to description;
alter table requirements rename column cantidad to quantity;
alter table requirements rename column fecha to date;
alter table requirements rename column zona_id to zone_id;

alter table stock_movements rename column zona_id to zone_id;
alter table stock_movements rename column cantidad to quantity;
alter table stock_movements rename column origen to origin;
alter table stock_movements rename column confirmado to confirmed;
alter table stock_movements rename column evidencia to evidence;
alter table stock_movements rename column creado to created_at;

alter table constraints rename column tipo to type;
alter table constraints rename column descripcion to description;
alter table constraints rename column zona_id to zone_id;
alter table constraints rename column actividad to activity;
alter table constraints rename column responsable to owner;
alter table constraints rename column fecha_requerida to required_on;
alter table constraints rename column estado to status;
alter table constraints rename column evidencia to evidence;
alter table constraints rename column creado to created_at;

alter table field_reports rename column que to what;
alter table field_reports rename column zona_id to zone_id;
alter table field_reports rename column peligro to danger;
alter table field_reports rename column medios to media;
alter table field_reports rename column rol to role;
alter table field_reports rename column estado to status;
alter table field_reports rename column creado to created_at;

alter table questions rename column agente to agent;
alter table questions rename column zona_id to zone_id;
alter table questions rename column texto to text;
alter table questions rename column opciones to options;
alter table questions rename column respuesta to answer;
alter table questions rename column caso_id to case_id;
alter table questions rename column creado to created_at;
alter table questions rename column respondido to answered_at;

alter table approvals rename column caso_id to case_id;
alter table approvals rename column resumen to summary;
alter table approvals rename column propuesta to proposal;
alter table approvals rename column nota to note;
alter table approvals rename column creado to created_at;
alter table approvals rename column decidido to decided_at;

alter table events rename column tipo to type;
alter table events rename column datos to data;
alter table events rename column caso_id to case_id;
alter table events rename column creado to created_at;

alter table audit_log rename column agente to agent;
alter table audit_log rename column caso_id to case_id;
alter table audit_log rename column accion to action;
alter table audit_log rename column datos to data;
alter table audit_log rename column porque to because;
alter table audit_log rename column creado to created_at;

alter table zones drop constraint if exists zonas_tipo_check;
alter table zones drop constraint if exists zonas_estado_check;
alter table stock_movements drop constraint if exists movimientos_origen_check;
alter table constraints drop constraint if exists restricciones_estado_check;
alter table field_reports drop constraint if exists avisos_estado_check;
alter table approvals drop constraint if exists aprobaciones_decision_check;

update zones set type = case type
  when 'acopio' then 'stockpile'
  when 'bodega' then 'warehouse'
  when 'frente' then 'front'
  when 'piso' then 'floor'
  when 'faena' then 'work'
  else type
end;
update zones set status = case status
  when 'verde' then 'green'
  when 'amarillo' then 'yellow'
  when 'rojo' then 'red'
  else status
end;
update stock_movements set origin = case origin
  when 'guia' then 'delivery_note'
  when 'vale' then 'voucher'
  when 'camara' then 'camera'
  else origin
end;
update constraints set status = case status
  when 'abierta' then 'open'
  when 'en_riesgo' then 'at_risk'
  when 'liberada' then 'released'
  else status
end;
update field_reports set status = case status
  when 'abierto' then 'open'
  when 'contenido' then 'contained'
  when 'cerrado' then 'closed'
  else status
end;
update approvals set decision = case decision
  when 'aprobada' then 'approved'
  when 'corregida' then 'corrected'
  when 'rechazada' then 'rejected'
  else decision
end;

alter table zones alter column status set default 'green';
alter table constraints alter column status set default 'open';
alter table field_reports alter column status set default 'open';

alter table zones add constraint zones_type_check check (type in ('stockpile','warehouse','front','floor','work'));
alter table zones add constraint zones_status_check check (status in ('green','yellow','red'));
alter table stock_movements add constraint stock_movements_origin_check check (origin in ('delivery_note','voucher','qr','camera','manual'));
alter table constraints add constraint constraints_status_check check (status in ('open','at_risk','released'));
alter table field_reports add constraint field_reports_status_check check (status in ('open','contained','closed'));
alter table approvals add constraint approvals_decision_check check (decision in ('approved','corrected','rejected'));

drop policy if exists "mapa lee zonas" on zones;
drop policy if exists "mapa lee inventario" on inventory;
drop policy if exists "mapa lee restricciones" on constraints;
drop policy if exists "mapa lee avisos" on field_reports;
drop policy if exists "mapa lee preguntas" on questions;
drop policy if exists "mapa lee aprobaciones" on approvals;

create policy "map reads zones" on zones for select to anon using (true);
create policy "map reads inventory" on inventory for select to anon using (true);
create policy "map reads constraints" on constraints for select to anon using (true);
create policy "map reads field reports" on field_reports for select to anon using (true);
create policy "map reads questions" on questions for select to anon using (true);
create policy "map reads approvals" on approvals for select to anon using (true);

commit;
