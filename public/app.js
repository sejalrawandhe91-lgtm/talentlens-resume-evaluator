const jdInput = document.getElementById('jdInput');
const charCount = document.getElementById('charCount');
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const browseBtn = document.getElementById('browseBtn');
const fileStatusText = document.getElementById('fileStatusText');
const selectedFilesList = document.getElementById('selectedFilesList');
const evaluateBtn = document.getElementById('evaluateBtn');
const evaluateBtnLabel = document.getElementById('evaluateBtnLabel');
const errorBanner = document.getElementById('errorBanner');
const loadSampleBtn = document.getElementById('loadSampleBtn');
const resetBtn = document.getElementById('resetBtn');
const navNewEvaluation = document.getElementById('navNewEvaluation');

// KPI elements
const kpiEvaluated = document.getElementById('kpiEvaluated');
const kpiEvaluatedSub = document.getElementById('kpiEvaluatedSub');
const kpiTopMatch = document.getElementById('kpiTopMatch');
const kpiTopMatchSub = document.getElementById('kpiTopMatchSub');
const kpiAvgMatch = document.getElementById('kpiAvgMatch');
const kpiAvgMatchSub = document.getElementById('kpiAvgMatchSub');
const kpiNeedsReview = document.getElementById('kpiNeedsReview');
const kpiNeedsReviewSub = document.getElementById('kpiNeedsReviewSub');

// Role Snapshot elements
const snapshotEmpty = document.getElementById('snapshotEmpty');
const snapshotContent = document.getElementById('snapshotContent');
const snapRoleTitle = document.getElementById('snapRoleTitle');
const snapSeniority = document.getElementById('snapSeniority');
const snapYears = document.getElementById('snapYears');
const snapRequiredSkills = document.getElementById('snapRequiredSkills');
const snapNiceSection = document.getElementById('snapNiceSection');
const snapNiceSkills = document.getElementById('snapNiceSkills');
const snapResponsibilities = document.getElementById('snapResponsibilities');

// Results elements
const resultsSection = document.getElementById('resultsSection');
const candidatesList = document.getElementById('candidatesList');
const needsReviewPanel = document.getElementById('needsReviewPanel');
const needsReviewItems = document.getElementById('needsReviewItems');
const filterChips = document.querySelectorAll('.filter-chip');

// Modals
const apiSettingsBtn = document.getElementById('apiSettingsBtn');
const apiModal = document.getElementById('apiModal');
const closeApiModal = document.getElementById('closeApiModal');
const apiKeyInput = document.getElementById('apiKeyInput');
const saveApiKeyBtn = document.getElementById('saveApiKeyBtn');
const clearApiKeyBtn = document.getElementById('clearApiKeyBtn');
const sessionLabel = document.getElementById('sessionLabel');

const detailModal = document.getElementById('detailModal');
const closeDetailModal = document.getElementById('closeDetailModal');
const detailFileName = document.getElementById('detailFileName');
const detailCandidateName = document.getElementById('detailCandidateName');
const detailResumeText = document.getElementById('detailResumeText');

let selectedFiles = [];
let sampleModeResumes = null;
let lastCandidates = [];
let activeFilter = 'all';
let sessionApiKey = '';

const SAMPLE_JD = `Senior Full Stack Engineer (AI Products)
We are looking for a Senior Full Stack Engineer with 4+ years of experience to build next-generation AI recruitment and workflow tools.

Responsibilities:
- Architect and ship responsive web applications using React, TypeScript, and Next.js
- Design scalable backend APIs and services in Node.js, Express, or Python (FastAPI)
- Build LLM-powered evaluation pipelines using OpenAI, RAG, and Prompt Engineering
- Manage relational and vector data stores including PostgreSQL, Redis, and Pinecone
- Deploy and monitor containerized services with Docker, AWS, and CI/CD pipelines

Nice to have:
- Experience with Kubernetes, GraphQL, or Tailwind CSS`;

