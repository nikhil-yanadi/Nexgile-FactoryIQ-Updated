import {db} from './db';

export function logActivity(module: string, summary: string, actor: string): void {
  db.prepare(
    'INSERT INTO activities (module, summary, actor) VALUES (?, ?, ?)'
  ).run(module, summary, actor);
}

export function initPhase2Database(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      customer TEXT NOT NULL,
      manager TEXT NOT NULL,
      site_code TEXT NOT NULL DEFAULT 'DE-01',
      priority TEXT NOT NULL DEFAULT 'Medium',
      status TEXT NOT NULL DEFAULT 'Active',
      progress INTEGER NOT NULL DEFAULT 0,
      planned_progress INTEGER NOT NULL DEFAULT 0,
      start_date TEXT NOT NULL,
      target_date TEXT NOT NULL,
      budget_usd REAL NOT NULL DEFAULT 0,
      description TEXT NOT NULL DEFAULT '',
      prototype_status TEXT NOT NULL DEFAULT 'In Review',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS project_milestones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      phase TEXT NOT NULL,
      title TEXT NOT NULL,
      owner TEXT NOT NULL,
      due_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Planned',
      completion INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS project_bom (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      part_number TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_cost REAL NOT NULL DEFAULT 0,
      supplier_name TEXT NOT NULL,
      revision TEXT NOT NULL DEFAULT 'Rev A',
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS project_ecos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      eco_number TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending Review',
      owner TEXT NOT NULL,
      effective_date TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS work_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wo_number TEXT NOT NULL UNIQUE,
      project_id INTEGER,
      line_name TEXT NOT NULL,
      site_code TEXT NOT NULL,
      product_name TEXT NOT NULL,
      planned_qty INTEGER NOT NULL,
      completed_qty INTEGER NOT NULL DEFAULT 0,
      scrap_qty INTEGER NOT NULL DEFAULT 0,
      yield_rate REAL NOT NULL DEFAULT 98.5,
      status TEXT NOT NULL DEFAULT 'Scheduled',
      scheduled_date TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS ncrs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ncr_number TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      site_code TEXT NOT NULL,
      line_name TEXT NOT NULL DEFAULT 'Line A',
      severity TEXT NOT NULL DEFAULT 'Medium',
      category TEXT NOT NULL DEFAULT 'Process',
      assigned_to TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open',
      due_date TEXT NOT NULL,
      root_cause TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS capas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      capa_number TEXT NOT NULL UNIQUE,
      ncr_id INTEGER,
      title TEXT NOT NULL,
      action_type TEXT NOT NULL DEFAULT 'Corrective',
      owner TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open',
      due_date TEXT NOT NULL,
      effectiveness_notes TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (ncr_id) REFERENCES ncrs(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS certifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cert_number TEXT NOT NULL UNIQUE,
      standard TEXT NOT NULL,
      site_code TEXT NOT NULL,
      issuer TEXT NOT NULL,
      issue_date TEXT NOT NULL,
      expiry_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Valid',
      scope TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quality_audits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      audit_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      site_code TEXT NOT NULL,
      auditor TEXT NOT NULL,
      audit_date TEXT NOT NULL,
      findings_count INTEGER NOT NULL DEFAULT 0,
      score REAL NOT NULL DEFAULT 95.0,
      status TEXT NOT NULL DEFAULT 'Completed',
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      country TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      otif_rate REAL NOT NULL DEFAULT 95.0,
      quality_score REAL NOT NULL DEFAULT 96.0,
      lead_time_days INTEGER NOT NULL DEFAULT 14,
      status TEXT NOT NULL DEFAULT 'Approved'
    );

    CREATE TABLE IF NOT EXISTS purchase_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      po_number TEXT NOT NULL UNIQUE,
      supplier_id INTEGER,
      supplier_name TEXT NOT NULL,
      item_summary TEXT NOT NULL,
      site_code TEXT NOT NULL,
      total_usd REAL NOT NULL DEFAULT 0,
      order_date TEXT NOT NULL,
      expected_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Issued',
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS inventory_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      warehouse TEXT NOT NULL,
      site_code TEXT NOT NULL,
      on_hand INTEGER NOT NULL DEFAULT 0,
      safety_stock INTEGER NOT NULL DEFAULT 0,
      allocated INTEGER NOT NULL DEFAULT 0,
      unit_cost REAL NOT NULL DEFAULT 0,
      lifecycle_status TEXT NOT NULL DEFAULT 'Active',
      alternate_sku TEXT NOT NULL DEFAULT '',
      reorder_lead_days INTEGER NOT NULL DEFAULT 14,
      mrp_demand INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS shipments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_code TEXT NOT NULL UNIQUE,
      po_number TEXT NOT NULL,
      carrier TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      eta_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'In Transit',
      delay_reason TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS rma_cases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rma_number TEXT NOT NULL UNIQUE,
      customer TEXT NOT NULL,
      product_serial TEXT NOT NULL,
      product_name TEXT NOT NULL,
      issue_summary TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT 'Intake',
      warranty_status TEXT NOT NULL DEFAULT 'In Warranty',
      assigned_to TEXT NOT NULL,
      created_date TEXT NOT NULL,
      target_close_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS spare_parts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      part_number TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      depot TEXT NOT NULL,
      on_hand INTEGER NOT NULL DEFAULT 0,
      min_level INTEGER NOT NULL DEFAULT 10,
      unit_cost REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Adequate'
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doc_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      version TEXT NOT NULL DEFAULT 'v1.0',
      owner TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Approved',
      file_name TEXT NOT NULL,
      file_size TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS document_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id INTEGER NOT NULL,
      author_name TEXT NOT NULL,
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module TEXT NOT NULL,
      summary TEXT NOT NULL,
      actor TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_po_status ON purchase_orders(status);
    CREATE INDEX IF NOT EXISTS idx_inv_site ON inventory_items(site_code);
    CREATE INDEX IF NOT EXISTS idx_ship_status ON shipments(status);
    CREATE INDEX IF NOT EXISTS idx_activities_module ON activities(module);
  `);

  const projectCount = (
    db.prepare('SELECT COUNT(*) as count FROM projects').get() as {count: number}
  ).count;

  if (projectCount > 0) {
    return;
  }

  // Seed Projects
  const insertProject = db.prepare(`
    INSERT INTO projects (code, name, customer, manager, site_code, priority, status, progress, planned_progress, start_date, target_date, budget_usd, description, prototype_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const p1 = Number(
    insertProject.run(
      'PRG-2026-014',
      'NextGen 800V Traction Inverter',
      'Helios Mobility AG',
      'Marcus Vance',
      'DE-01',
      'Critical',
      'Active',
      78,
      74,
      '2026-02-01',
      '2026-12-30',
      1850000,
      'High-efficiency SiC 800V traction inverter assembly for EV powertrain series production.',
      'EVT Passed / DVT Active'
    ).lastInsertRowid
  );
  const p2 = Number(
    insertProject.run(
      'PRG-2026-019',
      'SiC Gate Driver Module Rev 3',
      'VoltGrid Systems',
      'Elena Rostova',
      'US-02',
      'High',
      'Active',
      62,
      68,
      '2026-03-15',
      '2027-02-20',
      940000,
      'Isolated dual-channel gate driver PCB with integrated desaturation protection.',
      'DVT Review'
    ).lastInsertRowid
  );
  const p3 = Number(
    insertProject.run(
      'PRG-2026-022',
      'BMS Telemetry Controller Gen 4',
      'Pacifica Energy Corp',
      'David Chen',
      'MY-03',
      'High',
      'Delayed',
      41,
      60,
      '2026-04-10',
      '2027-01-15',
      720000,
      'Cell-monitoring telemetry ECU for stationary grid storage racks.',
      'Pending MCU Qualification'
    ).lastInsertRowid
  );
  const p4 = Number(
    insertProject.run(
      'PRG-2026-025',
      'Die-Cast Thermal Enclosure V2',
      'Apex Industrial OEM',
      'Sofia Mendoza',
      'MX-04',
      'Medium',
      'Completed',
      100,
      100,
      '2025-11-01',
      '2026-09-30',
      610000,
      'Aluminum high-pressure die-cast liquid-cooled housing with CNC sealing grooves.',
      'PPAP Approved'
    ).lastInsertRowid
  );
  const p5 = Number(
    insertProject.run(
      'PRG-2026-028',
      'Avionics Power Distribution Box',
      'Stratos Aerospace',
      'Marcus Vance',
      'DE-01',
      'Critical',
      'At Risk',
      54,
      64,
      '2026-05-05',
      '2027-03-10',
      2150000,
      'Redundant 28VDC distribution unit engineered to DO-160G vibration compliance.',
      'Prototype Build 2'
    ).lastInsertRowid
  );
  const p6 = Number(
    insertProject.run(
      'PRG-2026-031',
      'Robotic Weld Cell Sensor Array',
      'KukaNordic AB',
      'Elena Rostova',
      'US-02',
      'Low',
      'Completed',
      100,
      100,
      '2026-01-12',
      '2026-08-18',
      430000,
      'Optical weld-seam tracking sensor module for automated body-in-white lines.',
      'Released to Production'
    ).lastInsertRowid
  );

  // Seed Milestones
  const insertMilestone = db.prepare(`
    INSERT INTO project_milestones (project_id, phase, title, owner, due_date, status, completion)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertMilestone.run(p1, 'Phase 1', 'System Architecture Freeze', 'Marcus Vance', '2026-03-15', 'Completed', 100);
  insertMilestone.run(p1, 'Phase 2', 'EVT Thermal Bench Validation', 'Dr. Hannah Klein', '2026-06-20', 'Completed', 100);
  insertMilestone.run(p1, 'Phase 3', 'DVT Reliability & EMC Testing', 'Lukas Weber', '2026-10-30', 'In Progress', 72);
  insertMilestone.run(p1, 'Phase 4', 'Pilot Line PPAP Run', 'Marcus Vance', '2026-12-18', 'Planned', 20);
  insertMilestone.run(p2, 'Phase 1', 'PCB Layout Sign-Off', 'Elena Rostova', '2026-05-10', 'Completed', 100);
  insertMilestone.run(p2, 'Phase 2', 'Gate Driver Qualification', 'Samira Patel', '2026-11-15', 'In Progress', 58);
  insertMilestone.run(p3, 'Phase 1', 'MCU Alternate Sourcing', 'David Chen', '2026-11-30', 'Delayed', 35);
  insertMilestone.run(p5, 'Phase 1', 'DO-160G Shock Pre-Scan', 'Marcus Vance', '2026-12-12', 'At Risk', 48);

  // Seed BOM
  const insertBom = db.prepare(`
    INSERT INTO project_bom (project_id, part_number, description, category, quantity, unit_cost, supplier_name, revision)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertBom.run(p1, 'SIC-1200-M4', '1200V Silicon Carbide Power Module', 'Semiconductor', 6, 48.5, 'Infineon Industrial', 'Rev C');
  insertBom.run(p1, 'HSG-ALU-800', 'CNC Liquid-Cooled Inverter Housing', 'Mechanical', 1, 112.0, 'Monterrey Castings', 'Rev B');
  insertBom.run(p1, 'CAP-DC-650U', 'DC-Link Film Capacitor Bank 650uF', 'Passive', 2, 34.2, 'TDK Components', 'Rev A');
  insertBom.run(p2, 'IC-GD-2CH', 'Isolated Dual-Channel Gate Driver IC', 'Semiconductor', 3, 14.8, 'NXP Automotive', 'Rev B');
  insertBom.run(p3, 'MCU-ARM-R52', 'Dual-Core Lockstep Safety MCU', 'Semiconductor', 1, 29.0, 'Renesas Global', 'Rev A');
  insertBom.run(p5, 'CON-MIL-38999', 'Circular Hermetic Power Connector', 'Interconnect', 4, 62.5, 'Amphenol Aero', 'Rev D');

  // Seed ECOs
  const insertEco = db.prepare(`
    INSERT INTO project_ecos (project_id, eco_number, title, reason, status, owner, effective_date)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertEco.run(p1, 'ECO-2026-104', 'Upgrade thermal interface pad to 8 W/mK', 'Reduce peak junction temp by 4C', 'Approved', 'Lukas Weber', '2026-10-12');
  insertEco.run(p1, 'ECO-2026-118', 'Tighten busbar torque tolerance to ±0.4 Nm', 'Prevent vibration loosening in DVT', 'Pending Review', 'Marcus Vance', '2026-12-05');
  insertEco.run(p2, 'ECO-2026-121', 'Add TVS transient clamp on supply rail', 'Improve surge immunity margin', 'In Implementation', 'Elena Rostova', '2026-12-18');
  insertEco.run(p3, 'ECO-2026-127', 'Qualify pin-compatible alternate MCU', 'Mitigate Tier-1 allocation delay', 'Pending Review', 'David Chen', '2026-12-28');

  // Seed Work Orders
  const insertWo = db.prepare(`
    INSERT INTO work_orders (wo_number, project_id, line_name, site_code, product_name, planned_qty, completed_qty, scrap_qty, yield_rate, status, scheduled_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertWo.run('WO-2026-501', p1, 'Line A2 - Inverter Assembly', 'DE-01', '800V Inverter Pilot Lot', 400, 342, 4, 98.8, 'In Progress', '2026-12-20');
  insertWo.run('WO-2026-502', p2, 'Line B1 - SMT Power', 'US-02', 'Gate Driver Rev 3 Batch', 1200, 1200, 11, 99.1, 'Completed', '2026-12-15');
  insertWo.run('WO-2026-503', p3, 'Line C3 - ECU Final Test', 'MY-03', 'BMS Telemetry Gen 4', 650, 210, 9, 95.9, 'On Hold', '2026-12-22');
  insertWo.run('WO-2026-504', p4, 'Line D1 - Die Casting', 'MX-04', 'Thermal Enclosure V2', 2000, 1840, 22, 98.8, 'In Progress', '2026-12-21');
  insertWo.run('WO-2026-505', p5, 'Line A4 - Aero Harness', 'DE-01', 'PDU Qualification Units', 120, 68, 1, 98.6, 'In Progress', '2026-12-24');
  insertWo.run('WO-2026-506', p6, 'Line B2 - Optical Cal', 'US-02', 'Weld Sensor Array', 500, 500, 3, 99.4, 'Completed', '2026-12-10');

  // Seed NCRs
  const insertNcr = db.prepare(`
    INSERT INTO ncrs (ncr_number, title, description, site_code, line_name, severity, category, assigned_to, status, due_date, root_cause)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const ncr1 = Number(
    insertNcr.run(
      'NCR-2026-081',
      'Solder voiding above 8% on SiC pad',
      'X-ray inspection detected localized voiding on 6 modules from lot #DE-994.',
      'DE-01',
      'Line A2',
      'Critical',
      'Process',
      'Lukas Weber',
      'Open',
      '2026-12-28',
      'Reflow zone 3 nitrogen purge fluctuation'
    ).lastInsertRowid
  );
  const ncr2 = Number(
    insertNcr.run(
      'NCR-2026-084',
      'Housing sealing groove burr out of spec',
      'CMM scan flagged +0.08 mm burr along corner radius on die-cast lot #MX-312.',
      'MX-04',
      'Line D1',
      'High',
      'Dimensional',
      'Sofia Mendoza',
      'In Review',
      '2026-12-29',
      'Worn CNC chamfer end-mill past tool life threshold'
    ).lastInsertRowid
  );
  const ncr3 = Number(
    insertNcr.run(
      'NCR-2026-088',
      'Connector pin oxidation on incoming reel',
      'Receiving inspection isolated 2 supplier cartons failing continuity check.',
      'MY-03',
      'Receiving QC',
      'Medium',
      'Supplier',
      'David Chen',
      'Open',
      '2027-01-05',
      'Inadequate desiccant sealing during ocean transit'
    ).lastInsertRowid
  );
  insertNcr.run(
    'NCR-2026-079',
    'Laser marking contrast below barcode grade',
    'Batch of 45 gate drivers required re-marking before final packout.',
    'US-02',
    'Line B1',
    'Low',
    'Cosmetic',
    'Elena Rostova',
    'Closed',
    '2026-12-12',
    'Optical lens dust accumulation reduced beam energy'
  );

  // Seed CAPAs
  const insertCapa = db.prepare(`
    INSERT INTO capas (capa_number, ncr_id, title, action_type, owner, status, due_date, effectiveness_notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertCapa.run('CAPA-2026-041', ncr1, 'Install inline O2 sensor & reflow alarm', 'Corrective', 'Lukas Weber', 'In Progress', '2027-01-08', 'Hardware ordered; calibration pending.');
  insertCapa.run('CAPA-2026-042', ncr2, 'Enforce automated CNC tool-life interlock', 'Preventive', 'Sofia Mendoza', 'Open', '2027-01-12', 'Drafting PLC cycle limit update.');
  insertCapa.run('CAPA-2026-044', ncr3, 'Mandate vacuum foil barrier packaging', 'Corrective', 'David Chen', 'Pending Verification', '2027-01-18', 'Supplier acknowledged 8D containment.');

  // Seed Certifications
  const insertCert = db.prepare(`
    INSERT INTO certifications (cert_number, standard, site_code, issuer, issue_date, expiry_date, status, scope)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertCert.run('CERT-DE-16949', 'IATF 16949:2016', 'DE-01', 'TUV Rheinland', '2024-03-01', '2027-02-28', 'Expiring Soon', 'Automotive Traction Power Electronics');
  insertCert.run('CERT-US-9001', 'ISO 9001:2015', 'US-02', 'BSI Group', '2025-05-12', '2028-05-11', 'Valid', 'Semiconductor Power Module Assembly');
  insertCert.run('CERT-MY-14001', 'ISO 14001:2015', 'MY-03', 'SGS Global', '2024-08-20', '2027-08-19', 'Valid', 'BMS & Control Electronics Manufacturing');
  insertCert.run('CERT-MX-45001', 'ISO 45001:2018', 'MX-04', 'DNV Assurance', '2023-12-10', '2026-12-30', 'Renewal Due', 'Die Casting & Thermal Enclosure Operations');
  insertCert.run('CERT-DE-9100', 'AS9100D', 'DE-01', 'TUV SUD', '2025-01-15', '2028-01-14', 'Valid', 'Aerospace Power Distribution Systems');

  // Seed Quality Audits
  const insertAudit = db.prepare(`
    INSERT INTO quality_audits (audit_code, title, site_code, auditor, audit_date, findings_count, score, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertAudit.run('AUD-2026-011', 'IATF 16949 Surveillance Audit', 'DE-01', 'TUV Rheinland', '2026-11-18', 2, 96.4, 'Completed', 'Two minor observations on reflow log retention.');
  insertAudit.run('AUD-2026-014', 'Gage R&R Optical CMM Check', 'MX-04', 'Internal QA Team', '2026-12-03', 1, 93.8, 'Follow-Up', 'R&R measured at 8.4% — within 10% tolerance.');
  insertAudit.run('AUD-2026-016', 'ESD Control Floor Audit', 'MY-03', 'Internal QA Team', '2026-12-14', 0, 99.1, 'Completed', 'All wrist straps and floor mats passed.');
  insertAudit.run('AUD-2026-019', 'Annual ISO 45001 Renewal Audit', 'MX-04', 'DNV Assurance', '2027-01-09', 0, 0, 'Scheduled', 'Pre-audit documentation package ready.');

  // Seed Suppliers
  const insertSupplier = db.prepare(`
    INSERT INTO suppliers (code, name, category, country, contact_name, contact_email, otif_rate, quality_score, lead_time_days, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const s1 = Number(insertSupplier.run('SUP-101', 'Infineon Industrial', 'Semiconductors', 'Germany', 'Klaus Richter', 'k.richter@infineon-demo.com', 96.4, 98.9, 21, 'Preferred').lastInsertRowid);
  const s2 = Number(insertSupplier.run('SUP-102', 'TDK Components', 'Passive Electronics', 'Japan', 'Aiko Tanaka', 'a.tanaka@tdk-demo.com', 94.1, 97.5, 18, 'Approved').lastInsertRowid);
  const s3 = Number(insertSupplier.run('SUP-103', 'NXP Automotive', 'Gate Drivers & ICs', 'Netherlands', 'Bram Vermeer', 'b.vermeer@nxp-demo.com', 91.2, 96.8, 28, 'Approved').lastInsertRowid);
  const s4 = Number(insertSupplier.run('SUP-104', 'Monterrey Castings', 'Die-Cast Housings', 'Mexico', 'Carlos Vega', 'c.vega@monterrey-demo.com', 95.6, 94.7, 10, 'Approved').lastInsertRowid);
  const s5 = Number(insertSupplier.run('SUP-105', 'Renesas Global', 'Safety Microcontrollers', 'Japan', 'Kenji Sato', 'k.sato@renesas-demo.com', 82.5, 97.2, 42, 'Watchlist').lastInsertRowid);
  const s6 = Number(insertSupplier.run('SUP-106', 'Amphenol Aero', 'Connectors & Harnesses', 'USA', 'Rachel Moore', 'r.moore@amphenol-demo.com', 97.8, 99.2, 16, 'Preferred').lastInsertRowid);

  // Seed Purchase Orders
  const insertPo = db.prepare(`
    INSERT INTO purchase_orders (po_number, supplier_id, supplier_name, item_summary, site_code, total_usd, order_date, expected_date, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertPo.run('PO-2026-901', s1, 'Infineon Industrial', '2,400x SiC Power Modules 1200V', 'DE-01', 116400, '2026-11-28', '2026-12-26', 'In Transit');
  insertPo.run('PO-2026-902', s2, 'TDK Components', '1,800x DC-Link Film Capacitors', 'DE-01', 61560, '2026-12-01', '2026-12-23', 'In Transit');
  insertPo.run('PO-2026-903', s5, 'Renesas Global', '900x Lockstep Safety MCUs', 'MY-03', 26100, '2026-10-20', '2026-12-18', 'Delayed');
  insertPo.run('PO-2026-904', s4, 'Monterrey Castings', '1,000x Thermal Enclosures V2', 'MX-04', 112000, '2026-12-10', '2026-12-28', 'Issued');
  insertPo.run('PO-2026-905', s6, 'Amphenol Aero', '480x Hermetic Connectors', 'DE-01', 30000, '2026-11-15', '2026-12-08', 'Received');
  insertPo.run('PO-2026-906', s3, 'NXP Automotive', '3,000x Dual-Channel Gate Drivers', 'US-02', 44400, '2026-12-05', '2027-01-04', 'Issued');

  // Seed Inventory
  const insertInv = db.prepare(`
    INSERT INTO inventory_items (sku, name, category, warehouse, site_code, on_hand, safety_stock, allocated, unit_cost, lifecycle_status, alternate_sku, reorder_lead_days, mrp_demand)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertInv.run('SIC-1200-M4', '1200V SiC Power Module', 'Semiconductor', 'WH-DE-A', 'DE-01', 840, 500, 380, 48.5, 'Active', 'SIC-1200-M5', 21, 960);
  insertInv.run('MCU-ARM-R52', 'Dual-Core Lockstep Safety MCU', 'Semiconductor', 'WH-MY-C', 'MY-03', 140, 350, 120, 29.0, 'NRND', 'MCU-ARM-R52P', 42, 650);
  insertInv.run('CAP-DC-650U', 'DC-Link Film Capacitor 650uF', 'Passive', 'WH-DE-A', 'DE-01', 620, 400, 310, 34.2, 'Active', 'CAP-DC-680U', 18, 800);
  insertInv.run('HSG-ALU-800', 'CNC Thermal Enclosure V2', 'Mechanical', 'WH-MX-D', 'MX-04', 920, 300, 450, 112.0, 'Active', '', 10, 1000);
  insertInv.run('IC-GD-2CH', 'Isolated Dual Gate Driver IC', 'Semiconductor', 'WH-US-B', 'US-02', 260, 400, 200, 14.8, 'EOL Warning', 'IC-GD-2CHX', 28, 900);
  insertInv.run('CON-MIL-38999', 'Hermetic Power Connector', 'Interconnect', 'WH-DE-A', 'DE-01', 510, 180, 160, 62.5, 'Active', '', 16, 480);

  // Seed Shipments
  const insertShip = db.prepare(`
    INSERT INTO shipments (tracking_code, po_number, carrier, origin, destination, eta_date, status, delay_reason)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertShip.run('SHP-2026-409', 'PO-2026-901', 'DHL Global Air', 'Dresden, DE', 'Stuttgart, DE (DE-01)', '2026-12-23', 'In Transit', '');
  insertShip.run('SHP-2026-412', 'PO-2026-902', 'FedEx Freight', 'Tokyo, JP', 'Stuttgart, DE (DE-01)', '2026-12-24', 'Customs Clearance', '');
  insertShip.run('SHP-2026-415', 'PO-2026-903', 'Maersk Air Cargo', 'Osaka, JP', 'Penang, MY (MY-03)', '2026-12-29', 'Delayed', 'Carrier capacity backlog at Osaka hub');
  insertShip.run('SHP-2026-418', 'PO-2026-905', 'UPS Industrial', 'Sidney, US', 'Stuttgart, DE (DE-01)', '2026-12-08', 'Delivered', '');

  // Seed RMA Cases
  const insertRma = db.prepare(`
    INSERT INTO rma_cases (rma_number, customer, product_serial, product_name, issue_summary, stage, warranty_status, assigned_to, created_date, target_close_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertRma.run('RMA-2026-301', 'Helios Mobility AG', 'INV-800-00492', '800V Traction Inverter', 'Intermittent DC-bus overvoltage fault under load', 'Diagnostics', 'In Warranty', 'Lukas Weber', '2026-12-10', '2026-12-27');
  insertRma.run('RMA-2026-305', 'VoltGrid Systems', 'GDV-300-11820', 'Gate Driver Module Rev 3', 'Channel B gate output degraded on startup', 'Repair', 'In Warranty', 'Elena Rostova', '2026-12-12', '2026-12-26');
  insertRma.run('RMA-2026-309', 'Pacifica Energy Corp', 'BMS-410-08231', 'BMS Telemetry Controller', 'CAN-FD bus drop after firmware update', 'Intake', 'Extended Warranty', 'David Chen', '2026-12-18', '2027-01-03');
  insertRma.run('RMA-2026-298', 'Apex Industrial OEM', 'ENC-200-04411', 'Thermal Enclosure V2', 'Minor coolant port gasket weep', 'Resolved', 'Out of Warranty', 'Sofia Mendoza', '2026-12-02', '2026-12-15');

  // Seed Spare Parts
  const insertSpare = db.prepare(`
    INSERT INTO spare_parts (part_number, name, depot, on_hand, min_level, unit_cost, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertSpare.run('SP-INV-CAP', 'Service Kit: DC-Link Capacitor Bank', 'EMEA Depot (Stuttgart)', 42, 20, 68.0, 'Adequate');
  insertSpare.run('SP-GD-PCB', 'Replacement Gate Driver Sub-Assembly', 'AMER Depot (Austin)', 9, 15, 95.0, 'Low Stock');
  insertSpare.run('SP-BMS-HARN', 'BMS Telemetry Wire Harness Set', 'APAC Depot (Penang)', 28, 12, 41.5, 'Adequate');
  insertSpare.run('SP-ENC-GSK', 'Viton Thermal Sealing Gasket Kit', 'AMER Depot (Monterrey)', 64, 25, 18.0, 'Adequate');

  // Seed Documents
  const insertDoc = db.prepare(`
    INSERT INTO documents (doc_code, title, category, version, owner, status, file_name, file_size, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const d1 = Number(
    insertDoc.run('DOC-SOP-014', '800V Inverter Final Assembly SOP', 'Work Instruction', 'v3.2', 'Marcus Vance', 'Approved', 'SOP-800V-Inverter-v3.2.pdf', '2.4 MB', 'Updated busbar torque specification per ECO-118.').lastInsertRowid
  );
  const d2 = Number(
    insertDoc.run('DOC-QMS-008', 'IATF 16949 Control Plan — Line A2', 'Compliance', 'v2.1', 'Lukas Weber', 'Approved', 'Control-Plan-LineA2-v2.1.xlsx', '1.8 MB', 'Includes updated inline X-ray sampling frequency.').lastInsertRowid
  );
  insertDoc.run('DOC-ENG-112', 'Thermal Enclosure V2 CAD Drawing Pack', 'Engineering Drawing', 'v4.0', 'Sofia Mendoza', 'Approved', 'Enclosure-V2-RevB.step', '14.6 MB', 'Released PPAP baseline drawing.');
  insertDoc.run('DOC-SUP-021', 'Moisture-Sensitive Component Packaging Spec', 'Supplier Standard', 'v1.4', 'David Chen', 'In Review', 'MSL-Packaging-Spec-v1.4.pdf', '940 KB', 'Added foil barrier requirement following NCR-088.');
  insertDoc.run('DOC-SVC-005', 'Field RMA 5-Stage Repair Playbook', 'Service Manual', 'v2.0', 'Elena Rostova', 'Approved', 'RMA-Playbook-v2.0.pdf', '3.1 MB', 'Reference troubleshooting matrix for depot engineers.');

  const insertComment = db.prepare(`
    INSERT INTO document_comments (document_id, author_name, comment)
    VALUES (?, ?, ?)
  `);
  insertComment.run(d1, 'Lukas Weber', 'Torque wrench calibration sheet attached to section 4.2.');
  insertComment.run(d2, 'Marcus Vance', 'Approved for next TUV Rheinland surveillance check.');

  // Seed Activities
  const insertAct = db.prepare(`
    INSERT INTO activities (module, summary, actor)
    VALUES (?, ?, ?)
  `);
  insertAct.run('Projects', 'PRG-2026-014 moved to 78% completion after DVT thermal run.', 'Marcus Vance');
  insertAct.run('Quality', 'NCR-2026-081 opened for solder voiding on Line A2.', 'Lukas Weber');
  insertAct.run('Supply Chain', 'Shipment SHP-2026-415 flagged delayed at Osaka air hub.', 'System Import');
  insertAct.run('Service', 'RMA-2026-305 progressed from Diagnostics to Repair stage.', 'Elena Rostova');
  insertAct.run('Documents', 'Updated SOP-800V-Inverter-v3.2.pdf approved for release.', 'Marcus Vance');
  insertAct.run('Production', 'Work Order WO-2026-502 completed at 99.1% first-pass yield.', 'Austin Fab');
}
