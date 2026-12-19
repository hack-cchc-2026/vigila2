-- Demo data · Site A, Edificio Mirador Los Aromos (fictional)
-- Schedule cut: 15-Dec-2027. See ideas/sources/site-a/.

insert into zones (id, name, type, floor, polygon) values
  ('acopio-a', 'Acopio A · yeso-cartón', 'stockpile', null, '[[2,-8],[10,-8],[10,-3],[2,-3]]'),
  ('acopio-b', 'Acopio B · fierro',      'stockpile', null, '[[12,-8],[20,-8],[20,-3],[12,-3]]'),
  ('bodega',   'Bodega',                 'warehouse', null, '[[22,-8],[30,-8],[30,-3],[22,-3]]'),
  ('grua',     'Grúa torre',             'work',      null, '[[31,-6],[33,-6],[33,-4],[31,-4]]'),
  ('piso-2',   'Piso 2 · tabiquería',    'floor',     2,    '[[0,0],[34,0],[34,18],[0,18]]'),
  ('piso-3',   'Piso 3 · tabiquería',    'floor',     3,    '[[0,0],[34,0],[34,18],[0,18]]'),
  ('piso-7',   'Piso 7 · obra gruesa',   'floor',     7,    '[[0,0],[34,0],[34,18],[0,18]]');

insert into inventory (material, unit, zone_id, stock, reserved) values
  ('plancha-yeso-carton-15mm', 'un', 'acopio-a', 130, 30),
  ('fierro-a630-12mm',         'kg', 'acopio-b', 4200, 0);

insert into requirements (activity, description, material, quantity, date, zone_id) values
  ('4.3.1', 'Tabiquería y shafts piso 3', 'plancha-yeso-carton-15mm', 120, '2027-12-15', 'piso-3'),
  ('3.17',  'Obra gruesa piso 7 (ruta crítica, holgura 0)', 'fierro-a630-12mm', 3800, '2027-12-15', 'piso-7');