const SAMPLE_RESUMES = [
  {
    fileName: 'Aarav_Mehta_Resume.pdf',
    text: `Aarav Mehta
aarav.mehta@example.com
Senior Full Stack Engineer with 6 years of experience building AI-driven SaaS platforms.

Experience:
- Lead Full Stack Engineer at HireFlow AI (2022–Present): Built an LLM-based candidate screening dashboard using React, TypeScript, Next.js, Node.js, and PostgreSQL.
- Implemented RAG pipelines with OpenAI and Pinecone, reducing manual screening time by 45% across 12,000+ monthly applications.
- Deployed microservices using Docker, AWS ECS, Redis, and GitHub Actions CI/CD.
- Collaborated with product and design using Tailwind CSS and REST APIs.

Skills: JavaScript, TypeScript, React, Next.js, Node.js, Express, Python, FastAPI, PostgreSQL, Redis, Docker, AWS, OpenAI, LLM, RAG, Prompt Engineering, Pinecone, CI/CD, Git.`
  },
  {
    fileName: 'Priya_Nair_CV.docx',
    text: `Priya Nair
priya.nair@example.com
Full Stack Developer with 3 years of experience in web applications.

Experience:
- Software Engineer at CloudDesk (2023–Present): Developed customer dashboards using React, JavaScript, and Node.js with MongoDB and Express.
- Built REST APIs and automated unit tests with Jest, improving API response latency by 25%.
- Worked in Agile Scrum teams using Git and Docker for local development.

Skills: JavaScript, React, Node.js, Express, MongoDB, HTML, CSS, Docker, Git, Jest, REST API, Agile.`
  },
  {
    fileName: 'Rohan_Kapoor_Resume.pdf',
    text: `Rohan Kapoor
rohan.k@example.com
Data Analyst with 2 years of experience in business intelligence.

Experience:
- Data Analyst at FinMetrics (2024–Present): Built SQL queries and Python scripts with Pandas for weekly executive reporting.
- Created dashboards and automated ETL workflows.

Skills: Python, SQL, Pandas, NumPy, Excel, Git.`
  },
  {
    fileName: 'Scanned_Portfolio_Image.pdf',
    text: ''
  }
];

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function showError(msg) {
  if (!msg) {
    errorBanner.hidden = true;
    errorBanner.textContent = '';
    return;
  }
  errorBanner.textContent = msg;
  errorBanner.hidden = false;
}

jdInput.addEventListener('input', () => {
  const len = jdInput.value.length;
  charCount.textContent = `${len.toLocaleString()} character${len === 1 ? '' : 's'}`;
});

browseBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  fileInput.click();
});

dropzone.addEventListener('click', () => {
  fileInput.click();
});

dropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropzone.classList.add('drag-over');
});

dropzone.addEventListener('dragleave', () => {
  dropzone.classList.remove('drag-over');
});

dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.classList.remove('drag-over');
  addFiles(Array.from(e.dataTransfer.files || []));
});

fileInput.addEventListener('change', () => {
  addFiles(Array.from(fileInput.files || []));
  fileInput.value = '';
});

function addFiles(files) {
  sampleModeResumes = null;
  const validExts = ['.pdf', '.docx', '.txt'];
  for (const file of files) {
    const ext = '.' + (file.name.split('.').pop() || '').toLowerCase();
    if (!validExts.includes(ext)) continue;
    if (file.size > 10 * 1024 * 1024) continue;
    if (selectedFiles.length >= 50) break;
    if (!selectedFiles.some(f => f.name === file.name && f.size === file.size)) {
      selectedFiles.push(file);
    }
  }
  renderSelectedFiles();
}

