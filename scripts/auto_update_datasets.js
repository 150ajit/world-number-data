const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dataDir = path.join(__dirname, '..', 'data');
const datasetsDir = path.join(dataDir, 'datasets');
const countriesPath = path.join(dataDir, 'countries.json');
const manifestPath = path.join(dataDir, 'manifest.json');

const countries = new Set(JSON.parse(fs.readFileSync(countriesPath, 'utf8')).map(c => c.isoCode));

// Mapping: datasetFile -> { indicatorId: { api: 'wb'|'who'|'imf', code, transform } }
const SYNC_MAP = {
  '01_population.json': {
    pop_total: { api: 'wb', code: 'SP.POP.TOTL', transform: v => Math.round(v) },
    pop_density: { api: 'wb', code: 'EN.POP.DNST', transform: v => +v.toFixed(1) },
    pop_sex_ratio: { api: 'wb', code: 'SP.POP.TOTL.MA.ZS', transform: v => +((v / (100 - v)) * 100).toFixed(1) },
    pop_fertility: { api: 'wb', code: 'SP.DYN.TFRT.IN', transform: v => +v.toFixed(2) },
    pop_crude_death_rate: { api: 'wb', code: 'SP.DYN.CDRT.IN', transform: v => +v.toFixed(1) },
    life_expectancy: { api: 'wb', code: 'SP.DYN.LE00.IN', transform: v => +v.toFixed(1) },
    urbanization_rate: { api: 'wb', code: 'SP.URB.TOTL.IN.ZS', transform: v => +v.toFixed(1) },
    pop_growth_rate: { api: 'wb', code: 'SP.POP.GROW', transform: v => +v.toFixed(2) }
  },
  '02_economy.json': {
    gdp_nominal: { api: 'wb', code: 'NY.GDP.MKTP.CD', transform: v => +(v / 1e9).toFixed(2) },
    gdp_per_capita: { api: 'wb', code: 'NY.GDP.PCAP.CD', transform: v => Math.round(v) },
    inflation_rate: { api: 'wb', code: 'FP.CPI.TOTL.ZG', transform: v => +v.toFixed(1) },
    currency_usd_rate: { api: 'wb', code: 'PA.NUS.FCRF', transform: v => +v.toFixed(3) },
    trade_pct_gdp: { api: 'wb', code: 'NE.TRD.GNFS.ZS', transform: v => +v.toFixed(1) },
    fdi_inflow_gdp: { api: 'wb', code: 'BX.KLT.DINV.WD.GD.ZS', transform: v => +v.toFixed(2) },
    market_cap_gdp: { api: 'wb', code: 'CM.MKT.LCAP.GD.ZS', transform: v => +v.toFixed(1) },
    gini_index: { api: 'wb', code: 'SI.POV.GINI', transform: v => +v.toFixed(1) },
    foreign_reserves_usd: { api: 'wb', code: 'FI.RES.TOTL.CD', transform: v => +(v / 1e9).toFixed(2) }
  },
  '03_environment.json': {
    pm25_concentration: { api: 'wb', code: 'EN.ATM.PM25.MC.M3', transform: v => +v.toFixed(2) },
    renewable_water_pc: { api: 'wb', code: 'ER.H2O.INTR.PC', transform: v => +v.toFixed(2) },
    drinking_water_access: { api: 'wb', code: 'SH.H2O.SMDW.ZS', transform: v => +v.toFixed(2) },
    forest_area_pct: { api: 'wb', code: 'AG.LND.FRST.ZS', transform: v => +v.toFixed(2) },
    marine_protected_pct: { api: 'wb', code: 'ER.MRN.PTMR.ZS', transform: v => +v.toFixed(2) },
    natural_resource_depletion: { api: 'wb', code: 'NY.ADJ.DRES.GN.ZS', transform: v => +v.toFixed(2) },
    protected_land_pct: { api: 'wb', code: 'ER.LND.PTLD.ZS', transform: v => +v.toFixed(2) }
  },
  '04_health.json': {
    healthy_life_expectancy: { api: 'who', code: 'WHOSIS_000002', transform: v => +v.toFixed(1) },
    mortality_under5: { api: 'wb', code: 'SH.DYN.MORT', transform: v => +v.toFixed(1) },
    maternal_mortality_ratio: { api: 'wb', code: 'SH.STA.MMRT', transform: v => Math.round(v) },
    ncd_mortality_rate: { api: 'wb', code: 'SH.DYN.NCOM.ZS', transform: v => +v.toFixed(1) },
    hospital_beds_per_1k: { api: 'wb', code: 'SH.MED.BEDS.ZS', transform: v => +v.toFixed(2) },
    physicians_per_1k: { api: 'wb', code: 'SH.MED.PHYS.ZS', transform: v => +v.toFixed(2) },
    health_expenditure_gdp: { api: 'wb', code: 'SH.XPD.CHEX.GD.ZS', transform: v => +v.toFixed(2) },
    dpt3_immunization_pct: { api: 'wb', code: 'SH.IMM.IDPT', transform: v => Math.round(v) },
    undernourishment_pct: { api: 'wb', code: 'SN.ITK.DEFC.ZS', transform: v => +v.toFixed(1) },
    suicide_rate: { api: 'who', code: 'MH_12', transform: v => +v.toFixed(2) },
    sanitation_access_pct: { api: 'wb', code: 'SH.STA.SMSS.ZS', transform: v => +v.toFixed(2) }
  },
  '05_education.json': {
    literacy_rate: { api: 'wb', code: 'SE.ADT.LITR.ZS', transform: v => +v.toFixed(2) },
    primary_completion_rate: { api: 'wb', code: 'SE.PRM.CMPT.ZS', transform: v => +v.toFixed(2) },
    secondary_enrollment_net: { api: 'wb', code: 'SE.SEC.NENR', transform: v => +v.toFixed(2) },
    tertiary_enrollment: { api: 'wb', code: 'SE.TER.ENRR', transform: v => +v.toFixed(2) },
    education_expenditure: { api: 'wb', code: 'SE.XPD.TOTL.GD.ZS', transform: v => +v.toFixed(2) },
    pupil_teacher_ratio_prim: { api: 'wb', code: 'SE.PRM.ENRL.TC.ZS', transform: v => +v.toFixed(1) },
    gender_parity_index_sec: { api: 'wb', code: 'SE.ENR.SECO.FM.ZS', transform: v => +v.toFixed(3) },
    out_of_school_rate: { api: 'wb', code: 'SE.PRM.UNER.ZS', transform: v => +v.toFixed(2) }
  },
  '06_technology.json': {
    internet_users_pct: { api: 'wb', code: 'IT.NET.USER.ZS', transform: v => +v.toFixed(2) },
    mobile_subscriptions: { api: 'wb', code: 'IT.CEL.SETS.P2', transform: v => +v.toFixed(1) },
    fixed_broadband_per_100: { api: 'wb', code: 'IT.NET.BBND.P2', transform: v => +v.toFixed(2) },
    rnd_expenditure_gdp: { api: 'wb', code: 'GB.XPD.RSDV.GD.ZS', transform: v => +v.toFixed(2) },
    high_tech_exports_pct: { api: 'wb', code: 'TX.VAL.TECH.MF.ZS', transform: v => +v.toFixed(1) }
  },
  '07_military.json': {
    defense_budget_usd: { api: 'wb', code: 'MS.MIL.XPND.CD', transform: v => +(v / 1e9).toFixed(2) },
    military_expenditure_gdp: { api: 'wb', code: 'MS.MIL.XPND.GD.ZS', transform: v => +v.toFixed(2) },
    military_personnel_active: { api: 'wb', code: 'MS.MIL.TOTL.P1', transform: v => Math.round(v) }
  },
  '11_energy.json': {
    electricity_access_pct: { api: 'wb', code: 'EG.ELC.ACCS.ZS', transform: v => +v.toFixed(2) },
    energy_intensity_level: { api: 'wb', code: 'EG.EGY.PRIM.PP.KD', transform: v => +v.toFixed(2) }
  },
  '12_agriculture.json': {
    crop_production_index: { api: 'wb', code: 'AG.PRD.CROP.XD', transform: v => +v.toFixed(2) },
    cereal_yield: { api: 'wb', code: 'AG.YLD.CREL.KG', transform: v => +v.toFixed(1) },
    livestock_production_idx: { api: 'wb', code: 'AG.PRD.LVSK.XD', transform: v => +v.toFixed(2) },
    fisheries_production_tons: { api: 'wb', code: 'ER.FSH.PROD.MT', transform: v => +(v / 1e3).toFixed(2) },
    agricultural_land_pct: { api: 'wb', code: 'AG.LND.AGRI.ZS', transform: v => +v.toFixed(2) },
    fertilizer_consumption: { api: 'wb', code: 'AG.CON.FERT.ZS', transform: v => +v.toFixed(2) }
  },
  '13_politics.json': {
    women_in_parliament: { api: 'wb', code: 'SG.GEN.PARL.ZS', transform: v => +v.toFixed(2) }
  },
  '14_infrastructure.json': {
    port_traffic_teu: { api: 'wb', code: 'IS.SHP.GOOD.TU', transform: v => +(v / 1e6).toFixed(2) },
    logistics_performance_idx: { api: 'wb', code: 'LP.LPI.OVRL.XQ', transform: v => +v.toFixed(2) }
  },
  '16_employment.json': {
    labor_force_total: { api: 'wb', code: 'SL.TLF.TOTL.IN', transform: v => +(v / 1e6).toFixed(2) },
    employment_to_pop_ratio: { api: 'wb', code: 'SL.EMP.TOTL.SP.ZS', transform: v => +v.toFixed(2) },
    unemployment_rate: { api: 'wb', code: 'SL.UEM.TOTL.ZS', transform: v => +v.toFixed(2) },
    youth_unemployment_rate: { api: 'wb', code: 'SL.UEM.1524.ZS', transform: v => +v.toFixed(2) },
    labor_participation: { api: 'wb', code: 'SL.TLF.CACT.ZS', transform: v => +v.toFixed(2) },
    services_employment_pct: { api: 'wb', code: 'SL.SRV.EMPL.ZS', transform: v => +v.toFixed(2) },
    gdp_per_person_employed: { api: 'wb', code: 'SL.GDP.PCAP.EM.KD', transform: v => +v.toFixed(2) }
  },
  '17_science.json': {
    researchers_per_million: { api: 'wb', code: 'SP.POP.SCIE.RD.P6', transform: v => +v.toFixed(2) },
    scientific_publications: { api: 'wb', code: 'IP.JRN.ARTC.SC', transform: v => +v.toFixed(2) }
  },
  '19_city_rankings.json': {
    urban_pop_growth_rate: { api: 'wb', code: 'SP.URB.GROW', transform: v => +v.toFixed(2) },
    city_pm25_annual: { api: 'wb', code: 'EN.ATM.PM25.MC.M3', transform: v => +v.toFixed(2) },
    city_urban_pop_share: { api: 'wb', code: 'SP.URB.TOTL.IN.ZS', transform: v => +v.toFixed(2) }
  }
};

