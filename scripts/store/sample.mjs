// Made-up sample data for the screenshots. The papers, people and datasets below do not exist.
// Links point to example.org. Shapes follow background.js (startRun) and config.js (columns).

export const queries = [
  'urban green space mental health',
  '"sleep quality" university students',
  'coastal flooding community adaptation',
  'air quality low-cost sensors',
  'peer tutoring reading outcomes',
  'pollinator decline farmland'
];

// title, authors, venue, year, cited by, has PDF, indexes of the searches that found it, snippet
const P = [
  ['Neighbourhood parks and everyday wellbeing: a systematic review of 62 studies', 'A Morland, J Tessaro, K Oyelwin', 'Journal of Urban Wellbeing', '2024', 214, 1, [0], 'We bring together evidence on how short visits to local parks relate to mood, stress and sleep.'],
  ['Street trees, noise and self-reported stress in four mid-sized cities', 'R Halvane, P Idowen', 'Cities and Health Letters', '2023', 87, 1, [0], 'Residents on streets with more tree cover reported lower stress, even after noise was taken into account.'],
  ['Does distance to green space matter? Evidence from a five-year panel', 'M Quillard, S Anjeli, T Broske', 'Environment and Mind', '2025', 31, 0, [0], 'Moving closer to green space was followed by a small, lasting rise in life satisfaction.'],
  ['Campus gardens and student wellbeing: a mixed-methods study', 'L Ferrand, N Okuyama', 'Higher Education and Place', '2024', 19, 1, [0, 1], 'Students who used the campus garden each week described better rest and a stronger sense of belonging.'],
  ['Sleep quality and first-year grades: a diary study of 1,140 students', 'H Vantongeren, D Mirsal', 'Learning and Rest', '2023', 156, 1, [1], 'Regular bedtimes predicted first-term grades better than total hours of sleep.'],
  ['Late screens, early lectures: what shortens student sleep', 'C Abernot, F Lindqvast', 'Journal of Student Health Research', '2024', 64, 0, [1], 'Early classes had a larger effect on sleep length than evening screen use.'],
  ['Interventions for better sleep at university: a review', 'G Partow, E Sundaresh, B Kolt', 'Campus Health Review', '2025', 42, 1, [1], 'We compare 28 programmes, from short workshops to changes in the class timetable.'],
  ['Living with the tide: household choices after repeated coastal flooding', 'O Trevane, W Akande', 'Coastal Communities Quarterly', '2023', 98, 1, [2], 'Interviews in six coastal towns show how families weigh staying, raising the house or moving.'],
  ['Community-led adaptation plans and what makes them last', 'I Rosmarin, V Chaudray, Z Petrow', 'Climate and Society Notes', '2024', 73, 0, [2], 'Plans with a named local lead and a small yearly budget were still in use five years later.'],
  ['Mapping flood memory: how residents mark high water', 'S Dunmere', 'Journal of Shared Places', '2025', 8, 1, [2], 'We collected 312 marks and stories to compare local memory with gauge records.'],
  ['Calibrating low-cost air sensors in humid climates', 'Y Nakaruma, B Estevane, L Oduya', 'Measurement in Practice', '2024', 121, 1, [3], 'A simple humidity correction removed most of the bias across 14 months of outdoor use.'],
  ['School-run air quality networks: lessons from 40 classrooms', 'P Wrenfield, A Dossari', 'Citizen Data and Learning', '2023', 55, 1, [3, 4], 'Pupils kept the sensors running, and teachers used the readings in science lessons.'],
  ['Low-cost sensors for fine particles: a survey of methods', 'T Calloway, M Birkner', 'Environmental Sensing Reviews', '2023', 203, 0, [3], 'We group correction methods into four families and list what each one needs.'],
  ['Peer tutoring and reading fluency in the early years', 'J Osterlind, R Mbeza', 'Reading Development Studies', '2024', 77, 1, [4], 'Two short sessions a week raised fluency for both tutors and learners.'],
  ['What tutors learn: gains for the older reader in paired reading', 'K Finnerty, U Salvatro', 'Journal of Shared Learning', '2025', 12, 0, [4], 'Older pupils gained in confidence and comprehension while supporting a younger partner.'],
  ['Field margins, wildflowers and bee visits over eight summers', 'E Thornbury, Q Imanov', 'Farmland Ecology', '2023', 139, 1, [5], 'Visits doubled within three summers of planting mixed margins, then levelled off.'],
  ['Pollinator loss on mixed farms: a systematic review', 'D Hallowmere, N Priyanthan', 'Ecology and Land Reviews', '2024', 91, 1, [5], 'Across 74 studies, habitat loss was the most common driver, followed by pesticide exposure.'],
  ['Farmers as observers: a simple method for counting pollinators', 'V Leclos, A Rautio', 'Methods in Field Science', '2025', 5, 1, [5], 'A ten-minute count by farmers agreed closely with counts by trained staff.']
];

