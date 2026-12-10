/**
 * TalentLens Evaluation Engine
 * Extracts role insights from a Job Description and evaluates candidate resumes
 * with transparent, evidence-led scoring. Supports optional OpenAI/Gemini API
 * or works out-of-the-box with the built-in NLP/heuristic evaluator.
 */

const SKILL_CATALOG = [
  // Languages
  'JavaScript', 'TypeScript', 'Python', 'Java', 'Go', 'Golang', 'Rust', 'C++', 'C#', 'Ruby', 'PHP', 'Swift', 'Kotlin', 'SQL', 'Scala', 'R',
  // Frontend
  'React', 'Next.js', 'Vue', 'Angular', 'Svelte', 'HTML', 'CSS', 'Tailwind CSS', 'Redux', 'GraphQL', 'Webpack', 'Vite', 'Figma',
  // Backend & APIs
  'Node.js', 'Express', 'FastAPI', 'Django', 'Flask', 'Spring Boot', 'NestJS', 'REST API', 'Microservices', 'gRPC', 'WebSockets',
  // Databases & Caching
  'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Elasticsearch', 'DynamoDB', 'SQLite', 'Prisma', 'Supabase', 'Firebase',
  // Cloud & DevOps
  'AWS', 'GCP', 'Azure', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'GitHub Actions', 'Jenkins', 'Linux', 'Nginx', 'Serverless',
  // AI / ML / Data
  'LLM', 'OpenAI', 'LangChain', 'RAG', 'Prompt Engineering', 'PyTorch', 'TensorFlow', 'Scikit-learn', 'Pandas', 'NumPy', 'Spark', 'Airflow', 'NLP', 'Vector Database', 'Pinecone',
  // Testing & Practices
  'Jest', 'Playwright', 'Cypress', 'Pytest', 'Unit Testing', 'Git', 'Agile', 'Scrum', 'System Design', 'Security', 'OAuth', 'JWT'
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'will', 'you', 'your',
  'our', 'have', 'has', 'was', 'were', 'been', 'being', 'into', 'about', 'more',
  'other', 'such', 'than', 'then', 'them', 'they', 'their', 'what', 'when', 'where',
  'which', 'while', 'who', 'whom', 'why', 'how', 'all', 'any', 'both', 'each',
  'few', 'most', 'some', 'only', 'own', 'same', 'too', 'very', 'can', 'just',
  'should', 'now', 'also', 'well', 'work', 'working', 'team', 'experience', 'role',
  'years', 'year', 'using', 'used', 'strong', 'ability', 'skills', 'required',
  'preferred', 'plus', 'including', 'across', 'build', 'building', 'design', 'develop'
]);

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findSkillsInText(text) {
  const found = [];
  for (const skill of SKILL_CATALOG) {
    const escaped = escapeRegExp(skill);
    // Use word boundaries where alphanumeric, or loose boundaries for C++/C#/Next.js/Node.js
    const startsAlpha = /^[A-Za-z0-9]/.test(skill);
    const endsAlpha = /[A-Za-z0-9]$/.test(skill);
    const prefix = startsAlpha ? '\\b' : '(?:^|\\s|[,;/()])';
    const suffix = endsAlpha ? '\\b' : '(?:$|\\s|[,;/()])';
    const regex = new RegExp(`${prefix}${escaped}${suffix}`, 'i');
    if (regex.test(text)) {
      found.push(skill);
    }
  }
  return Array.from(new Set(found));
}

function extractYearsOfExperience(text) {
  const matches = [...text.matchAll(/(\d{1,2})\s*(?:\+|to|-|–)?\s*(?:\d{1,2})?\s+years?(?:\s+of)?\s+(?:relevant\s+|professional\s+|industry\s+|software\s+)?experience/gi)];
  if (matches.length > 0) {
    const nums = matches.map(m => parseInt(m[1], 10)).filter(n => !isNaN(n) && n <= 40);
    if (nums.length > 0) return Math.max(...nums);
  }
  const simpleMatches = [...text.matchAll(/(\d{1,2})\+\s*years?/gi)];
  if (simpleMatches.length > 0) {
    const nums = simpleMatches.map(m => parseInt(m[1], 10)).filter(n => !isNaN(n) && n <= 40);
    if (nums.length > 0) return Math.max(...nums);
  }
  return null;
}