async function fetchWorldBank(code, transform) {
  const url = `https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&per_page=20000&mrv=5`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`WB ${code} HTTP ${res.status}`);
  const json = await res.json();
  const best = {};
  for (const r of (json[1] || [])) {
    if (r.value == null || !countries.has(r.countryiso3code)) continue;
    const yr = parseInt(r.date, 10);
    if (!best[r.countryiso3code] || yr > best[r.countryiso3code].yr) {
      best[r.countryiso3code] = { yr, val: transform(r.value) };
    }
  }
  const out = {};
  for (const [iso, v] of Object.entries(best)) out[iso] = v.val;
  return out;
}

async function fetchWhoGho(code, transform) {
  const url = `https://ghoapi.azureedge.net/api/${code}?$filter=Dim1%20eq%20%27BTSX%27`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`WHO ${code} HTTP ${res.status}`);
  const json = await res.json();
  const best = {};
  for (const r of (json.value || [])) {
    if (r.NumericValue == null || !countries.has(r.SpatialDim)) continue;
    const yr = parseInt(r.TimeDim, 10);
    if (!best[r.SpatialDim] || yr > best[r.SpatialDim].yr) {
      best[r.SpatialDim] = { yr, val: transform(r.NumericValue) };
    }
  }
  const out = {};
  for (const [iso, v] of Object.entries(best)) out[iso] = v.val;
  return out;
}