function renderSelectedFiles() {
  selectedFilesList.innerHTML = '';

  if (sampleModeResumes) {
    fileStatusText.textContent = `${sampleModeResumes.length} sample resumes ready for evaluation.`;
    sampleModeResumes.forEach((sample, idx) => {
      const chip = document.createElement('div');
      chip.className = 'file-chip';
      chip.innerHTML = `
        <span>${escapeHtml(sample.fileName)}</span>
        <span class="file-chip-size">Sample</span>
        <button type="button" class="file-chip-remove" data-sample-idx="${idx}" title="Remove">×</button>
      `;
      selectedFilesList.appendChild(chip);
    });
    return;
  }

  if (selectedFiles.length === 0) {
    fileStatusText.textContent = 'No files selected yet.';
    return;
  }

  fileStatusText.textContent = `${selectedFiles.length} file${selectedFiles.length === 1 ? '' : 's'} selected.`;
  selectedFiles.forEach((file, idx) => {
    const chip = document.createElement('div');
    chip.className = 'file-chip';
    chip.innerHTML = `
      <span>${escapeHtml(file.name)}</span>
      <span class="file-chip-size">${formatBytes(file.size)}</span>
      <button type="button" class="file-chip-remove" data-idx="${idx}" title="Remove">×</button>
    `;
    selectedFilesList.appendChild(chip);
  });
}

selectedFilesList.addEventListener('click', (e) => {
  const btn = e.target.closest('.file-chip-remove');
  if (!btn) return;
  if (btn.dataset.sampleIdx !== undefined) {
    sampleModeResumes.splice(Number(btn.dataset.sampleIdx), 1);
    if (sampleModeResumes.length === 0) sampleModeResumes = null;
  } else if (btn.dataset.idx !== undefined) {
    selectedFiles.splice(Number(btn.dataset.idx), 1);
  }
  renderSelectedFiles();
});

loadSampleBtn.addEventListener('click', () => {
  showError('');
  jdInput.value = SAMPLE_JD;
  jdInput.dispatchEvent(new Event('input'));
  selectedFiles = [];
  sampleModeResumes = SAMPLE_RESUMES.map(s => ({ ...s }));
  renderSelectedFiles();
});

function resetWorkspace() {
  jdInput.value = '';
  jdInput.dispatchEvent(new Event('input'));
  selectedFiles = [];
  sampleModeResumes = null;
  lastCandidates = [];
  renderSelectedFiles();
  showError('');

  kpiEvaluated.textContent = '—';
  kpiEvaluatedSub.textContent = 'In this evaluation';
  kpiTopMatch.textContent = '—';
  kpiTopMatchSub.textContent = 'Awaiting results';
  kpiAvgMatch.textContent = '—';
  kpiAvgMatchSub.textContent = 'Across successful parses';
  kpiNeedsReview.textContent = '—';
  kpiNeedsReviewSub.textContent = 'Files that could not be processed';

  snapshotEmpty.hidden = false;
  snapshotContent.hidden = true;
  resultsSection.hidden = true;
  needsReviewPanel.hidden = true;
}

resetBtn.addEventListener('click', resetWorkspace);
navNewEvaluation.addEventListener('click', resetWorkspace);

evaluateBtn.addEventListener('click', async () => {
  showError('');
  const jd = jdInput.value.trim();

  if (jd.length < 20) {
    showError('Please paste a complete job description (at least 20 characters).');
    return;
  }

  if (!sampleModeResumes && selectedFiles.length === 0) {
    showError('Please upload at least one PDF or DOCX resume, or click "Try sample data".');
    return;
  }

  evaluateBtn.disabled = true;
  evaluateBtnLabel.textContent = 'Evaluating...';

  try {
    let data;
    if (sampleModeResumes) {
      const res = await fetch('/api/evaluate-sample', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobDescription: jd, samples: sampleModeResumes })
      });
      data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Evaluation failed.');
    } else {
      const formData = new FormData();
      formData.append('jobDescription', jd);
      if (sessionApiKey) formData.append('apiKey', sessionApiKey);
      for (const file of selectedFiles) {
        formData.append('resumes', file);
      }
      const res = await fetch('/api/evaluate', {
        method: 'POST',
        body: formData
      });
      data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Evaluation failed.');
    }

    renderEvaluationResults(data);
  } catch (err) {
    showError(err.message || 'An error occurred during evaluation.');
  } finally {
    evaluateBtn.disabled = false;
    evaluateBtnLabel.textContent = 'Evaluate resumes';
  }
});