function extractRoleSnapshot(jdText) {
  const lines = jdText
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  // 1. Role Title
  let roleTitle = 'Target Role';
  const titleLine = lines.find(l => /^(role|title|position|job title)\s*[:\-]/i.test(l));
  if (titleLine) {
    roleTitle = titleLine.replace(/^(role|title|position|job title)\s*[:\-]\s*/i, '').trim();
  } else if (lines.length > 0 && lines[0].length <= 75) {
    roleTitle = lines[0].replace(/^(we are hiring|hiring|job description\s*[-:])\s*/i, '').trim() || lines[0];
  }

  // 2. Experience target
  const targetYears = extractYearsOfExperience(jdText);
  let seniority = 'Mid–Senior Level';
  if (/principal|staff|lead|architect/i.test(roleTitle + ' ' + jdText.slice(0, 300))) {
    seniority = 'Lead / Staff';
  } else if (/senior|sr\.?/i.test(roleTitle + ' ' + jdText.slice(0, 300))) {
    seniority = 'Senior';
  } else if (/junior|entry|intern|associate|fresher/i.test(roleTitle + ' ' + jdText.slice(0, 300))) {
    seniority = 'Junior / Entry';
  }

  // 3. Split JD into required vs nice-to-have sections if present
  const lowerJd = jdText.toLowerCase();
  const niceIdx = Math.max(
    lowerJd.indexOf('nice to have'),
    lowerJd.indexOf('preferred qualifications'),
    lowerJd.indexOf('bonus points'),
    lowerJd.indexOf('good to have')
  );

  const requiredPart = niceIdx > 0 ? jdText.slice(0, niceIdx) : jdText;
  const nicePart = niceIdx > 0 ? jdText.slice(niceIdx) : '';

  const requiredSkills = findSkillsInText(requiredPart);
  const niceSkillsRaw = findSkillsInText(nicePart);
  const niceToHaveSkills = niceSkillsRaw.filter(s => !requiredSkills.includes(s));

  // 4. Key Responsibilities (bullet lines or crisp sentences)
  const bulletLines = lines
    .filter(l => /^[-•*▪◦]\s+/.test(l) || /^\d+\.\s+/.test(l))
    .map(l => l.replace(/^[-•*▪◦\d.]+\s+/, '').trim())
    .filter(l => l.length >= 20 && l.length <= 200);

  let responsibilities = bulletLines.slice(0, 5);
  if (responsibilities.length === 0) {
    responsibilities = jdText
      .split(/(?<=[.!?])\s+/)
      .map(s => s.trim())
      .filter(s => s.length >= 30 && s.length <= 180)
      .slice(0, 4);
  }

  return {
    roleTitle,
    seniority,
    targetYears,
    requiredSkills,
    niceToHaveSkills,
    responsibilities
  };
}

function extractCandidateName(resumeText, fileName) {
  const lines = resumeText
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  for (const line of lines.slice(0, 5)) {
    // Skip lines that look like headers, emails, URLs, or phone numbers
    if (/@|http|www\.|\+?\d[\d\s\-()]{7,}|resume|curriculum vitae|cv\b/i.test(line)) continue;
    const words = line.split(/\s+/);
    if (words.length >= 2 && words.length <= 4 && line.length <= 42 && /^[A-Za-z.\-'\s]+$/.test(line)) {
      return line;
    }
  }

  // Fallback to cleaned filename
  return fileName
    .replace(/\.(pdf|docx|doc|txt)$/i, '')
    .replace(/[_\-]+/g, ' ')
    .replace(/\b(resume|cv|final|updated|v\d+)\b/gi, '')
    .trim() || fileName;
}

function extractKeywords(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !STOP_WORDS.has(w));
}

function extractEvidenceSnippets(resumeText, matchedSkills, jdKeywords) {
  const lines = resumeText
    .split(/\r?\n/)
    .map(l => l.replace(/^[-•*▪◦]\s+/, '').trim())
    .filter(l => l.length >= 25 && l.length <= 240);

  const scoredLines = lines.map(line => {
    const lower = line.toLowerCase();
    let hits = 0;
    for (const skill of matchedSkills) {
      if (lower.includes(skill.toLowerCase())) hits += 2;
    }
    for (const kw of jdKeywords) {
      if (lower.includes(kw)) hits += 0.5;
    }
    // Bonus for quantifiable impact
    if (/\d+%|\$\d+|\d+x|\d+\s*(users|requests|ms|seconds|engineers|team)/i.test(line)) {
      hits += 1.5;
    }
    return { line, hits };
  });

  return scoredLines
    .filter(item => item.hits >= 2)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 3)
    .map(item => item.line);
}