(async () => {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const manifestById = Object.fromEntries(manifest.datasets.map(d => [d.id, d]));
  let totalUpdatedFiles = 0;

  for (const [fileName, indMap] of Object.entries(SYNC_MAP)) {
    const filePath = path.join(datasetsDir, fileName);
    const dataset = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    let fileChanged = false;

    for (const [indId, cfg] of Object.entries(indMap)) {
      try {
        const fresh = cfg.api === 'who'
          ? await fetchWhoGho(cfg.code, cfg.transform)
          : await fetchWorldBank(cfg.code, cfg.transform);

        let indChanged = 0;
        for (const [iso, val] of Object.entries(fresh)) {
          if (!Number.isFinite(val)) continue;
          if (!dataset.countries[iso]) dataset.countries[iso] = {};
          if (dataset.countries[iso][indId] !== val) {
            dataset.countries[iso][indId] = val;
            indChanged++;
            fileChanged = true;
          }
        }
        if (indChanged > 0) console.log(`  [${fileName}] ${indId}: updated ${indChanged} countries`);
      } catch (err) {
        console.warn(`  [WARN] ${fileName} ${indId}: ${err.message}`);
      }
    }

    if (fileChanged) {
      dataset.updatedAt = new Date().toISOString();
      const jsonStr = JSON.stringify(dataset, null, 2);
      fs.writeFileSync(filePath, jsonStr);
      const id = fileName.replace('.json', '');
      if (manifestById[id]) {
        manifestById[id].sizeBytes = Buffer.byteLength(jsonStr);
        manifestById[id].sha256 = crypto.createHash('sha256').update(jsonStr).digest('hex');
        manifestById[id].lastUpdated = dataset.updatedAt;
      }
      totalUpdatedFiles++;
    }
  }

  if (totalUpdatedFiles > 0) {
    manifest.generatedAt = new Date().toISOString();
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    console.log(`Updated ${totalUpdatedFiles} dataset files and manifest.json.`);
  } else {
    console.log('All datasets are already up to date with live APIs.');
  }
})();
