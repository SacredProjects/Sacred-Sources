-- Kit catalog and draft testing levels (prices are rough estimates, 28 Nov 2026)

insert into test_kit (code, name, screens_for, result_type, matrix, threshold_text, is_fungicide, confirmed_for_matrix) values
('GT',          '{"th":"ชุดทดสอบ GT","en":"GT test kit"}',
                '{"th":"สารกำจัดแมลงกลุ่มออร์กาโนฟอสเฟตและคาร์บาเมต","en":"Organophosphate and carbamate insecticides"}',
                'pass_unsafe','produce','Safe band on GT colour chart', false, true),
('MKIT2',       '{"th":"ชุดทดสอบ M KIT2","en":"M KIT2"}',
                '{"th":"สารกำจัดแมลงกลุ่มไพรีทรอยด์และออร์กาโนคลอรีน","en":"Pyrethroid and organochlorine insecticides"}',
                'colour_scale','produce','No colour change per kit insert', false, true),
('DTC',         '{"th":"ชุดทดสอบไดไทโอคาร์บาเมต","en":"Dithiocarbamate (DTC) kit"}',
                '{"th":"สารป้องกันกำจัดเชื้อรากลุ่มไดไทโอคาร์บาเมต เช่น แมนโคเซบ","en":"Dithiocarbamate fungicides such as mancozeb"}',
                'pass_unsafe','produce','Below 0.4 mg/kg (kit insert)', true, true),
('CARBENDAZIM', '{"th":"แถบทดสอบคาร์เบนดาซิม","en":"Carbendazim strip"}',
                '{"th":"สารป้องกันกำจัดเชื้อราคาร์เบนดาซิม","en":"Carbendazim fungicide"}',
                'pass_unsafe','produce','Negative line per strip insert', true, true),
('HERBICIDE',   '{"th":"ชุดทดสอบไกลโฟเซตและพาราควอต","en":"Glyphosate and paraquat kit"}',
                '{"th":"สารกำจัดวัชพืชไกลโฟเซตและพาราควอต","en":"Glyphosate and paraquat herbicides"}',
                'pass_unsafe','produce','Not found per kit insert', false, false),
('WATER_CHEM',  '{"th":"ชุดทดสอบเคมีและโลหะหนักในน้ำ","en":"Water chemical and heavy metals kit"}',
                '{"th":"สารเคมีและโลหะหนักในน้ำ","en":"Chemicals and heavy metals in water"}',
                'numeric','water','Thai drinking water criteria (version to confirm)', false, true),
('SOIL',        '{"th":"ตรวจดินประจำปี","en":"Annual soil test"}',
                '{"th":"สารตกค้างและโลหะหนักในดิน","en":"Residues and heavy metals in soil"}',
                'numeric','soil','Lab limits (to confirm)', false, true);

insert into plan (level, name, price_thb, kit_codes) values
(1, '{"th":"ระดับ 1","en":"Level 1"}', '{"market_vendor":99,"farm":299}',  '{GT}'),
(2, '{"th":"ระดับ 2","en":"Level 2"}', '{"market_vendor":199,"farm":499}', '{GT,MKIT2}'),
(3, '{"th":"ระดับ 3","en":"Level 3"}', '{"market_vendor":499,"farm":799}', '{GT,MKIT2,DTC,CARBENDAZIM}'),
(4, '{"th":"ระดับ 4","en":"Level 4"}', '{"market_vendor":799,"farm":1099}','{GT,MKIT2,DTC,CARBENDAZIM,HERBICIDE}');