const D = [
  ['Urban tree cover and neighbourhood survey, 24 cities', 'City Data Commons', 'Mar 12, 2024', 'CSV; GEOJSON', 'CC-BY 4.0', [0], 'Tree cover by neighbourhood joined to a short wellbeing survey. Includes a codebook and sample questions.'],
  ['Student sleep diaries, anonymised (2022 to 2023)', 'Open Sleep Archive', 'Sep 4, 2023', 'CSV; XLSX', 'CC0', [1], 'Fourteen-day sleep diaries from volunteers at three universities, with class timetables.'],
  ['Coastal flood marks and resident reports', 'Coastal Records Library', 'Jan 20, 2025', 'CSV; SHP; PDF', 'CC-BY 4.0', [2], 'Locations and heights of 312 flood marks, with dates given by residents and photos where allowed.'],
  ['Low-cost PM2.5 sensor readings, hourly', 'Clean Air Data Hub', 'Jun 2, 2024', 'PARQUET; CSV', 'CC-BY 4.0', [3], 'Hourly readings from 36 outdoor sensors, with temperature, humidity and a reference monitor.'],
  ['Classroom air quality logs from 40 schools', 'Clean Air Data Hub', 'Nov 15, 2023', 'CSV; JSON', 'CC-BY-SA 4.0', [3, 4], 'Five-minute readings collected by pupils during one school year.'],
  ['Paired reading outcomes, early primary', 'Reading Research Archive', 'Feb 8, 2024', 'CSV; TXT', '', [4], 'Fluency scores before and after a twelve-week paired reading programme.'],
  ['Farmland pollinator counts, eight summers', 'Farmland Data Library', 'Aug 29, 2023', 'CSV', 'CC0', [5], 'Ten-minute counts at 118 field margins, by species group and weather.']
];

// Raw results as background.js saves them: one row for each search that found the item.
function rows() {
  const out = [];
  queries.forEach((q, qi) => {
    let rank = 0;
    P.forEach((p, i) => {
      if (!p[6].includes(qi)) return;
      rank++;
      out.push({ title: p[0], authors: p[1], venue: p[2], year: p[3], cited_by: p[4], link: 'https://example.org/papers/' + (i + 1),
        pdf_link: p[5] ? 'https://example.org/papers/' + (i + 1) + '.pdf' : '', snippet: p[7], rank, source: 'scholar', query: q, qi });
    });
    rank = 0;
    D.forEach((d, i) => {
      if (!d[5].includes(qi)) return;
      rank++;
      out.push({ title: d[0], provider: d[1], date: d[2], formats: d[3], license: d[4], description: d[6],
        url: 'https://example.org/data/' + (i + 1), doc_id: 'sample-' + (i + 1), rank, source: 'dataset', query: q, qi });
    });
  });
  return out;
}

// mode: 'papers' | 'datasets' | 'both'; done = number of finished page loads.
export function makeRun({ mode = 'both', done = Infinity, ...extra } = {}) {
  const jobs = [];
  queries.forEach((q, qi) => {
    if (mode !== 'datasets') jobs.push({ qi, page: 0, source: 'scholar' });
    if (mode !== 'papers') jobs.push({ qi, page: 0, source: 'dataset' });
  });
  const next = Math.min(done, jobs.length);
  const seen = jobs.slice(0, next);
  const results = rows().filter(r => seen.some(j => j.qi === r.qi && j.source === r.source)).map(({ qi, ...r }) => r);
  return {
    status: next >= jobs.length ? 'done' : 'running', phase: 'waiting',
    options: { mode, onError: 'pause', onlyResearchSites: true, sites: [], perQuery: 10, yearFrom: 2023, waitMin: 20, waitMax: 40 },
    queries, jobs, next, tabId: null, results, final: null, failed: [], problem: null, nextAt: null, startedAt: 1760000000000, ...extra
  };
}

export const draft = { text: queries.join('\n'), mode: 'both', onlySites: true, onError: 'pause', perQuery: 10, yearFrom: '2023', waitMin: '20', waitMax: '40' };