function renderEvaluationResults(data) {
  const { roleSnapshot, summary, candidates, needsReview } = data;

  // Update KPIs
  kpiEvaluated.textContent = summary.resumesEvaluated;
  kpiEvaluatedSub.textContent = `Of ${summary.resumesEvaluated + summary.needsReview} submitted`;

  if (summary.topMatch !== null) {
    kpiTopMatch.textContent = `${summary.topMatch}%`;
    kpiTopMatchSub.textContent = summary.topCandidate || 'Highest candidate score';
  } else {
    kpiTopMatch.textContent = '—';
    kpiTopMatchSub.textContent = 'No valid parses';
  }

  kpiAvgMatch.textContent = summary.averageMatch !== null ? `${summary.averageMatch}%` : '—';
  kpiAvgMatchSub.textContent = 'Across successful parses';

  kpiNeedsReview.textContent = summary.needsReview;
  kpiNeedsReviewSub.textContent = summary.needsReview > 0
    ? 'Action needed on unreadable files'
    : 'All files processed cleanly';

  // Populate Role Snapshot
  snapshotEmpty.hidden = true;
  snapshotContent.hidden = false;
  snapRoleTitle.textContent = roleSnapshot.roleTitle;
  snapSeniority.textContent = roleSnapshot.seniority;
  if (roleSnapshot.targetYears) {
    snapYears.textContent = `${roleSnapshot.targetYears}+ yrs`;
    snapYears.hidden = false;
  } else {
    snapYears.hidden = true;
  }

  snapRequiredSkills.innerHTML = roleSnapshot.requiredSkills.length
    ? roleSnapshot.requiredSkills.map(s => `<span class="skill-chip">${escapeHtml(s)}</span>`).join('')
    : '<span class="supported-text">No specific technical keywords detected</span>';

  if (roleSnapshot.niceToHaveSkills.length > 0) {
    snapNiceSection.hidden = false;
    snapNiceSkills.innerHTML = roleSnapshot.niceToHaveSkills
      .map(s => `<span class="skill-chip skill-chip-muted">${escapeHtml(s)}</span>`)
      .join('');
  } else {
    snapNiceSection.hidden = true;
  }

  snapResponsibilities.innerHTML = roleSnapshot.responsibilities.length
    ? roleSnapshot.responsibilities.map(r => `<li>${escapeHtml(r)}</li>`).join('')
    : '<li>General role responsibilities extracted from job description.</li>';

  // Populate Candidates
  lastCandidates = candidates || [];
  activeFilter = 'all';
  filterChips.forEach(c => c.classList.toggle('active', c.dataset.filter === 'all'));
  renderCandidates();

  // Needs Review
  if (needsReview && needsReview.length > 0) {
    needsReviewPanel.hidden = false;
    needsReviewItems.innerHTML = needsReview
      .map(item => `<div><strong>${escapeHtml(item.fileName)}</strong> — ${escapeHtml(item.reason)}</div>`)
      .join('');
  } else {
    needsReviewPanel.hidden = true;
  }

  resultsSection.hidden = false;
  resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderCandidates() {
  const filtered = activeFilter === 'all'
    ? lastCandidates
    : lastCandidates.filter(c => c.tier === activeFilter);

  if (filtered.length === 0) {
    candidatesList.innerHTML = `<div class="supported-text">No candidates match the "${escapeHtml(activeFilter)}" filter.</div>`;
    return;
  }

  candidatesList.innerHTML = filtered.map((c, idx) => {
    const tierClass = c.tier === 'Strong match'
      ? 'tier-strong'
      : c.tier === 'Potential fit'
        ? 'tier-potential'
        : 'tier-low';

    const matchedHtml = c.matchedSkills.slice(0, 8).map(s => `<span class="skill-match">✓ ${escapeHtml(s)}</span>`).join('');
    const missingHtml = c.missingSkills.slice(0, 5).map(s => `<span class="skill-miss">✕ ${escapeHtml(s)}</span>`).join('');

    const evidenceHtml = c.evidence && c.evidence.length
      ? c.evidence.map(ev => `<div class="evidence-quote">${escapeHtml(ev)}</div>`).join('')
      : `<div class="evidence-quote">${escapeHtml(c.summary)}</div>`;

    return `
      <article class="candidate-card">
        <div class="candidate-top">
          <div class="candidate-identity">
            <div class="rank-badge">#${idx + 1}</div>
            <div>
              <div class="candidate-name">${escapeHtml(c.candidateName)}</div>
              <div class="candidate-meta">${escapeHtml(c.fileName)}${c.yearsExperience !== null ? ` · ~${c.yearsExperience} yrs exp` : ''}</div>
            </div>
          </div>
          <div class="score-cluster">
            <span class="tier-badge ${tierClass}">${escapeHtml(c.tier)}</span>
            <span class="overall-score">${c.overallScore}%</span>
          </div>
        </div>

        <div class="breakdown-grid">
          <div class="metric-bar-box">
            <div class="metric-bar-label"><span>Skills alignment</span><span>${c.breakdown.skills}%</span></div>
            <div class="metric-track"><div class="metric-fill" style="width:${c.breakdown.skills}%"></div></div>
          </div>
          <div class="metric-bar-box">
            <div class="metric-bar-label"><span>Experience fit</span><span>${c.breakdown.experience}%</span></div>
            <div class="metric-track"><div class="metric-fill" style="width:${c.breakdown.experience}%"></div></div>
          </div>
          <div class="metric-bar-box">
            <div class="metric-bar-label"><span>Role relevance</span><span>${c.breakdown.relevance}%</span></div>
            <div class="metric-track"><div class="metric-fill" style="width:${c.breakdown.relevance}%"></div></div>
          </div>
        </div>

        <div class="skills-compare">
          ${matchedHtml}
          ${missingHtml}
        </div>

        <div class="evidence-box">
          <div class="mini-label">EVIDENCE FROM RESUME</div>
          ${evidenceHtml}
        </div>

        <div class="candidate-actions">
          <span class="candidate-summary-text">${escapeHtml(c.summary)}</span>
          <button type="button" class="secondary-btn view-resume-btn" data-id="${escapeHtml(c.id)}">View extracted text</button>
        </div>
      </article>
    `;
  }).join('');
}

filterChips.forEach(chip => {
  chip.addEventListener('click', () => {
    activeFilter = chip.dataset.filter;
    filterChips.forEach(c => c.classList.toggle('active', c === chip));
    renderCandidates();
  });
});

candidatesList.addEventListener('click', (e) => {
  const btn = e.target.closest('.view-resume-btn');
  if (!btn) return;
  const candidate = lastCandidates.find(c => c.id === btn.dataset.id);
  if (!candidate) return;
  detailFileName.textContent = candidate.fileName;
  detailCandidateName.textContent = candidate.candidateName;
  detailResumeText.textContent = candidate.previewText || 'No text available.';
  detailModal.hidden = false;
});

closeDetailModal.addEventListener('click', () => {
  detailModal.hidden = true;
});

// API Settings Modal
apiSettingsBtn.addEventListener('click', () => {
  apiKeyInput.value = sessionApiKey;
  apiModal.hidden = false;
});

closeApiModal.addEventListener('click', () => {
  apiModal.hidden = true;
});

saveApiKeyBtn.addEventListener('click', () => {
  sessionApiKey = apiKeyInput.value.trim();
  sessionLabel.textContent = sessionApiKey ? 'Private session · LLM' : 'Private session';
  apiModal.hidden = true;
});

clearApiKeyBtn.addEventListener('click', () => {
  sessionApiKey = '';
  apiKeyInput.value = '';
  sessionLabel.textContent = 'Private session';
  apiModal.hidden = true;
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
