-- Datos de demo · Obra A, Edificio Mirador Los Aromos (ficticio)
-- Corte del Gantt: 15-dic-2027. Ver ideas/recursos/ y ideas/plan-maestro.md §10.

insert into zonas (id, nombre, tipo, piso, poligono) values
  ('acopio-a', 'Acopio A · yeso-cartón', 'acopio', null, '[[2,-8],[10,-8],[10,-3],[2,-3]]'),
  ('acopio-b', 'Acopio B · fierro',      'acopio', null, '[[12,-8],[20,-8],[20,-3],[12,-3]]'),
  ('bodega',   'Bodega',                 'bodega', null, '[[22,-8],[30,-8],[30,-3],[22,-3]]'),
  ('grua',     'Grúa torre',             'faena',  null, '[[31,-6],[33,-6],[33,-4],[31,-4]]'),
  ('piso-2',   'Piso 2 · tabiquería',    'piso',   2,    '[[0,0],[34,0],[34,18],[0,18]]'),
  ('piso-3',   'Piso 3 · tabiquería',    'piso',   3,    '[[0,0],[34,0],[34,18],[0,18]]'),
  ('piso-7',   'Piso 7 · obra gruesa',   'piso',   7,    '[[0,0],[34,0],[34,18],[0,18]]');

insert into inventario (material, unidad, zona_id, stock, reservado) values
  ('plancha-yeso-carton-15mm', 'un', 'acopio-a', 130, 30),
  ('fierro-a630-12mm',         'kg', 'acopio-b', 4200, 0);

insert into necesidades (actividad, descripcion, material, cantidad, fecha, zona_id) values
  ('4.3.1', 'Tabiquería y shafts piso 3', 'plancha-yeso-carton-15mm', 120, '2027-12-15', 'piso-3'),
  ('3.17',  'Obra gruesa piso 7 (ruta crítica, holgura 0)', 'fierro-a630-12mm', 3800, '2027-12-15', 'piso-7');