function evaluateResumeDeterministic(resumeText, fileName, roleSnapshot, jdText) {
  const candidateName = extractCandidateName(resumeText, fileName);
  const emailMatch = resumeText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const candidateYears = extractYearsOfExperience(resumeText);
  const resumeSkills = findSkillsInText(resumeText);

  const reqSkills = roleSnapshot.requiredSkills;
  const niceSkills = roleSnapshot.niceToHaveSkills;

  const matchedRequired = reqSkills.filter(s => resumeSkills.includes(s));
  const missingRequired = reqSkills.filter(s => !resumeSkills.includes(s));
  const matchedNice = niceSkills.filter(s => resumeSkills.includes(s));

  // 1. Skills Score (0-100)
  let skillsScore = 70;
  if (reqSkills.length > 0) {
    const reqRatio = matchedRequired.length / reqSkills.length;
    const niceBonus = niceSkills.length > 0 ? (matchedNice.length / niceSkills.length) * 15 : 0;
    skillsScore = Math.min(100, Math.round(reqRatio * 88 + niceBonus));
  } else if (resumeSkills.length > 0) {
    skillsScore = Math.min(90, 50 + resumeSkills.length * 5);
  }

  // 2. Experience Alignment Score (0-100)
  let experienceScore = 72;
  if (roleSnapshot.targetYears && candidateYears !== null) {
    if (candidateYears >= roleSnapshot.targetYears) {
      experienceScore = Math.min(100, 85 + Math.min(15, (candidateYears - roleSnapshot.targetYears) * 3));
    } else {
      const ratio = candidateYears / roleSnapshot.targetYears;
      experienceScore = Math.max(30, Math.round(ratio * 85));
    }
  } else if (candidateYears !== null) {
    experienceScore = Math.min(95, 65 + candidateYears * 4);
  }

  // 3. Semantic / JD Keyword Overlap Score (0-100)
  const jdKeywords = Array.from(new Set(extractKeywords(jdText))).slice(0, 40);
  const resumeLower = resumeText.toLowerCase();
  const matchedKeywords = jdKeywords.filter(kw => resumeLower.includes(kw));
  const relevanceScore = jdKeywords.length > 0
    ? Math.min(100, Math.round((matchedKeywords.length / Math.min(jdKeywords.length, 25)) * 100))
    : 65;

  // Weighted Overall Score
  const overallScore = Math.min(
    99,
    Math.max(
      12,
      Math.round(skillsScore * 0.55 + experienceScore * 0.25 + relevanceScore * 0.20)
    )
  );

  const evidence = extractEvidenceSnippets(resumeText, [...matchedRequired, ...matchedNice], jdKeywords);

  let tier = 'Low match';
  if (overallScore >= 75) tier = 'Strong match';
  else if (overallScore >= 55) tier = 'Potential fit';

  // Build concise summary
  const summaryParts = [];
  if (reqSkills.length > 0) {
    summaryParts.push(`Matches ${matchedRequired.length} of ${reqSkills.length} required skills`);
  }
  if (candidateYears !== null) {
    summaryParts.push(`~${candidateYears} yrs experience noted`);
  }
  if (missingRequired.length > 0 && missingRequired.length <= 3) {
    summaryParts.push(`missing ${missingRequired.join(', ')}`);
  } else if (missingRequired.length > 3) {
    summaryParts.push(`missing ${missingRequired.slice(0, 3).join(', ')} +${missingRequired.length - 3} more`);
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    fileName,
    candidateName,
    email: emailMatch ? emailMatch[0] : null,
    yearsExperience: candidateYears,
    overallScore,
    tier,
    breakdown: {
      skills: skillsScore,
      experience: experienceScore,
      relevance: relevanceScore
    },
    matchedSkills: Array.from(new Set([...matchedRequired, ...matchedNice])),
    missingSkills: missingRequired,
    extraSkills: resumeSkills.filter(s => !reqSkills.includes(s) && !niceSkills.includes(s)).slice(0, 6),
    evidence,
    summary: summaryParts.join(' · ') || 'Evaluated against role requirements.',
    previewText: resumeText.slice(0, 2200)
  };
}

async function evaluateWithOpenAI(resumeText, fileName, roleSnapshot, jdText, apiKey) {
  const prompt = `You are TalentLens, an evidence-led recruitment assistant.
Evaluate the following candidate resume against the job description.
Return ONLY valid JSON with this exact schema:
{
  "candidateName": "string",
  "yearsExperience": number or null,
  "overallScore": integer 0-100,
  "breakdown": { "skills": integer 0-100, "experience": integer 0-100, "relevance": integer 0-100 },
  "matchedSkills": ["string"],
  "missingSkills": ["string"],
  "evidence": ["exact short quote or paraphrased evidence from resume"],
  "summary": "1-2 sentence objective summary"
}

JOB DESCRIPTION:
${jdText.slice(0, 3000)}

RESUME (${fileName}):
${resumeText.slice(0, 4500)}`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.2,
      response_format: { type: 'json_object' }
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.status}`);
  }

  const data = await response.json();
  const parsed = JSON.parse(data.choices[0].message.content);
  const overallScore = Math.max(0, Math.min(100, Math.round(parsed.overallScore || 0)));
  let tier = 'Low match';
  if (overallScore >= 75) tier = 'Strong match';
  else if (overallScore >= 55) tier = 'Potential fit';

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    fileName,
    candidateName: parsed.candidateName || extractCandidateName(resumeText, fileName),
    email: null,
    yearsExperience: parsed.yearsExperience ?? null,
    overallScore,
    tier,
    breakdown: parsed.breakdown || { skills: overallScore, experience: overallScore, relevance: overallScore },
    matchedSkills: parsed.matchedSkills || [],
    missingSkills: parsed.missingSkills || [],
    extraSkills: [],
    evidence: parsed.evidence || [],
    summary: parsed.summary || 'Evaluated via LLM.',
    previewText: resumeText.slice(0, 2200),
    engine: 'llm'
  };
}

module.exports = {
  extractRoleSnapshot,
  evaluateResumeDeterministic,
  evaluateWithOpenAI
};
